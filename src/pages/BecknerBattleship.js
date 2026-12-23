import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import OnlineGame from "../beckner/OnlineGame";
import RULES from "../beckner/rules";
import Sheet from "../beckner/Sheet";
import TableGame from "../beckner/TableGame";
import "./BecknerBattleship.css";

function BecknerBattleship() {
  const [params] = useSearchParams();
  const joinCode = (params.get("join") || "").trim().toLowerCase();
  const [mode, setMode] = useState(joinCode ? "online" : "home");
  const [mounted, setMounted] = useState({
    sheet: false,
    table: false,
    online: Boolean(joinCode),
  });

  useEffect(() => {
    const previous = document.title;
    document.title = "Beckner Battleship";
    return () => {
      document.title = previous;
    };
  }, []);

  function open(next) {
    setMode(next);
    setMounted((current) => ({ ...current, [next]: true }));
  }

  return (
    <div className="bb">
      <nav className="bb-modes bb-noprint" aria-label="Beckner Battleship">
        <button type="button" aria-current={mode === "home" ? "page" : undefined} onClick={() => setMode("home")}>About</button>
        <button type="button" aria-current={mode === "sheet" ? "page" : undefined} onClick={() => open("sheet")}>Sheet</button>
        <button type="button" aria-current={mode === "table" ? "page" : undefined} onClick={() => open("table")}>Pass and play</button>
        <button type="button" aria-current={mode === "online" ? "page" : undefined} onClick={() => open("online")}>Online</button>
      </nav>

      {mode === "home" && (
        <section className="bb-home">
          <h2>Beckner Battleship</h2>
          <p>
            Brianna's family game. One grid for the whole table. You call squares,
            everyone marks the turn number, and a hit comes back as a ship type, not a location.
          </p>
          <ol className="bb-rules-list">
            {RULES.map((rule) => <li key={rule}>{rule}</li>)}
          </ol>
          <div className="bb-choices">
            <button type="button" className="bb-go" onClick={() => open("sheet")}>Print a sheet</button>
            <button type="button" className="bb-go" onClick={() => open("table")}>Pass and play</button>
            <button type="button" className="bb-go" onClick={() => open("online")}>Play online</button>
          </div>
        </section>
      )}

      {mounted.sheet && (
        <div hidden={mode !== "sheet"}>
          <Sheet />
        </div>
      )}
      {mounted.table && (
        <div hidden={mode !== "table"}>
          <TableGame />
        </div>
      )}
      {mounted.online && (
        <div hidden={mode !== "online"}>
          <OnlineGame joinCode={joinCode} />
        </div>
      )}
    </div>
  );
}

export default BecknerBattleship;
