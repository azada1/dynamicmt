import { createContext, useContext, useState, type ReactNode } from "react";

interface SlateContextValue {
  season: number;
  week: number;
  setSeason: (s: number) => void;
  setWeek: (w: number) => void;
}

const SlateContext = createContext<SlateContextValue | null>(null);

const currentYear = new Date().getFullYear();

export function SlateProvider({ children }: { children: ReactNode }) {
  const [season, setSeason] = useState(currentYear);
  const [week, setWeek] = useState(1);
  return (
    <SlateContext.Provider value={{ season, week, setSeason, setWeek }}>
      {children}
    </SlateContext.Provider>
  );
}

export function useSlate() {
  const ctx = useContext(SlateContext);
  if (!ctx) throw new Error("useSlate must be used within SlateProvider");
  return ctx;
}
