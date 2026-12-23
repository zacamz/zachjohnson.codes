import { useEffect, useState } from "react";
import Placement from "./Placement";
import PlayBoard from "./PlayBoard";
import {
  addLog,
  budgetFromSunk,
  emptyLog,
  hitsInSalvo,
  isCell,
  lettersFrom,
  marksFrom,
  sunkShips,
} from "./engine";
import Grid from "./Grid";

const STORAGE_KEY = "beckner-table-v1";

function TableGame() {
  const [game, setGame] = useState(loadSaved);
  const [names, setNames] = useState(["", ""]);
  const [peek, setPeek] = useState("");

  useEffect(() => {
    if (!game) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  }, [game]);

  function start(event) {
    event.preventDefault();
    const cleaned = names.map((name) => name.trim()).filter(Boolean);
    if (cleaned.length < 2) return;
    setPeek("");
    setGame({
      phase: "pass",
      players: cleaned.map((name, index) => ({
        id: `p${index}`,
        name,
        fleet: null,
        log: emptyLog(),
        sunk: [],
      })),
      placer: 0,
      turn: 0,
      turnNumber: 1,
      history: [],
      salvo: [],
      bangs: [],
      result: null,
      winner: null,
    });
  }

  function reset() {
    setGame(null);
    setPeek("");
    setNames(["", ""]);
  }

  if (!game) {
    return (
      <form className="bb-names" onSubmit={start}>
        <h3>Who's at the table?</h3>
        <p>You'll pass this device around. Each person places a fleet in private, then you share the called squares.</p>
        {names.map((name, index) => (
          <label key={index} className="bb-name">
            <span>Player {index + 1}</span>
            <input
              value={name}
              maxLength={24}
              autoComplete="nickname"
              onChange={(event) => {
                const next = [...names];
                next[index] = event.target.value;
                setNames(next);
              }}
            />
          </label>
        ))}
        <div className="bb-actions">
          {names.length < 10 && (
            <button type="button" className="bb-text" onClick={() => setNames([...names, ""])}>Add a player</button>
          )}
          {names.length > 2 && (
            <button type="button" className="bb-text" onClick={() => setNames(names.slice(0, -1))}>Remove last</button>
          )}
          <button type="submit" className="bb-go" disabled={names.map((name) => name.trim()).filter(Boolean).length < 2}>
            Start placing
          </button>
        </div>
      </form>
    );
  }

  const placer = game.players[game.placer];

  if (game.phase === "pass") {
    return (
      <section className="bb-pass">
        <p>Hand this to</p>
        <h3>{placer.name}</h3>
        <p>The next screen is their fleet. Everyone else look away.</p>
        <button type="button" className="bb-go" onClick={() => setGame({ ...game, phase: "place" })}>
          I'm {placer.name}
        </button>
      </section>
    );
  }

  if (game.phase === "place") {
    return (
      <Placement
        playerName={placer.name}
        onSubmit={(fleet) => setGame((current) => lockFleet(current, fleet))}
      />
    );
  }

  const current = game.players[game.turn];
  const logs = {};
  game.players.forEach((player) => {
    logs[player.id] = player.log;
  });
  const peekPlayer = game.players.find((player) => player.id === peek);
  const canPlay = !game.result && !game.winner;

  return (
    <div>
      <PlayBoard
        players={game.players}
        logs={logs}
        currentId={current?.id}
        turnNumber={game.turnNumber}
        history={game.history}
        salvo={game.salvo}
        result={game.result}
        winner={game.winner}
        interactive={canPlay}
        onAim={canPlay ? (key) => setGame((currentGame) => aim(currentGame, key)) : undefined}
        onUndo={canPlay ? () => setGame((currentGame) => ({ ...currentGame, salvo: currentGame.salvo.slice(0, -1), bangs: [] })) : undefined}
        onDone={canPlay ? () => setGame((currentGame) => (currentGame.salvo.length ? finalize(currentGame) : currentGame)) : undefined}
        onContinue={game.result && !game.winner ? () => setGame((currentGame) => advance(currentGame)) : undefined}
      />
      <div className="bb-private">
        <label>
          Look at a fleet
          <select value={peek} onChange={(event) => setPeek(event.target.value)}>
            <option value="">Hidden</option>
            {game.players.map((player) => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </select>
        </label>
        {peekPlayer && (
          <>
            <div className="bb-boardwrap">
              <Grid
                letters={lettersFrom(peekPlayer.fleet)}
                marks={marksFrom(game.history, [], null)}
                label={`${peekPlayer.name}'s ships`}
              />
            </div>
            <button type="button" className="bb-text" onClick={() => setPeek("")}>Hide the fleet</button>
          </>
        )}
      </div>
      <div className="bb-actions">
        <button type="button" className="bb-text" onClick={reset}>New game</button>
      </div>
    </div>
  );
}

function lockFleet(game, fleet) {
  const players = game.players.map((player, index) => (
    index === game.placer ? { ...player, fleet } : player
  ));
  const more = game.placer < players.length - 1;
  return {
    ...game,
    players,
    placer: more ? game.placer + 1 : game.placer,
    phase: more ? "pass" : "play",
  };
}

function aim(game, key) {
  if (game.phase !== "play" || game.result || game.winner || !isCell(key)) return game;
  const shooter = game.players[game.turn];
  const budget = budgetFromSunk(shooter.sunk);
  const used = new Set([...game.history.map((shot) => shot.k), ...game.salvo]);
  if (used.has(key) || game.salvo.length >= budget) return game;
  const salvo = [...game.salvo, key];
  const bangs = game.players.filter((player) => player.fleet.mines.includes(key)).map((player) => player.name);
  const next = { ...game, salvo, bangs };
  if (bangs.length || salvo.length >= budget) return finalize(next);
  return next;
}

function finalize(game) {
  if (!game.salvo.length) return game;
  const shots = game.salvo;
  const history = [...game.history, ...shots.map((key) => ({ k: key, n: game.turnNumber }))];
  const shotSet = new Set(history.map((shot) => shot.k));
  const players = game.players.map((player) => ({
    ...player,
    sunk: sunkShips(player.fleet, shotSet),
    log: addLog(player.log, hitsInSalvo(player.fleet, shots), game.turnNumber),
  }));
  const hits = players.map((player, index) => ({
    id: player.id,
    name: player.name,
    counts: hitsInSalvo(player.fleet, shots),
    sunkNow: player.sunk.filter((id) => !game.players[index].sunk.includes(id)),
  }));
  const alive = players.filter((player) => budgetFromSunk(player.sunk) > 0);
  const winner = alive.length === 1 ? alive[0].id : alive.length === 0 ? "draw" : null;
  return {
    ...game,
    players,
    history,
    salvo: [],
    winner,
    phase: winner ? "over" : "play",
    result: {
      n: game.turnNumber,
      shooter: game.players[game.turn].name,
      shooterId: game.players[game.turn].id,
      shots,
      bangs: game.bangs || [],
      hits,
    },
  };
}

function advance(game) {
  if (!game.result || game.winner) return game;
  const count = game.players.length;
  let turn = game.turn;
  for (let step = 0; step < count; step += 1) {
    turn = (turn + 1) % count;
    if (budgetFromSunk(game.players[turn].sunk) > 0) break;
  }
  return {
    ...game,
    turn,
    turnNumber: game.turnNumber + 1,
    result: null,
    bangs: [],
    salvo: [],
  };
}

function loadSaved() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved?.players?.length || !saved.players.every((player) => player?.name)) return null;
    return saved;
  } catch {
    return null;
  }
}

export default TableGame;
