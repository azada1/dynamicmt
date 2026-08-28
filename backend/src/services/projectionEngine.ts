import { prisma } from "../lib/prisma";

export const PROJECTION_SOURCE = "rolling_avg_v1";

// Defenses (DEF) aren't in the nflverse player_stats feed used for ingestion,
// so they have no historical PlayerWeekStat rows. Until a DST stats source is
// wired in, DEF gets a flat league-average baseline that can be edited manually.
const DEF_FALLBACK_PROJECTION = 7;

const RECENT_GAMES_WINDOW = 6;

interface RecentGame {
  week: number;
  fantasyPointsPPR: number;
}

function weightedProjection(games: RecentGame[]): { projected: number; floor: number; ceiling: number } {
  // Most recent game gets the highest weight, linearly decaying.
  const n = games.length;
  const weights = games.map((_, i) => n - i);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const projected =
    games.reduce((sum, g, i) => sum + g.fantasyPointsPPR * weights[i], 0) / weightSum;

  const mean = games.reduce((a, g) => a + g.fantasyPointsPPR, 0) / n;
  const variance = games.reduce((a, g) => a + (g.fantasyPointsPPR - mean) ** 2, 0) / n;
  const stddev = Math.sqrt(variance);

  return {
    projected: Math.round(projected * 100) / 100,
    floor: Math.round(Math.max(0, projected - 0.75 * stddev) * 100) / 100,
    ceiling: Math.round((projected + 0.75 * stddev) * 100) / 100,
  };
}

/**
 * Computes and stores a projection for every player who has at least one
 * historical game strictly before (season, week), using a recency-weighted
 * average of their last few games' fantasy points. DEF players (no stat
 * history) get a flat fallback projection.
 */
export async function projectWeek(
  season: number,
  week: number,
): Promise<{ projected: number; fallback: number }> {
  const players = await prisma.player.findMany({
    select: { id: true, position: true },
  });

  let projected = 0;
  let fallback = 0;

  for (const player of players) {
    if (player.position === "DEF") {
      await prisma.projection.upsert({
        where: {
          playerId_season_week_source: {
            playerId: player.id,
            season,
            week,
            source: PROJECTION_SOURCE,
          },
        },
        update: { projectedPoints: DEF_FALLBACK_PROJECTION },
        create: {
          playerId: player.id,
          season,
          week,
          source: PROJECTION_SOURCE,
          projectedPoints: DEF_FALLBACK_PROJECTION,
        },
      });
      fallback++;
      continue;
    }

    const history = await prisma.playerWeekStat.findMany({
      where: {
        playerId: player.id,
        OR: [{ season: { lt: season } }, { season, week: { lt: week } }],
      },
      orderBy: [{ season: "desc" }, { week: "desc" }],
      take: RECENT_GAMES_WINDOW,
      select: { week: true, fantasyPointsPPR: true },
    });

    if (history.length === 0) continue;

    // history comes back most-recent-first; weightedProjection expects the
    // same order (index 0 = most recent = highest weight).
    const { projected: pts, floor, ceiling } = weightedProjection(history);

    await prisma.projection.upsert({
      where: {
        playerId_season_week_source: {
          playerId: player.id,
          season,
          week,
          source: PROJECTION_SOURCE,
        },
      },
      update: { projectedPoints: pts, floor, ceiling },
      create: {
        playerId: player.id,
        season,
        week,
        source: PROJECTION_SOURCE,
        projectedPoints: pts,
        floor,
        ceiling,
      },
    });
    projected++;
  }

  return { projected, fallback };
}
