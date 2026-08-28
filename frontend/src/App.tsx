import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import { SlateProvider } from "./SlateContext";
import { SlateSelector } from "./components/SlateSelector";
import { PlayerPool } from "./pages/PlayerPool";
import { LineupBuilder } from "./pages/LineupBuilder";
import { SavedLineups } from "./pages/SavedLineups";

export default function App() {
  return (
    <BrowserRouter>
      <SlateProvider>
        <div className="app">
          <header className="app-header">
            <h1>DynamicMT</h1>
            <nav>
              <NavLink to="/" end>
                Player Pool
              </NavLink>
              <NavLink to="/lineup">Lineup Builder</NavLink>
              <NavLink to="/saved">Saved Lineups</NavLink>
            </nav>
            <SlateSelector />
          </header>
          <main>
            <Routes>
              <Route path="/" element={<PlayerPool />} />
              <Route path="/lineup" element={<LineupBuilder />} />
              <Route path="/saved" element={<SavedLineups />} />
            </Routes>
          </main>
        </div>
      </SlateProvider>
    </BrowserRouter>
  );
}
