import Grid from "./Grid";
import {
  SHIPS,
  budgetFromSunk,
  hitPhrase,
  marksFrom,
} from "./engine";

function PlayBoard({
  players,
  logs,
  currentId,
  turnNumber,
  history,
  salvo,
  pending,
  result,
  winner,
  waiting,
  interactive,
  onAim,
  onUndo,
  onDone,
  onContinue,
}) {
  const current = players.find((player) => player.id === currentId);
  const budget = current ? budgetFromSunk(current.sunk) : 0;
  const marks = marksFrom(history, result ? [] : salvo, turnNumber);
  const bangCell = result?.bangs?.length ? result.shots[result.shots.length - 1] : null;
  const winnerName = players.find((player) => player.id === winner)?.name;

  return (
    <div className="bb-play">
      <div className="bb-play-main">
        <div>
          <p className="bb-turn">
            {winner
              ? (winner === "draw" ? "Every fleet is sunk." : `${winnerName} is the last fleet afloat.`)
              : current
                ? (result
                  ? `Turn ${turnNumber} · ${current.name}`
                  : `Turn ${turnNumber} · ${current.name} · ${Math.max(budget - salvo.length, 0)} shots left`)
                : "Between turns"}
          </p>
          {waiting && <p className="bb-wait">{waiting}</p>}
          <div className="bb-boardwrap">
            <Grid
              marks={marks}
              salvo={result ? [] : salvo}
              pending={result ? null : pending}
              bangCell={bangCell}
              onCell={interactive ? onAim : undefined}
              label="Called squares"
            />
          </div>
          <p className="bb-hint">A called square is checked against every fleet, including yours. Hits come back as a ship type, not a square.</p>
          <div className="bb-actions">
            {onUndo && (
              <button type="button" className="bb-text" onClick={onUndo} disabled={!salvo.length || !!result}>
                Undo last
              </button>
            )}
            {onDone && (
              <button type="button" className="bb-go" onClick={onDone} disabled={!salvo.length}>
                That's all
              </button>
            )}
          </div>
          {result && (
            <div className="bb-result" role="status">
              <h3>Turn {result.n} · {result.shooter}</h3>
              <p>Called {result.shots.join(", ")}</p>
              {result.bangs?.length > 0 && (
                <p className="bb-bang">Bang — {result.bangs.join(" and ")}. The turn ends.</p>
              )}
              <HitList hits={result.hits} />
              {onContinue && (
                <button type="button" className="bb-go" onClick={onContinue}>Next player</button>
              )}
            </div>
          )}
        </div>
        <aside className="bb-side">
          <ol className="bb-roster">
            {players.map((player) => {
              const shots = budgetFromSunk(player.sunk);
              const mark = player.left ? "left" : shots === 0 ? "out" : `${shots}`;
              return (
                <li key={player.id} className={player.id === currentId && !winner ? "bb-now" : undefined}>
                  {player.name} <span>{mark}</span>
                </li>
              );
            })}
          </ol>
          <div className="bb-logsheet">
            {players.map((player) => (
              <section key={player.id} className="bb-log">
                <h3>{player.name}</h3>
                {SHIPS.map((ship) => (
                  <p key={ship.id}>
                    <span className={player.sunk?.includes(ship.id) ? "bb-sunk" : undefined}>{ship.id}</span>
                    {" "}
                    {(logs?.[player.id]?.[ship.id] || []).join(" ")}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function describeHit(hit) {
  const sunk = new Set(hit.sunkNow || []);
  const parts = SHIPS.flatMap((ship) => {
    const count = hit.counts?.[ship.id] || 0;
    if (!count && !sunk.has(ship.id)) return [];
    const name = count > 1 ? `${ship.name} ×${count}` : ship.name;
    return [sunk.has(ship.id) ? `${name} sunk` : name];
  });
  return parts.join(", ");
}

function HitList({ hits }) {
  const landed = (hits || []).filter((hit) => hitPhrase(hit.counts) || hit.sunkNow?.length);
  if (!landed.length) return <p>No ships hit.</p>;
  return (
    <ul>
      {landed.map((hit) => (
        <li key={hit.id}>{hit.name}: {describeHit(hit)}</li>
      ))}
    </ul>
  );
}

export default PlayBoard;
