import { parse } from "csv-parse/sync";
import { prisma } from "../lib/prisma";
import { Position } from "@prisma/client";

// nflverse publishes weekly player stats as public CSVs on GitHub releases —
// no API key required. See https://github.com/nflverse/nflverse-data.
const STATS_URL = (season: number) =>
  `https://github.com/nflverse/nflverse-data/releases/download/player_stats/player_stats_${season}.csv`;

const FANTASY_POSITIONS = new Set(["QB", "RB", "WR", "TE", "K"]);

interface NflverseRow {
  player_id: string;
  player_display_name: string;
  position: string;
  recent_team: string;
  opponent_team: string;
  season: string;
  week: string;
  season_type: string;
  passing_yards: string;
  passing_tds: string;
  interceptions: string;
  rushing_yards: string;
  rushing_tds: string;
  receptions: string;
  receiving_yards: string;
  receiving_tds: string;
  fumbles_lost: string;
  fantasy_points_ppr: string;
}

function num(v: string | undefined): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return res.text();
}

async function upsertTeam(abbreviation: string) {
  if (!abbreviation) return null;
  return prisma.team.upsert({
    where: { abbreviation },
    update: {},
    create: { abbreviation, name: abbreviation },
  });
}

/**
 * Ingests one NFL regular-season for weekly player stats from nflverse's
 * public CSV release into Player / Team / PlayerWeekStat.
 */
export async function ingestSeason(season: number): Promise<{ playersUpserted: number; statRowsUpserted: number }> {
  const csvText = await fetchCsv(STATS_URL(season));
  const rows: NflverseRow[] = parse(csvText, { columns: true, skip_empty_lines: true });

  let playersUpserted = 0;
  let statRowsUpserted = 0;

  for (const row of rows) {
    if (row.season_type !== "REG") continue;
    if (!FANTASY_POSITIONS.has(row.position)) continue;
    if (!row.player_id || !row.week) continue;

    const team = await upsertTeam(row.recent_team);

    const player = await prisma.player.upsert({
      where: { gsisId: row.player_id },
      update: {
        fullName: row.player_display_name,
        position: row.position as Position,
        teamId: team?.id,
      },
      create: {
        gsisId: row.player_id,
        fullName: row.player_display_name,
        position: row.position as Position,
        teamId: team?.id,
      },
    });
    playersUpserted++;

    await prisma.playerWeekStat.upsert({
      where: {
        playerId_season_week: {
          playerId: player.id,
          season: Number(row.season),
          week: Number(row.week),
        },
      },
      update: {
        teamAbbr: row.recent_team,
        opponentAbbr: row.opponent_team || null,
        passingYards: num(row.passing_yards),
        passingTds: num(row.passing_tds),
        interceptions: num(row.interceptions),
        rushingYards: num(row.rushing_yards),
        rushingTds: num(row.rushing_tds),
        receptions: num(row.receptions),
        receivingYards: num(row.receiving_yards),
        receivingTds: num(row.receiving_tds),
        fumblesLost: num(row.fumbles_lost),
        fantasyPointsPPR: num(row.fantasy_points_ppr),
      },
      create: {
        playerId: player.id,
        season: Number(row.season),
        week: Number(row.week),
        teamAbbr: row.recent_team,
        opponentAbbr: row.opponent_team || null,
        passingYards: num(row.passing_yards),
        passingTds: num(row.passing_tds),
        interceptions: num(row.interceptions),
        rushingYards: num(row.rushing_yards),
        rushingTds: num(row.rushing_tds),
        receptions: num(row.receptions),
        receivingYards: num(row.receiving_yards),
        receivingTds: num(row.receiving_tds),
        fumblesLost: num(row.fumbles_lost),
        fantasyPointsPPR: num(row.fantasy_points_ppr),
      },
    });
    statRowsUpserted++;
  }

  return { playersUpserted, statRowsUpserted };
}
