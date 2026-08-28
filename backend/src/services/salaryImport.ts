import { parse } from "csv-parse/sync";
import { prisma } from "../lib/prisma";
import { normalizeName } from "../lib/normalize";
import { Position } from "@prisma/client";

// FanDuel's NFL "Players list" CSV export uses these columns (header names as
// exported from a contest's "Export to CSV" button). Some columns vary by
// sport/contest type, so we read defensively.
interface FanDuelRow {
  Id?: string;
  Position: string;
  "First Name": string;
  "Last Name": string;
  Nickname?: string;
  Salary: string;
  Team?: string;
  Opponent?: string;
  "Game"?: string;
  "Injury Indicator"?: string;
}

const POSITION_MAP: Record<string, Position> = {
  QB: "QB",
  RB: "RB",
  WR: "WR",
  TE: "TE",
  D: "DEF",
  DST: "DEF",
  DEF: "DEF",
  K: "K",
};

export interface SalaryImportResult {
  rowsImported: number;
  matchedToExistingPlayer: number;
  newPlayersCreated: number;
  unmatchedPositions: string[];
}

export async function importFanDuelSalaryCsv(
  csvText: string,
  season: number,
  week: number,
): Promise<SalaryImportResult> {
  const rows: FanDuelRow[] = parse(csvText, { columns: true, skip_empty_lines: true });

  let matchedToExistingPlayer = 0;
  let newPlayersCreated = 0;
  const unmatchedPositions = new Set<string>();

  for (const row of rows) {
    const rawPosition = (row.Position || "").trim().toUpperCase();
    const position = POSITION_MAP[rawPosition];
    if (!position) {
      unmatchedPositions.add(rawPosition);
      continue;
    }

    const fullName = row.Nickname?.trim() || `${row["First Name"]} ${row["Last Name"]}`.trim();
    const normalized = normalizeName(fullName);
    const salary = Math.round(Number(row.Salary));
    if (!Number.isFinite(salary) || salary <= 0) continue;

    let player = await prisma.player.findFirst({
      where: {
        position,
        fullName: { equals: fullName, mode: "insensitive" },
      },
    });

    if (!player) {
      const candidates = await prisma.player.findMany({ where: { position } });
      player = candidates.find((p) => normalizeName(p.fullName) === normalized) ?? null;
    }

    if (!player) {
      player = await prisma.player.create({
        data: { fullName, position },
      });
      newPlayersCreated++;
    } else {
      matchedToExistingPlayer++;
    }

    await prisma.salary.upsert({
      where: {
        fdPlayerId_season_week_site: {
          fdPlayerId: row.Id || `${normalized}-${rawPosition}`,
          season,
          week,
          site: "fanduel",
        },
      },
      update: {
        playerId: player.id,
        rawName: fullName,
        rawTeam: row.Team || null,
        salary,
        gameInfo: row.Game || null,
        opponentAbbr: row.Opponent || null,
        injuryStatus: row["Injury Indicator"] || null,
      },
      create: {
        fdPlayerId: row.Id || `${normalized}-${rawPosition}`,
        playerId: player.id,
        rawName: fullName,
        rawTeam: row.Team || null,
        season,
        week,
        site: "fanduel",
        salary,
        gameInfo: row.Game || null,
        opponentAbbr: row.Opponent || null,
        injuryStatus: row["Injury Indicator"] || null,
      },
    });
  }

  return {
    rowsImported: rows.length,
    matchedToExistingPlayer,
    newPlayersCreated,
    unmatchedPositions: [...unmatchedPositions],
  };
}
