export interface PoolPlayer {
  playerId: number;
  fullName: string;
  position: string;
  team: string | null;
  opponent: string | null;
  salary: number;
  injuryStatus: string | null;
  projectedPoints: number | null;
  floor: number | null;
  ceiling: number | null;
}

export interface LineupCandidate {
  playerId: number;
  fullName: string;
  position: string;
  teamAbbr: string | null;
  salary: number;
  projectedPoints: number;
}

export interface OptimizedLineup {
  slots: { slot: string; player: LineupCandidate }[];
  totalSalary: number;
  totalProjected: number;
}

export interface SavedLineup {
  id: number;
  name: string;
  season: number;
  week: number;
  site: string;
  totalSalary: number;
  totalProjected: number;
  createdAt: string;
  slots: {
    id: number;
    slot: string;
    playerId: number;
    salary: number;
    projectedPoints: number;
    player: { id: number; fullName: string; position: string };
  }[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ? JSON.stringify(body.error) : `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  getPlayers: (season: number, week: number) =>
    request<{ players: PoolPlayer[] }>(`/players?season=${season}&week=${week}`),

  computeProjections: (season: number, week: number) =>
    request<{ projected: number; fallback: number }>(`/projections/compute`, {
      method: "POST",
      body: JSON.stringify({ season, week }),
    }),

  ingestSeason: (season: number) =>
    request<{ playersUpserted: number; statRowsUpserted: number }>(`/ingest/season`, {
      method: "POST",
      body: JSON.stringify({ season }),
    }),

  uploadSalaries: async (file: File, season: number, week: number) => {
    const form = new FormData();
    form.append("file", file);
    form.append("season", String(season));
    form.append("week", String(week));
    const res = await fetch(`/api/salaries/upload`, { method: "POST", body: form });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? `Upload failed: ${res.status}`);
    }
    return res.json() as Promise<{
      rowsImported: number;
      matchedToExistingPlayer: number;
      newPlayersCreated: number;
      unmatchedPositions: string[];
    }>;
  },

  generateLineup: (
    season: number,
    week: number,
    lockedPlayerIds: number[],
    excludedPlayerIds: number[],
  ) =>
    request<OptimizedLineup>(`/lineups/generate`, {
      method: "POST",
      body: JSON.stringify({ season, week, lockedPlayerIds, excludedPlayerIds }),
    }),

  saveLineup: (name: string, season: number, week: number, lineup: OptimizedLineup) =>
    request<SavedLineup>(`/lineups`, {
      method: "POST",
      body: JSON.stringify({
        name,
        season,
        week,
        slots: lineup.slots.map((s) => ({
          slot: s.slot,
          playerId: s.player.playerId,
          salary: s.player.salary,
          projectedPoints: s.player.projectedPoints,
        })),
      }),
    }),

  getLineups: (season: number, week: number) =>
    request<{ lineups: SavedLineup[] }>(`/lineups?season=${season}&week=${week}`),

  deleteLineup: (id: number) => request<void>(`/lineups/${id}`, { method: "DELETE" }),
};
