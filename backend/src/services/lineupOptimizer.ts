// @ts-expect-error - javascript-lp-solver has no bundled types
import solver from "javascript-lp-solver";
import { prisma } from "../lib/prisma";
import {
  SALARY_CAP,
  ROSTER_SLOTS,
  FLEX_ELIGIBLE_POSITIONS,
  MAX_PLAYERS_PER_TEAM,
  RosterSlot,
} from "../lib/fanduelNfl";
import { PROJECTION_SOURCE } from "./projectionEngine";

export interface OptimizerCandidate {
  playerId: number;
  fullName: string;
  position: string;
  teamAbbr: string | null;
  salary: number;
  projectedPoints: number;
}

export interface OptimizeOptions {
  season: number;
  week: number;
  lockedPlayerIds?: number[];
  excludedPlayerIds?: number[];
  salaryCap?: number;
}

export interface OptimizedLineup {
  slots: { slot: RosterSlot; player: OptimizerCandidate }[];
  totalSalary: number;
  totalProjected: number;
}

/**
 * Builds the eligible player pool for a slate: players with both a FanDuel
 * salary and a projection for the given season/week.
 */
export async function getPlayerPool(
  season: number,
  week: number,
): Promise<OptimizerCandidate[]> {
  const salaries = await prisma.salary.findMany({
    where: { season, week, site: "fanduel" },
    include: { player: true },
  });

  const projections = await prisma.projection.findMany({
    where: { season, week, source: PROJECTION_SOURCE },
  });
  const projectionByPlayerId = new Map(projections.map((p) => [p.playerId, p.projectedPoints]));

  const pool: OptimizerCandidate[] = [];
  for (const s of salaries) {
    if (!s.player) continue;
    const projectedPoints = projectionByPlayerId.get(s.player.id);
    if (projectedPoints === undefined) continue;
    pool.push({
      playerId: s.player.id,
      fullName: s.player.fullName,
      position: s.player.position,
      teamAbbr: s.rawTeam,
      salary: s.salary,
      projectedPoints,
    });
  }
  return pool;
}

/**
 * Solves for the FanDuel-legal lineup (roster construction + salary cap +
 * max-per-team) that maximizes total projected points, via mixed-integer
 * linear programming. One binary decision variable per (player, slot) pair.
 */
export function solveOptimalLineup(
  pool: OptimizerCandidate[],
  options: { salaryCap?: number; lockedPlayerIds?: number[]; excludedPlayerIds?: number[] } = {},
): OptimizedLineup {
  const salaryCap = options.salaryCap ?? SALARY_CAP;
  const locked = new Set(options.lockedPlayerIds ?? []);
  const excluded = new Set(options.excludedPlayerIds ?? []);

  const candidates = pool.filter((c) => !excluded.has(c.playerId));

  // Distinguish the two FLEX-independent WR/RB/TE slots isn't necessary since
  // FanDuel doesn't differentiate RB1/RB2 etc. — the solver just needs "how
  // many of this slot type" via per-position slot counts.
  const slotCounts: Record<RosterSlot, number> = { QB: 0, RB: 0, WR: 0, TE: 0, FLEX: 0, DEF: 0 };
  for (const slot of ROSTER_SLOTS) slotCounts[slot]++;

  const model: any = {
    optimize: "points",
    opType: "max",
    constraints: {
      salary: { max: salaryCap },
      QB: { equal: slotCounts.QB },
      RB_total: { min: slotCounts.RB },
      WR_total: { min: slotCounts.WR },
      TE_total: { min: slotCounts.TE },
      DEF: { equal: slotCounts.DEF },
      roster_size: { equal: ROSTER_SLOTS.length },
    },
    variables: {},
    binaries: {},
  };

  for (const team of new Set(candidates.map((c) => c.teamAbbr).filter(Boolean))) {
    model.constraints[`team_${team}`] = { max: MAX_PLAYERS_PER_TEAM };
  }

  for (const c of candidates) {
    const varName = `p${c.playerId}`;
    const variable: Record<string, number> = {
      points: c.projectedPoints,
      salary: c.salary,
      roster_size: 1,
    };
    if (c.position === "QB") variable.QB = 1;
    if (c.position === "RB") variable.RB_total = 1;
    if (c.position === "WR") variable.WR_total = 1;
    if (c.position === "TE") variable.TE_total = 1;
    if (c.position === "DEF") variable.DEF = 1;
    if (c.teamAbbr) variable[`team_${c.teamAbbr}`] = 1;
    if (locked.has(c.playerId)) {
      model.constraints[`lock_${c.playerId}`] = { equal: 1 };
      variable[`lock_${c.playerId}`] = 1;
    }
    model.variables[varName] = variable;
    model.binaries[varName] = 1;
  }

  // RB_total/WR_total/TE_total are "at least the base slot count" so FLEX can
  // be filled by any of RB/WR/TE; cap total offense skill spots so the solver
  // doesn't just stack extra RBs beyond RB+FLEX capacity.
  model.constraints.skill_total = { equal: slotCounts.RB + slotCounts.WR + slotCounts.TE + slotCounts.FLEX };
  for (const c of candidates) {
    if (FLEX_ELIGIBLE_POSITIONS.includes(c.position as any)) {
      model.variables[`p${c.playerId}`].skill_total = 1;
    }
  }

  const result = solver.Solve(model);

  if (!result.feasible) {
    throw new Error(
      "No feasible lineup found for this player pool (check salary cap, roster eligibility, and locked/excluded players).",
    );
  }

  const chosen = candidates.filter((c) => result[`p${c.playerId}`] === 1);
  return assignSlots(chosen);
}

/** Assigns solved players to concrete display slots (RB, RB, WR, WR, WR, FLEX, ...). */
function assignSlots(chosen: OptimizerCandidate[]): OptimizedLineup {
  const bySlot: { slot: RosterSlot; player: OptimizerCandidate }[] = [];
  const remaining = [...chosen];

  const take = (predicate: (c: OptimizerCandidate) => boolean) => {
    const idx = remaining.findIndex(predicate);
    if (idx === -1) return null;
    return remaining.splice(idx, 1)[0];
  };

  const qb = take((c) => c.position === "QB");
  if (qb) bySlot.push({ slot: "QB", player: qb });

  for (let i = 0; i < 2; i++) {
    const rb = take((c) => c.position === "RB");
    if (rb) bySlot.push({ slot: "RB", player: rb });
  }
  for (let i = 0; i < 3; i++) {
    const wr = take((c) => c.position === "WR");
    if (wr) bySlot.push({ slot: "WR", player: wr });
  }
  const te = take((c) => c.position === "TE");
  if (te) bySlot.push({ slot: "TE", player: te });

  const flex = take((c) => FLEX_ELIGIBLE_POSITIONS.includes(c.position as any));
  if (flex) bySlot.push({ slot: "FLEX", player: flex });

  const def = take((c) => c.position === "DEF");
  if (def) bySlot.push({ slot: "DEF", player: def });

  const totalSalary = bySlot.reduce((sum, s) => sum + s.player.salary, 0);
  const totalProjected = Math.round(bySlot.reduce((sum, s) => sum + s.player.projectedPoints, 0) * 100) / 100;

  return { slots: bySlot, totalSalary, totalProjected };
}
