// FanDuel classic NFL contest rules.
export const SALARY_CAP = 60_000;

export type RosterSlot = "QB" | "RB" | "WR" | "TE" | "FLEX" | "DEF";

// Roster construction: 1 QB, 2 RB, 3 WR, 1 TE, 1 FLEX (RB/WR/TE), 1 DEF = 9 players.
export const ROSTER_SLOTS: RosterSlot[] = [
  "QB",
  "RB",
  "RB",
  "WR",
  "WR",
  "WR",
  "TE",
  "FLEX",
  "DEF",
];

export const FLEX_ELIGIBLE_POSITIONS = ["RB", "WR", "TE"] as const;

export const MAX_PLAYERS_PER_TEAM = 4;
