import { useEffect, useRef, useState } from "react";
import Grid from "./Grid";
import Placement from "./Placement";
import PlayBoard from "./PlayBoard";
import { lettersFrom, logsFromResults, marksFrom } from "./engine";
import { makeCode, startSession } from "./onlineSession";

function OnlineGame({ joinCode = "" }) {
  const [entry, setEntry] = useState(joinCode ? "join" : "pick");
  const [name, setName] = useState("");
  const [code, setCode] = useState(joinCode);
  const [session, setSession] = useState(null);
  const [snap, setSnap] = useState(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [myId, setMyId] = useState("");
  const [locked, setLocked] = useState(false);
  const [myFleet, setMyFleet] = useState(null);
  const [copied, setCopied] = useState(false);
  const apiRef = useRef(null);

  useEffect(() => {
    if (!session) return undefined;
    let alive = true;
    let handle = null;
    setStatus("connecting");
    setError("");
    setSnap(null);
    setLocked(false);
    setMyFleet(null);
    setCopied(false);
    import("peerjs")
      .then(({ default: Peer }) => {
        if (!alive) return;
        handle = startSession({
          Peer,
          role: session.role,
          code: session.code,
          name: session.name,
          onSnap: (next) => { if (alive) setSnap(next); },
          onStatus: (next) => { if (alive) setStatus(next); },
          onError: (message) => { if (alive) setError(message); },
          onId: (id) => { if (alive) setMyId(id); },
        });
        if (!alive) {
          handle.destroy();
          return;
        }
        apiRef.current = handle;
      })
      .catch(() => {
        if (alive) setError("Couldn't load the online table.");
      });
    return () => {
      alive = false;
      handle?.destroy();
      apiRef.current = null;
    };
  }, [session]);

  function leave() {
    apiRef.current?.destroy();
    apiRef.current = null;
    setSession(null);
    setSnap(null);
    setMyId("");
    setLocked(false);
    setMyFleet(null);
    setError("");
    setStatus("");
    setEntry(joinCode ? "join" : "pick");
  }

  if (!session) {
    return (
      <section className="bb-online">
        {entry === "pick" && (
          <>
            <h3>Play on your own phones</h3>
            <p>One person hosts. Everyone else opens the link. Your ships never leave your phone — the table only hears which ship was hit.</p>
            <div className="bb-actions">
              <button type="button" className="bb-go" onClick={() => setEntry("host")}>Host a table</button>
              <button type="button" className="bb-text" onClick={() => setEntry("join")}>Join with a code</button>
            </div>
          </>
        )}
        {entry === "host" && (
          <form
            className="bb-names"
            onSubmit={(event) => {
              event.preventDefault();
              const clean = name.trim();
              if (!clean) return;
              setSession({ role: "host", code: makeCode(), name: clean });
            }}
          >
            <h3>Host a table</h3>
            <label className="bb-name">
              <span>Your name</span>
              <input value={name} maxLength={24} autoComplete="nickname" onChange={(event) => setName(event.target.value)} />
            </label>
            <div className="bb-actions">
              <button type="button" className="bb-text" onClick={() => setEntry("pick")}>Back</button>
              <button type="submit" className="bb-go" disabled={!name.trim()}>Open the table</button>
            </div>
          </form>
        )}
        {entry === "join" && (
          <form
            className="bb-names"
            onSubmit={(event) => {
              event.preventDefault();
              const cleanName = name.trim();
              const cleanCode = code.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
              if (!cleanName || cleanCode.length < 5) return;
              setSession({ role: "guest", code: cleanCode, name: cleanName });
            }}
          >
            <h3>Join a table</h3>
            <label className="bb-name">
              <span>Your name</span>
              <input value={name} maxLength={24} autoComplete="nickname" onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="bb-name">
              <span>Code</span>
              <input
                value={code}
                maxLength={8}
                autoCapitalize="characters"
                onChange={(event) => setCode(event.target.value.toLowerCase())}
              />
            </label>
            <div className="bb-actions">
              <button type="button" className="bb-text" onClick={() => setEntry("pick")}>Back</button>
              <button type="submit" className="bb-go" disabled={!name.trim() || code.trim().length < 5}>Join</button>
            </div>
          </form>
        )}
      </section>
    );
  }

  const link = `${window.location.origin}/Beckner?join=${session.code}`;
  const me = snap?.players.find((player) => player.id === myId);
  const disconnected = (snap?.players || []).filter((player) => !player.connected && !player.left && player.id !== myId);

  return (
    <section className="bb-online">
      <div className="bb-actions bb-spread">
        <p className="bb-code">Table {session.code.toUpperCase()}</p>
        <button type="button" className="bb-text" onClick={leave}>Leave</button>
      </div>
      {error && <p className="bb-error" role="alert">{error}</p>}
      {!snap && <p>{status === "reconnecting" ? "Reconnecting…" : "Opening the table…"}</p>}
      {snap?.phase === "lobby" && (
        <div>
          <p>Send this link. Each person puts in their own name.</p>
          <p className="bb-link">
            <a href={link}>{link}</a>
          </p>
          <button
            type="button"
            className="bb-text"
            onClick={() => {
              navigator.clipboard?.writeText(link).then(() => {
                setCopied(true);
              }).catch(() => setCopied(false));
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
          <PlayerList players={snap.players} myId={myId} />
          {session.role === "host" && (
            <button
              type="button"
              className="bb-go"
              disabled={snap.players.length < 2}
              onClick={() => apiRef.current?.startPlacing()}
            >
              Everyone's here — place ships
            </button>
          )}
          {session.role !== "host" && <p>Waiting for the host to start.</p>}
        </div>
      )}
      {snap?.phase === "placing" && !locked && (
        <Placement
          playerName={me?.name || session.name}
          onSubmit={(fleet) => {
            setMyFleet(fleet);
            apiRef.current?.setFleet(fleet);
            apiRef.current?.ready();
            setLocked(true);
          }}
        />
      )}
      {snap?.phase === "placing" && locked && (
        <div>
          <h3>Fleet is set</h3>
          <p>Waiting for everyone else to lock theirs in.</p>
          <ul>
            {snap.players.map((player) => (
              <li key={player.id}>{player.name}{player.ready ? " · ready" : ""}</li>
            ))}
          </ul>
          {session.role === "host" && (
            <button
              type="button"
              className="bb-go"
              disabled={!snap.players.every((player) => player.ready && player.connected && !player.left)}
              onClick={() => apiRef.current?.startPlay()}
            >
              Start playing
            </button>
          )}
        </div>
      )}
      {(snap?.phase === "play" || snap?.phase === "over") && (
        <LiveTable
          snap={snap}
          myId={myId}
          myFleet={myFleet}
          apiRef={apiRef}
          disconnected={disconnected}
          isHost={session.role === "host"}
        />
      )}
    </section>
  );
}

function LiveTable({ snap, myId, myFleet, apiRef, disconnected, isHost }) {
  const current = snap.players.find((player) => player.id === snap.turnId);
  const myTurn = current?.id === myId;
  const busy = !!snap.pending || !!snap.askingHits;
  const canShoot = myTurn && snap.phase === "play" && !snap.result && !snap.winner && !busy;
  const logs = logsFromResults(snap.players.map((player) => player.id), snap.results);
  let waiting = "";
  if (snap.pending) waiting = `Checking ${snap.pending}…`;
  else if (snap.askingHits && snap.bangs?.length) {
    waiting = `Bang — ${snap.bangs.join(" and ")}. Writing down the hits…`;
  } else if (snap.askingHits) {
    waiting = snap.waitingOn?.length ? `Waiting on ${snap.waitingOn.join(", ")}…` : "Writing down the hits…";
  } else if (snap.waitingOn?.length) waiting = `Waiting on ${snap.waitingOn.join(", ")}…`;
  else if (!myTurn && snap.phase === "play" && !snap.result) waiting = `Waiting for ${current?.name || "the next player"}.`;

  return (
    <div>
      {disconnected.length > 0 && (
        <div className="bb-error" role="status">
          <p>{disconnected.map((player) => player.name).join(", ")} disconnected. Dropping someone removes their ships and mines.</p>
          {isHost && disconnected.map((player) => (
            <button key={player.id} type="button" className="bb-text" onClick={() => apiRef.current?.drop(player.id)}>
              Drop {player.name}
            </button>
          ))}
        </div>
      )}
      <PlayBoard
        players={snap.players}
        logs={logs}
        currentId={snap.turnId}
        turnNumber={snap.turnNumber}
        history={snap.history}
        salvo={snap.salvo}
        pending={snap.pending}
        result={snap.result}
        winner={snap.winner}
        waiting={waiting}
        interactive={canShoot}
        onAim={canShoot ? (key) => apiRef.current?.aim(key) : undefined}
        onDone={canShoot ? () => apiRef.current?.done() : undefined}
        onContinue={snap.result && snap.phase !== "over" ? () => apiRef.current?.next() : undefined}
      />
      {myFleet && (
        <details className="bb-private" open>
          <summary>My ships</summary>
          <div className="bb-boardwrap">
            <Grid
              letters={lettersFrom(myFleet)}
              marks={marksFrom(snap.history, [], null)}
              label="Your ships"
            />
          </div>
        </details>
      )}
    </div>
  );
}

function PlayerList({ players, myId }) {
  return (
    <ul className="bb-roster">
      {players.map((player) => (
        <li key={player.id}>
          {player.name}{player.id === myId ? " (you)" : ""}
        </li>
      ))}
    </ul>
  );
}

export default OnlineGame;
