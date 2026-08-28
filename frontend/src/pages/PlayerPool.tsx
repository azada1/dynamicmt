import { useEffect, useState } from "react";
import { api, type PoolPlayer } from "../api";
import { useSlate } from "../SlateContext";

type SortKey = "salary" | "projectedPoints" | "value";

export function PlayerPool() {
  const { season, week } = useSlate();
  const [players, setPlayers] = useState<PoolPlayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [positionFilter, setPositionFilter] = useState<string>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("projectedPoints");
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { players } = await api.getPlayers(season, week);
      setPlayers(players);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, week]);

  async function handleUpload(file: File) {
    setStatus("Uploading...");
    try {
      const result = await api.uploadSalaries(file, season, week);
      setStatus(
        `Imported ${result.rowsImported} rows (${result.matchedToExistingPlayer} matched, ${result.newPlayersCreated} new).` +
          (result.unmatchedPositions.length
            ? ` Unmatched positions: ${result.unmatchedPositions.join(", ")}`
            : ""),
      );
      await load();
    } catch (e) {
      setStatus(`Upload failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function handleIngest() {
    setStatus(`Ingesting nflverse stats for season ${season}...`);
    try {
      const result = await api.ingestSeason(season);
      setStatus(`Ingested ${result.statRowsUpserted} stat rows for ${result.playersUpserted} players.`);
    } catch (e) {
      setStatus(`Ingest failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function handleProject() {
    setStatus(`Computing projections for season ${season} week ${week}...`);
    try {
      const result = await api.computeProjections(season, week);
      setStatus(`Projected ${result.projected} players (${result.fallback} fallback/DEF).`);
      await load();
    } catch (e) {
      setStatus(`Projection failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const filtered = players.filter((p) => positionFilter === "ALL" || p.position === positionFilter);
  const sorted = [...filtered].sort((a, b) => {
    if (sortKey === "salary") return b.salary - a.salary;
    if (sortKey === "value") {
      const va = a.projectedPoints ? a.projectedPoints / (a.salary / 1000) : 0;
      const vb = b.projectedPoints ? b.projectedPoints / (b.salary / 1000) : 0;
      return vb - va;
    }
    return (b.projectedPoints ?? -1) - (a.projectedPoints ?? -1);
  });

  return (
    <div>
      <div className="panel">
        <h2>Data Setup</h2>
        <div className="actions-row">
          <button onClick={handleIngest}>Ingest nflverse stats for season</button>
          <button onClick={handleProject}>Compute projections for slate</button>
          <label className="upload-btn">
            Upload FanDuel salary CSV
            <input
              type="file"
              accept=".csv"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
              hidden
            />
          </label>
        </div>
        {status && <p className="status">{status}</p>}
      </div>

      <div className="panel">
        <div className="pool-controls">
          <h2>Player Pool ({season} week {week})</h2>
          <select value={positionFilter} onChange={(e) => setPositionFilter(e.target.value)}>
            <option value="ALL">All positions</option>
            <option value="QB">QB</option>
            <option value="RB">RB</option>
            <option value="WR">WR</option>
            <option value="TE">TE</option>
            <option value="DEF">DEF</option>
          </select>
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
            <option value="projectedPoints">Sort by projection</option>
            <option value="salary">Sort by salary</option>
            <option value="value">Sort by value (pts/$1k)</option>
          </select>
        </div>

        {loading && <p>Loading...</p>}
        {error && <p className="error">{error}</p>}
        {!loading && !error && sorted.length === 0 && (
          <p>No players for this slate yet. Upload a salary CSV and compute projections above.</p>
        )}
        {sorted.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Pos</th>
                <th>Team</th>
                <th>Opp</th>
                <th>Salary</th>
                <th>Proj</th>
                <th>Floor</th>
                <th>Ceiling</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.playerId}>
                  <td>{p.fullName}</td>
                  <td>{p.position}</td>
                  <td>{p.team ?? "-"}</td>
                  <td>{p.opponent ?? "-"}</td>
                  <td>${p.salary.toLocaleString()}</td>
                  <td>{p.projectedPoints?.toFixed(1) ?? "-"}</td>
                  <td>{p.floor?.toFixed(1) ?? "-"}</td>
                  <td>{p.ceiling?.toFixed(1) ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
