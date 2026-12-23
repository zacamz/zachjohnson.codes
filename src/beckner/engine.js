export const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O"];
export const ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

export const SHIPS = [
  { id: "C", name: "Carrier", length: 4 },
  { id: "B", name: "Battleship", length: 3 },
  { id: "D", name: "Destroyer", length: 2 },
  { id: "S", name: "Sub", length: 1 },
];

export const MINE_COUNT = 2;

export function cellKey(col, row) {
  return `${col}${row}`;
}

export function isCell(key) {
  if (typeof key !== "string" || key.length < 2 || key.length > 3) return false;
  const col = key[0];
  const rowText = key.slice(1);
  const row = Number(rowText);
  return COLS.includes(col) && String(row) === rowText && row >= 1 && row <= 15;
}

export function emptyFleet() {
  return { C: [], B: [], D: [], S: [], mines: [] };
}

export function emptyLog() {
  return { C: [], B: [], D: [], S: [] };
}

export function emptyDamage() {
  return { C: 0, B: 0, D: 0, S: 0 };
}

export function occupiedCells(fleet) {
  return new Set([
    ...(fleet?.C || []),
    ...(fleet?.B || []),
    ...(fleet?.D || []),
    ...(fleet?.S || []),
    ...(fleet?.mines || []),
  ]);
}

export function shipCells(col, row, length, direction) {
  const start = COLS.indexOf(col);
  if (start < 0 || row < 1 || row > 15) return null;
  const cells = [];
  for (let i = 0; i < length; i += 1) {
    const colIndex = direction === "down" ? start : start + i;
    const nextRow = direction === "down" ? row + i : row;
    if (colIndex < 0 || colIndex >= COLS.length || nextRow < 1 || nextRow > 15) return null;
    cells.push(cellKey(COLS[colIndex], nextRow));
  }
  return cells;
}

export function fleetComplete(fleet) {
  if (!fleet) return false;
  const shipsReady = SHIPS.every((ship) => fleet[ship.id]?.length === ship.length);
  return shipsReady && fleet.mines?.length === MINE_COUNT;
}

export function budgetFromSunk(sunk) {
  const gone = new Set(sunk || []);
  return SHIPS.reduce((sum, ship) => sum + (gone.has(ship.id) ? 0 : ship.length), 0);
}

export function sunkShips(fleet, shotSet) {
  if (!fleet) return [];
  return SHIPS.filter((ship) => {
    const cells = fleet[ship.id] || [];
    return cells.length === ship.length && cells.every((cell) => shotSet.has(cell));
  }).map((ship) => ship.id);
}

export function hitsInSalvo(fleet, salvo) {
  const shots = new Set(salvo || []);
  const counts = emptyDamage();
  if (!fleet) return counts;
  SHIPS.forEach((ship) => {
    counts[ship.id] = (fleet[ship.id] || []).filter((cell) => shots.has(cell)).length;
  });
  return counts;
}

export function addLog(log, counts, turnNumber) {
  const next = emptyLog();
  SHIPS.forEach((ship) => {
    next[ship.id] = [...(log?.[ship.id] || [])];
    const hits = counts?.[ship.id] || 0;
    for (let i = 0; i < hits; i += 1) next[ship.id].push(turnNumber);
  });
  return next;
}

export function normalizeCounts(counts) {
  const next = emptyDamage();
  SHIPS.forEach((ship) => {
    const value = Number(counts?.[ship.id] ?? 0);
    if (!Number.isFinite(value)) return;
    next[ship.id] = Math.max(0, Math.min(ship.length, Math.floor(value)));
  });
  return next;
}

export function reportHits(fleet, salvo, history) {
  return {
    counts: hitsInSalvo(fleet, salvo),
    sunk: sunkShips(fleet, new Set([...(history || []), ...(salvo || [])])),
  };
}

export function logsFromResults(playerIds, results) {
  const logs = {};
  playerIds.forEach((id) => {
    logs[id] = emptyLog();
  });
  (results || []).forEach((result) => {
    (result.hits || []).forEach((hit) => {
      if (!logs[hit.id]) logs[hit.id] = emptyLog();
      logs[hit.id] = addLog(logs[hit.id], hit.counts, result.n);
    });
  });
  return logs;
}

export function marksFrom(history, salvo, turnNumber) {
  const marks = {};
  (history || []).forEach((shot) => {
    marks[shot.k] = shot.n;
  });
  if (turnNumber) {
    (salvo || []).forEach((key) => {
      marks[key] = turnNumber;
    });
  }
  return marks;
}

export function lettersFrom(fleet) {
  const letters = {};
  if (!fleet) return letters;
  SHIPS.forEach((ship) => {
    (fleet[ship.id] || []).forEach((cell) => {
      letters[cell] = ship.id;
    });
  });
  (fleet.mines || []).forEach((cell) => {
    letters[cell] = "X";
  });
  return letters;
}

export function hitPhrase(counts) {
  return SHIPS.flatMap((ship) => {
    const hits = counts?.[ship.id] || 0;
    if (!hits) return [];
    return [hits > 1 ? `${ship.name} ×${hits}` : ship.name];
  }).join(", ");
}

export function shipNames(ids) {
  return (ids || [])
    .map((id) => SHIPS.find((ship) => ship.id === id)?.name || id)
    .join(", ");
}
