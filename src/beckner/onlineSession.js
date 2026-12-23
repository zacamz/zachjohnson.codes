import {
  SHIPS,
  budgetFromSunk,
  emptyDamage,
  emptyFleet,
  isCell,
  normalizeCounts,
  reportHits,
} from "./engine";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function makeCode() {
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

export function peerIdFor(code) {
  return `zjbb-${code}`;
}

export function startSession({ Peer, role, code, name, onSnap, onStatus, onError, onId }) {
  let stopped = false;
  let peer = null;
  let guestConn = null;
  let table = null;
  const conns = new Map();
  const fleet = { current: emptyFleet() };
  const mineReplies = new Map();
  const hitReplies = new Map();

  function send(conn, msg) {
    try {
      if (conn?.open) conn.send(msg);
    } catch {
      // The other phone already left.
    }
  }

  function publish() {
    if (!table || stopped) return;
    const snap = snapshot(table);
    onSnap(snap);
    conns.forEach((conn) => send(conn, { t: "state", state: snap }));
  }

  function nameOf(id) {
    return table.players.find((player) => player.id === id)?.name || "Someone";
  }

  function current() {
    return table.players[table.turnIndex];
  }

  function activeIds() {
    return table.players.filter((player) => !player.left && player.connected).map((player) => player.id);
  }

  function stillIn() {
    return table.players.filter((player) => !player.left && budgetFromSunk(player.sunk) > 0);
  }

  function beginAim(key) {
    if (!table || table.phase !== "play" || table.result || table.winner || table.pending || table.askingHits) return;
    if (!isCell(key)) return;
    const shooter = current();
    if (!shooter || shooter.left) return;
    const budget = budgetFromSunk(shooter.sunk);
    const used = new Set([...table.history.map((shot) => shot.k), ...table.salvo]);
    if (used.has(key) || table.salvo.length >= budget) return;
    const missing = table.players.filter((player) => !player.left && !player.connected);
    if (missing.length) {
      table.waitingOn = missing.map((player) => player.name);
      publish();
      return;
    }
    table.pending = key;
    mineReplies.clear();
    const ids = activeIds();
    mineReplies.set(table.hostId, fleet.current.mines.includes(key));
    table.waitingOn = ids.filter((id) => id !== table.hostId).map(nameOf);
    ids.forEach((id) => {
      if (id === table.hostId) return;
      send(conns.get(id), { t: "ask-mine", k: key, n: table.turnNumber });
    });
    publish();
    finishMines();
  }

  function noteMine(id, msg) {
    if (!table?.pending || msg.k !== table.pending || msg.n !== table.turnNumber) return;
    mineReplies.set(id, !!msg.mine);
    finishMines();
  }

  function finishMines() {
    if (!table?.pending) return;
    const ids = activeIds();
    if (!ids.every((id) => mineReplies.has(id))) {
      table.waitingOn = ids.filter((id) => !mineReplies.has(id)).map(nameOf);
      publish();
      return;
    }
    const key = table.pending;
    const bangs = ids.filter((id) => mineReplies.get(id)).map(nameOf);
    table.pending = null;
    table.waitingOn = [];
    table.salvo = [...table.salvo, key];
    if (bangs.length) table.bangs = bangs;
    publish();
    const budget = budgetFromSunk(current().sunk);
    if (bangs.length || table.salvo.length >= budget) requestHits();
  }

  function requestHits() {
    if (!table || table.askingHits || table.pending || !table.salvo.length) return;
    table.askingHits = true;
    hitReplies.clear();
    const payload = {
      t: "ask-hits",
      n: table.turnNumber,
      shots: [...table.salvo],
      history: table.history.map((shot) => shot.k),
    };
    activeIds().forEach((id) => {
      if (id !== table.hostId) send(conns.get(id), payload);
    });
    const own = reportHits(fleet.current, payload.shots, payload.history);
    noteHits(table.hostId, { n: payload.n, counts: own.counts });
  }

  function noteHits(id, msg) {
    if (!table?.askingHits || msg.n !== table.turnNumber) return;
    hitReplies.set(id, normalizeCounts(msg.counts));
    finishHits();
  }

  function finishHits() {
    if (!table?.askingHits) return;
    const ids = activeIds();
    if (!ids.every((id) => hitReplies.has(id))) {
      table.waitingOn = ids.filter((id) => !hitReplies.has(id)).map(nameOf);
      publish();
      return;
    }
    const shots = [...table.salvo];
    const hits = ids.map((id) => {
      const player = table.players.find((item) => item.id === id);
      const counts = hitReplies.get(id);
      const previous = new Set(player.sunk);
      if (!player.damage) player.damage = emptyDamage();
      SHIPS.forEach((ship) => {
        player.damage[ship.id] += counts[ship.id];
      });
      const sunk = SHIPS.filter((ship) => player.damage[ship.id] >= ship.length).map((ship) => ship.id);
      player.sunk = sunk;
      return {
        id,
        name: player.name,
        counts,
        sunkNow: sunk.filter((ship) => !previous.has(ship)),
      };
    });
    const result = {
      n: table.turnNumber,
      shooter: current().name,
      shooterId: current().id,
      shots,
      bangs: [...(table.bangs || [])],
      hits,
    };
    table.results = [...table.results, result];
    table.result = result;
    table.history = [...table.history, ...shots.map((key) => ({ k: key, n: table.turnNumber }))];
    table.salvo = [];
    table.askingHits = false;
    table.pending = null;
    table.waitingOn = [];
    table.bangs = [];
    const alive = stillIn();
    if (alive.length <= 1) {
      table.phase = "over";
      table.winner = alive.length === 1 ? alive[0].id : "draw";
    }
    publish();
  }

  function continueTurn() {
    if (!table?.result || table.phase === "over") return;
    table.result = null;
    table.bangs = [];
    table.pending = null;
    table.askingHits = false;
    table.waitingOn = [];
    const count = table.players.length;
    let found = false;
    for (let step = 0; step < count; step += 1) {
      table.turnIndex = (table.turnIndex + 1) % count;
      const player = current();
      if (player && !player.left && player.connected && budgetFromSunk(player.sunk) > 0) {
        found = true;
        break;
      }
    }
    table.turnNumber += 1;
    const alive = stillIn();
    if (!found || alive.length <= 1) {
      table.phase = "over";
      table.winner = alive.length === 1 ? alive[0].id : "draw";
    }
    publish();
  }

  function skipIdleIfNeeded() {
    if (table.phase !== "play" || table.pending || table.askingHits || table.result) return;
    const player = current();
    if (player && !player.left && player.connected && budgetFromSunk(player.sunk) > 0) return;
    const count = table.players.length;
    for (let step = 0; step < count; step += 1) {
      table.turnIndex = (table.turnIndex + 1) % count;
      const next = current();
      if (next && !next.left && next.connected && budgetFromSunk(next.sunk) > 0) return;
    }
  }

  function drop(id) {
    if (!table || role !== "host" || id === table.hostId) return;
    const player = table.players.find((item) => item.id === id);
    if (!player) return;
    player.left = true;
    player.connected = false;
    const conn = conns.get(id);
    conns.delete(id);
    try { conn?.close(); } catch { /* already gone */ }
    if (table.pending) finishMines();
    if (table.askingHits) finishHits();
    skipIdleIfNeeded();
    const alive = stillIn();
    if (table.phase === "play" && !table.result && alive.length <= 1) {
      table.phase = "over";
      table.winner = alive.length === 1 ? alive[0].id : "draw";
    }
    publish();
  }

  function onGuestMessage(id, msg) {
    if (!table || !msg || typeof msg !== "object") return;
    if (msg.t === "hello") {
      const conn = conns.get(id);
      if (table.phase !== "lobby") {
        send(conn, { t: "error", message: "That table has already started." });
        conn?.close();
        conns.delete(id);
        return;
      }
      if (table.players.length >= 10) {
        send(conn, { t: "error", message: "That table is full." });
        conn?.close();
        conns.delete(id);
        return;
      }
      if (table.players.some((player) => player.id === id)) return;
      table.players.push({
        id,
        name: cleanName(msg.name),
        ready: false,
        sunk: [],
        connected: true,
        left: false,
        damage: emptyDamage(),
      });
      publish();
      return;
    }
    const player = table.players.find((item) => item.id === id);
    if (!player || player.left) return;
    if (msg.t === "ready" && table.phase === "placing") {
      player.ready = true;
      publish();
      return;
    }
    if (msg.t === "aim" && player.id === current()?.id) beginAim(msg.k);
    if (msg.t === "done" && player.id === current()?.id) requestHits();
    if (msg.t === "continue") continueTurn();
    if (msg.t === "mine") noteMine(id, msg);
    if (msg.t === "hits") noteHits(id, msg);
  }

  function startPlacing() {
    if (role !== "host" || !table || table.phase !== "lobby") return;
    if (table.players.filter((player) => !player.left).length < 2) return;
    table.phase = "placing";
    table.players.forEach((player) => {
      player.ready = false;
    });
    publish();
  }

  function startPlay() {
    if (role !== "host" || !table || table.phase !== "placing") return;
    const seated = table.players.filter((player) => !player.left);
    if (seated.length < 2 || !seated.every((player) => player.ready && player.connected)) return;
    table.phase = "play";
    table.turnIndex = 0;
    table.turnNumber = 1;
    table.history = [];
    table.salvo = [];
    table.results = [];
    table.result = null;
    table.pending = null;
    table.askingHits = false;
    table.waitingOn = [];
    table.bangs = [];
    table.winner = null;
    publish();
  }

  function ready() {
    if (role === "host") {
      const me = table?.players.find((player) => player.id === table.hostId);
      if (me) me.ready = true;
      publish();
      return;
    }
    send(guestConn, { t: "ready" });
  }

  function listen(nextPeer) {
    nextPeer.on("error", (err) => {
      if (stopped) return;
      const type = err?.type;
      if (type === "unavailable-id") onError("That code is already in use. Host the table again.");
      else if (type === "peer-unavailable") onError("No open table with that code.");
      else if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
        onError("Can't reach the connection service right now. Pass and play still works on one device.");
      } else onError("The table lost its connection.");
    });
    nextPeer.on("disconnected", () => {
      if (stopped) return;
      onStatus("reconnecting");
      try { nextPeer.reconnect(); } catch { /* reconnect can throw after destroy */ }
    });
  }

  if (role === "host") {
    const hostId = peerIdFor(code);
    table = {
      hostId,
      phase: "lobby",
      players: [{
        id: hostId,
        name: cleanName(name),
        ready: false,
        sunk: [],
        connected: true,
        left: false,
        damage: emptyDamage(),
      }],
      turnIndex: 0,
      turnNumber: 1,
      history: [],
      salvo: [],
      pending: null,
      askingHits: false,
      waitingOn: [],
      result: null,
      results: [],
      winner: null,
      bangs: [],
    };
    onSnap(snapshot(table));
    peer = new Peer(hostId, { debug: 0 });
    listen(peer);
    peer.on("open", (id) => {
      if (stopped) return;
      table.hostId = id;
      table.players[0].id = id;
      onId(id);
      onStatus("open");
      publish();
    });
    peer.on("connection", (conn) => {
      const id = conn.peer;
      conns.set(id, conn);
      conn.on("open", () => {
        if (table) send(conn, { t: "state", state: snapshot(table) });
      });
      conn.on("data", (msg) => onGuestMessage(id, msg));
      conn.on("close", () => {
        conns.delete(id);
        const player = table?.players.find((item) => item.id === id);
        if (player && !player.left) player.connected = false;
        publish();
      });
    });
  } else {
    peer = new Peer({ debug: 0 });
    listen(peer);
    peer.on("open", (id) => {
      if (stopped) return;
      onId(id);
      onStatus("open");
      guestConn = peer.connect(peerIdFor(code), { reliable: true });
      guestConn.on("open", () => {
        send(guestConn, { t: "hello", name: cleanName(name) });
      });
      guestConn.on("data", (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.t === "state") onSnap(msg.state);
        if (msg.t === "error") onError(msg.message || "Couldn't join that table.");
        if (msg.t === "ask-mine") {
          send(guestConn, {
            t: "mine",
            k: msg.k,
            n: msg.n,
            mine: (fleet.current.mines || []).includes(msg.k),
          });
        }
        if (msg.t === "ask-hits") {
          const report = reportHits(fleet.current, msg.shots || [], msg.history || []);
          send(guestConn, { t: "hits", n: msg.n, counts: report.counts });
        }
      });
      guestConn.on("close", () => {
        if (!stopped) onError("Disconnected from the table.");
      });
    });
  }

  return {
    destroy() {
      stopped = true;
      try { guestConn?.close(); } catch { /* already closed */ }
      try { peer?.destroy(); } catch { /* already destroyed */ }
    },
    setFleet(next) { fleet.current = next; },
    aim(key) {
      if (role === "host") beginAim(key);
      else send(guestConn, { t: "aim", k: key });
    },
    done() {
      if (role === "host") requestHits();
      else send(guestConn, { t: "done" });
    },
    next() {
      if (role === "host") continueTurn();
      else send(guestConn, { t: "continue" });
    },
    ready,
    startPlacing,
    startPlay,
    drop,
  };
}

function cleanName(name) {
  const text = String(name || "").trim().replace(/\s+/g, " ").slice(0, 24);
  return text || "Player";
}

function snapshot(table) {
  return {
    phase: table.phase,
    players: table.players.map((player) => ({
      id: player.id,
      name: player.name,
      ready: !!player.ready,
      sunk: [...player.sunk],
      connected: !!player.connected,
      left: !!player.left,
    })),
    turnIndex: table.turnIndex,
    turnId: table.players[table.turnIndex]?.id || null,
    turnNumber: table.turnNumber,
    history: table.history.map((shot) => ({ k: shot.k, n: shot.n })),
    salvo: [...table.salvo],
    pending: table.pending,
    askingHits: !!table.askingHits,
    waitingOn: [...(table.waitingOn || [])],
    result: table.result ? JSON.parse(JSON.stringify(table.result)) : null,
    results: JSON.parse(JSON.stringify(table.results || [])),
    winner: table.winner,
    bangs: [...(table.bangs || [])],
  };
}
