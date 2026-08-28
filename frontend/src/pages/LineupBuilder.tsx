import { useEffect, useState } from "react";
import { api, type OptimizedLineup, type PoolPlayer } from "../api";
import { useSlate } from "../SlateContext";

export function LineupBuilder() {
  const { season, week } = useSlate();
  const [players, setPlayers] = useState<PoolPlayer[]>([]);
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [lineup, setLineup] = useState<OptimizedLineup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lineupName, setLineupName] = useState("My Lineup");
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  useEffect(() => {
    api.getPlayers(season, week).then((r) => setPlayers(r.players));
    setLineup(null);
    setLocked(new Set());
    setExcluded(new Set());
  }, [season, week]);

  function toggleLocked(id: number) {
    setLocked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setExcluded((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function toggleExcluded(id: number) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setLocked((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  async function generate() {
    setError(null);
    setSaveStatus(null);
    try {
      const result = await api.generateLineup(season, week, [...locked], [...excluded]);
      setLineup(result);
    } catch (e) {
      setLineup(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function save() {
    if (!lineup) return;
    setSaveStatus("Saving...");
    try {
      await api.saveLineup(lineupName, season, week, lineup);
      setSaveStatus("Saved.");
    } catch (e) {
      setSaveStatus(`Save failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div>
      <div className="panel">
        <h2>Lineup Builder ({season} week {week})</h2>
        <div className="actions-row">
          <button onClick={generate}>Generate optimal lineup</button>
          <input value={lineupName} onChange={(e) => setLineupName(e.target.value)} />
          <button onClick={save} disabled={!lineup}>
            Save lineup
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        {saveStatus && <p className="status">{saveStatus}</p>}
      </div>

      {lineup && (
        <div className="panel">
          <h3>
            Salary: ${lineup.totalSalary.toLocaleString()} / $60,000 &middot; Projected:{" "}
            {lineup.totalProjected.toFixed(1)} pts
          </h3>
          <table>
            <thead>
              <tr>
                <th>Slot</th>
                <th>Player</th>
                <th>Team</th>
                <th>Salary</th>
                <th>Proj</th>
              </tr>
            </thead>
            <tbody>
              {lineup.slots.map((s, i) => (
                <tr key={i}>
                  <td>{s.slot}</td>
                  <td>{s.player.fullName}</td>
                  <td>{s.player.teamAbbr ?? "-"}</td>
                  <td>${s.player.salary.toLocaleString()}</td>
                  <td>{s.player.projectedPoints.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel">
        <h3>Player pool — lock or exclude players before generating</h3>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Pos</th>
              <th>Team</th>
              <th>Salary</th>
              <th>Proj</th>
              <th>Lock</th>
              <th>Exclude</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.playerId}>
                <td>{p.fullName}</td>
                <td>{p.position}</td>
                <td>{p.team ?? "-"}</td>
                <td>${p.salary.toLocaleString()}</td>
                <td>{p.projectedPoints?.toFixed(1) ?? "-"}</td>
                <td>
                  <input
                    type="checkbox"
                    checked={locked.has(p.playerId)}
                    onChange={() => toggleLocked(p.playerId)}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={excluded.has(p.playerId)}
                    onChange={() => toggleExcluded(p.playerId)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
