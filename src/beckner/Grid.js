import { COLS, ROWS, cellKey } from "./engine";

function Grid({
  marks = {},
  letters = {},
  ghost = [],
  badGhost = false,
  salvo = [],
  bangCell = null,
  pending = null,
  onCell,
  onHover,
  label = "Beckner Battleship grid",
}) {
  const ghostSet = new Set(ghost);
  const salvoSet = new Set(salvo);
  if (pending) salvoSet.add(pending);

  return (
    <div
      className="bb-grid"
      role={onCell ? "group" : "img"}
      aria-label={label}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
    >
      <div className="bb-row">
        <div className="bb-corner" />
        {COLS.map((col) => (
          <div key={col} className="bb-colhead">{col}</div>
        ))}
      </div>
      {ROWS.map((row) => (
        <div className="bb-row" key={row}>
          <div className={row === 1 || row === 15 ? "bb-rowhead bb-edge" : "bb-rowhead"}>{row}</div>
          {COLS.map((col) => {
            const key = cellKey(col, row);
            const mark = marks[key];
            const letter = letters[key];
            const classes = ["bb-cell"];
            if (row === 1 || row === 15) classes.push("bb-edge");
            if (ghostSet.has(key)) classes.push(badGhost ? "bb-bad" : "bb-ghost");
            if (salvoSet.has(key)) classes.push("bb-fresh");
            if (bangCell === key) classes.push("bb-bangcell");
            const spoken = [
              `${col}${row}`,
              mark ? `turn ${mark}` : "",
              letter === "X" ? "mine" : letter ? `ship ${letter}` : "",
            ].filter(Boolean).join(", ");
            const body = letter && mark
              ? <span className="bb-both"><i>{letter}</i><b>{mark}</b></span>
              : (mark ? String(mark) : letter || "");
            if (!onCell) {
              return (
                <div key={key} className={classes.join(" ")}>{body}</div>
              );
            }
            return (
              <button
                key={key}
                type="button"
                className={classes.join(" ")}
                aria-label={spoken}
                onMouseEnter={onHover ? () => onHover(key) : undefined}
                onFocus={onHover ? () => onHover(key) : undefined}
                onClick={() => onCell(key)}
              >
                {body}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default Grid;
