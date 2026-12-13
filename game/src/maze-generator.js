// Canal maze generation: carve a perfect maze, braid a few loops so routes
// can be chosen, then place brass keys, sluice wheels and their shortcut gates.
import { makeSeededRandom, randomInt, shuffleInPlace } from "./seeded-random.js";

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: "east", dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: "south", dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: "west", dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function cellKey(x, y) {
  return x + "," + y;
}

export function insideMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function generateCanalMaze(cols, rows, seed) {
  const random = makeSeededRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS.filter((dir) => {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      return insideMaze({ cols, rows }, nx, ny) && !at(nx, ny).visited;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[randomInt(random, options.length)];
    const next = at(current.x + dir.dx, current.y + dir.dy);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  braidLoopsIntoMaze({ cols, rows, cells }, random, Math.floor(cols * rows / 14));
  const maze = {
    cols,
    rows,
    cells,
    start: { x: 0, y: rows - 1 },
    exit: { x: cols - 1, y: 0 },
    keys: [],
    sluices: [],
  };
  placeKeysAndSluices(maze, random);
  return maze;
}

export function braidLoopsIntoMaze(maze, random, loopCount) {
  const at = (x, y) => maze.cells[y * maze.cols + x];
  let made = 0;
  let guard = 0;
  while (made < loopCount && guard++ < 400) {
    const x = randomInt(random, maze.cols);
    const y = randomInt(random, maze.rows);
    const dir = DIRECTIONS[randomInt(random, 4)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny) || !at(x, y).walls[dir.wall]) continue;
    at(x, y).walls[dir.wall] = false;
    at(nx, ny).walls[dir.opposite] = false;
    made++;
  }
}

export function openNeighbours(maze, x, y, sluiceStates) {
  const cell = maze.cells[y * maze.cols + x];
  const result = [];
  for (const dir of DIRECTIONS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny)) continue;
    if (!cell.walls[dir.wall]) {
      result.push({ x: nx, y: ny, dir, viaGate: null });
      continue;
    }
    const gate = gateBetween(maze, x, y, nx, ny);
    if (gate && sluiceStates && sluiceStates[gate.id]) {
      result.push({ x: nx, y: ny, dir, viaGate: gate });
    }
  }
  return result;
}

export function gateBetween(maze, x, y, nx, ny) {
  for (const sluice of maze.sluices) {
    const g = sluice.gate;
    if ((g.ax === x && g.ay === y && g.bx === nx && g.by === ny) ||
        (g.ax === nx && g.ay === ny && g.bx === x && g.by === y)) return sluice;
  }
  return null;
}

export function shortestCanalPath(maze, from, to, sluiceStates) {
  const queue = [from];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const next of openNeighbours(maze, current.x, current.y, sluiceStates)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      queue.push(next);
    }
  }
  if (!cameFrom.has(cellKey(to.x, to.y))) return [];
  const path = [];
  let cursor = { x: to.x, y: to.y };
  while (cursor) {
    path.unshift(cursor);
    cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
  }
  return path;
}

export function canalDistances(maze, from, sluiceStates) {
  const distance = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    const here = distance.get(cellKey(current.x, current.y));
    for (const next of openNeighbours(maze, current.x, current.y, sluiceStates)) {
      const key = cellKey(next.x, next.y);
      if (distance.has(key)) continue;
      distance.set(key, here + 1);
      queue.push(next);
    }
  }
  return distance;
}

export function findDeadEnds(maze) {
  return maze.cells.filter((cell) => cell.walls.filter((w) => !w).length === 1);
}

export function placeKeysAndSluices(maze, random) {
  const fromStart = canalDistances(maze, maze.start, null);
  const deadEnds = findDeadEnds(maze)
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y))
    .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y))
    .sort((a, b) => (fromStart.get(cellKey(b.x, b.y)) || 0) - (fromStart.get(cellKey(a.x, a.y)) || 0));
  const keyCount = maze.cols >= 17 ? 3 : 2;
  const spread = shuffleInPlace(random, deadEnds.slice(0, Math.max(6, deadEnds.length >> 1)));
  for (const cell of spread) {
    if (maze.keys.length >= keyCount) break;
    if (maze.keys.some((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) < 5)) continue;
    maze.keys.push({ x: cell.x, y: cell.y, taken: false });
  }
  while (maze.keys.length < keyCount && deadEnds.length > 0) {
    const cell = deadEnds[maze.keys.length % deadEnds.length];
    if (!maze.keys.some((k) => k.x === cell.x && k.y === cell.y)) {
      maze.keys.push({ x: cell.x, y: cell.y, taken: false });
    } else break;
  }

  // A sluice gate is a walled edge joining two far-apart reaches of canal.
  // Turning its wheel opens a real shortcut; turning it again closes it.
  const gateCandidates = [];
  for (const cell of maze.cells) {
    for (const dir of [DIRECTIONS[1], DIRECTIONS[2]]) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (!insideMaze(maze, nx, ny) || !cell.walls[dir.wall]) continue;
      const apart = Math.abs((fromStart.get(cellKey(cell.x, cell.y)) || 0) -
                             (fromStart.get(cellKey(nx, ny)) || 0));
      if (apart >= 8) gateCandidates.push({ ax: cell.x, ay: cell.y, bx: nx, by: ny, apart });
    }
  }
  shuffleInPlace(random, gateCandidates);
  gateCandidates.sort((a, b) => b.apart - a.apart);
  const wheelSpots = maze.cells
    .filter((c) => c.walls.filter((w) => !w).length >= 3)
    .filter((c) => !maze.keys.some((k) => k.x === c.x && k.y === c.y));
  shuffleInPlace(random, wheelSpots);
  const sluiceCount = maze.cols >= 17 ? 3 : 2;
  for (const gate of gateCandidates) {
    if (maze.sluices.length >= sluiceCount) break;
    if (maze.sluices.some((s) => Math.abs(s.gate.ax - gate.ax) + Math.abs(s.gate.ay - gate.ay) < 6)) continue;
    const wheel = wheelSpots.find((c) =>
      !maze.sluices.some((s) => s.wheel.x === c.x && s.wheel.y === c.y) &&
      Math.abs(c.x - gate.ax) + Math.abs(c.y - gate.ay) >= 3);
    if (!wheel) continue;
    maze.sluices.push({
      id: maze.sluices.length,
      gate,
      wheel: { x: wheel.x, y: wheel.y },
      label: ["A", "B", "C"][maze.sluices.length],
    });
  }
}
