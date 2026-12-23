import { useState } from "react";
import Grid from "./Grid";
import {
  MINE_COUNT,
  SHIPS,
  emptyFleet,
  fleetComplete,
  isCell,
  lettersFrom,
  occupiedCells,
  shipCells,
} from "./engine";

function Placement({ playerName, onSubmit }) {
  const [fleet, setFleet] = useState(emptyFleet);
  const [tool, setTool] = useState("C");
  const [direction, setDirection] = useState("across");
  const [order, setOrder] = useState([]);
  const [ghost, setGhost] = useState([]);
  const [badGhost, setBadGhost] = useState(false);
  const [message, setMessage] = useState("");

  function preview(key) {
    if (!key || tool === "mine") {
      setGhost(tool === "mine" && key ? [key] : []);
      setBadGhost(tool === "mine" && key ? occupiedCells(fleet).has(key) : false);
      return;
    }
    const ship = SHIPS.find((item) => item.id === tool);
    const { col, row } = split(key);
    const cells = shipCells(col, row, ship.length, direction);
    const taken = occupiedCells(fleet);
    setGhost(cells || []);
    setBadGhost(!cells || cells.some((cell) => taken.has(cell)) || fleet[tool].length > 0);
  }

  function place(key) {
    if (!isCell(key)) return;
    const taken = occupiedCells(fleet);
    if (tool === "mine") {
      if (fleet.mines.length >= MINE_COUNT) {
        setMessage("Both mines are already down.");
        return;
      }
      if (taken.has(key)) {
        setMessage("That square is taken.");
        return;
      }
      const next = { ...fleet, mines: [...fleet.mines, key] };
      setFleet(next);
      setOrder((items) => [...items, "mine"]);
      setMessage("");
      preview(key);
      return;
    }

    const ship = SHIPS.find((item) => item.id === tool);
    if (fleet[tool].length) {
      setMessage(`${ship.name} is already placed. Undo it to move it.`);
      return;
    }
    const { col, row } = split(key);
    const cells = shipCells(col, row, ship.length, direction);
    if (!cells) {
      setMessage("That runs off the grid.");
      return;
    }
    if (cells.some((cell) => taken.has(cell))) {
      setMessage("Those squares are taken.");
      return;
    }
    const next = { ...fleet, [tool]: cells };
    setFleet(next);
    setOrder((items) => [...items, tool]);
    setMessage("");
    const following = nextTool(next, tool);
    setTool(following);
  }

  function undo() {
    const last = order[order.length - 1];
    if (!last) return;
    setOrder((items) => items.slice(0, -1));
    setFleet((current) => (
      last === "mine"
        ? { ...current, mines: current.mines.slice(0, -1) }
        : { ...current, [last]: [] }
    ));
    setTool(last === "mine" ? "mine" : last);
    setMessage("");
    setGhost([]);
  }

  function clear() {
    setFleet(emptyFleet());
    setOrder([]);
    setTool("C");
    setMessage("");
    setGhost([]);
  }

  const ready = fleetComplete(fleet);

  return (
    <div className="bb-place">
      <h3>{playerName}, place your fleet</h3>
      <p>Ships are straight lines. Mines are single squares. Nobody else sees this.</p>
      <div className="bb-tools">
        {SHIPS.map((ship) => (
          <button
            key={ship.id}
            type="button"
            className={tool === ship.id ? "bb-tool is-on" : "bb-tool"}
            onClick={() => { setTool(ship.id); setGhost([]); }}
            aria-pressed={tool === ship.id}
          >
            {ship.id} {ship.name} {ship.length}
            {fleet[ship.id].length ? " · placed" : ""}
          </button>
        ))}
        <button
          type="button"
          className={tool === "mine" ? "bb-tool is-on" : "bb-tool"}
          onClick={() => { setTool("mine"); setGhost([]); }}
          aria-pressed={tool === "mine"}
        >
          Mines {fleet.mines.length}/{MINE_COUNT}
        </button>
      </div>
      {tool !== "mine" && (
        <div className="bb-tools">
          <button
            type="button"
            className={direction === "across" ? "bb-tool is-on" : "bb-tool"}
            onClick={() => setDirection("across")}
            aria-pressed={direction === "across"}
          >
            Across
          </button>
          <button
            type="button"
            className={direction === "down" ? "bb-tool is-on" : "bb-tool"}
            onClick={() => setDirection("down")}
            aria-pressed={direction === "down"}
          >
            Down
          </button>
        </div>
      )}
      <div className="bb-boardwrap">
        <Grid
          letters={lettersFrom(fleet)}
          ghost={ghost}
          badGhost={badGhost}
          onCell={place}
          onHover={preview}
          label={`${playerName}'s fleet`}
        />
      </div>
      <p className="bb-message" role="status">{message}</p>
      <div className="bb-actions">
        <button type="button" className="bb-text" onClick={undo} disabled={!order.length}>Undo</button>
        <button type="button" className="bb-text" onClick={clear} disabled={!order.length}>Clear</button>
        <button type="button" className="bb-go" onClick={() => onSubmit(fleet)} disabled={!ready}>
          Lock in my fleet
        </button>
      </div>
    </div>
  );
}

function split(key) {
  return { col: key[0], row: Number(key.slice(1)) };
}

function nextTool(fleet, justPlaced) {
  const nextShip = SHIPS.find((ship) => ship.id !== justPlaced && fleet[ship.id].length === 0);
  if (nextShip) return nextShip.id;
  if (fleet.mines.length < MINE_COUNT) return "mine";
  return justPlaced;
}

export default Placement;
