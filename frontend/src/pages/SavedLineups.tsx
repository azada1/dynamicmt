import { useEffect, useState } from "react";
import { api, type SavedLineup } from "../api";
import { useSlate } from "../SlateContext";

export function SavedLineups() {
  const { season, week } = useSlate();
  const [lineups, setLineups] = useState<SavedLineup[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const { lineups } = await api.getLineups(season, week);
      setLineups(lineups);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, week]);

  async function remove(id: number) {
    await api.deleteLineup(id);
    await load();
  }

  return (
    <div className="panel">
      <h2>Saved Lineups ({season} week {week})</h2>
      {error && <p className="error">{error}</p>}
      {lineups.length === 0 && <p>No saved lineups for this slate yet.</p>}
      {lineups.map((lineup) => (
        <div key={lineup.id} className="saved-lineup">
          <div className="saved-lineup-header">
            <h3>{lineup.name}</h3>
            <span>
              ${lineup.totalSalary.toLocaleString()} &middot; {lineup.totalProjected.toFixed(1)} pts
            </span>
            <button onClick={() => remove(lineup.id)}>Delete</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Slot</th>
                <th>Player</th>
                <th>Salary</th>
                <th>Proj</th>
              </tr>
            </thead>
            <tbody>
              {lineup.slots.map((s) => (
                <tr key={s.id}>
                  <td>{s.slot}</td>
                  <td>
                    {s.player.fullName} ({s.player.position})
                  </td>
                  <td>${s.salary.toLocaleString()}</td>
                  <td>{s.projectedPoints.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
