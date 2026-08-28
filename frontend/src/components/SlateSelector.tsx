import { useSlate } from "../SlateContext";

export function SlateSelector() {
  const { season, week, setSeason, setWeek } = useSlate();
  return (
    <div className="slate-selector">
      <label>
        Season
        <input
          type="number"
          value={season}
          onChange={(e) => setSeason(Number(e.target.value))}
        />
      </label>
      <label>
        Week
        <input
          type="number"
          min={1}
          max={22}
          value={week}
          onChange={(e) => setWeek(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
