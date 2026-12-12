// Maze generation: a recursive-backtracker maze, braided with loops so a wrong
// turn can be escaped, then dressed with brass keys, locked gates on the true
// route, lantern oil, compass charges and thorn beds. Keys are always placed
// where they can be reached before their gate, so every maze is solvable.
import { makeSeededRandom } from './seededRandom.js';

export const TILE_FLOOR = 0;
export const TILE_WALL = 1;
export const TILE_GATE = 2;

export const DIRS = [
  { dx: 0, dy: -1, name: 'north', opposite: 'south' },
  { dx: 1, dy: 0, name: 'east', opposite: 'west' },
  { dx: 0, dy: 1, name: 'south', opposite: 'north' },
  { dx: -1, dy: 0, name: 'west', opposite: 'east' },
];

export const cellKey = (x, y) => `${x},${y}`;
export const cellCentreTile = (cx, cy) => ({ tx: cx * 2 + 1, ty: cy * 2 + 1 });

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, walls: { north: true, east: true, south: true, west: true }, visited: false });
    }
  }
  return cells;
}

export const cellAt = (maze, x, y) =>
  (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) ? null : maze.cells[y * maze.cols + x];

/** Carve a perfect maze with an iterative recursive backtracker. */
function carvePerfectMaze(maze, rng) {
  const stack = [maze.cells[0]];
  maze.cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: cellAt(maze, current.x + dir.dx, current.y + dir.dy) }))
      .filter(({ next }) => next && !next.visited);
    if (options.length === 0) { stack.pop(); continue; }
    const { dir, next } = rng.pick(options);
    current.walls[dir.name] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

/**
 * Knock out extra walls: loops give escape routes and make the Warden fair.
 * A loop is only kept if the locked gates still bar the way to the exit —
 * braiding must never let a player slip around a gate without its key.
 */
function braidMazeWithLoops(maze, rng, braidFactor, gates = []) {
  let removed = 0;
  for (const cell of rng.shuffle(maze.cells)) {
    const deadEnd = DIRS.filter((d) => cell.walls[d.name]).length === 3;
    if (!deadEnd && !rng.chance(braidFactor * 0.35)) continue;
    if (deadEnd && !rng.chance(braidFactor)) continue;
    const closed = DIRS.filter((d) => cell.walls[d.name] && cellAt(maze, cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const dir = rng.pick(closed);
    const neighbour = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
    cell.walls[dir.name] = false;
    neighbour.walls[dir.opposite] = false;
    // Every single gate must stay unavoidable on its own, not just together.
    const bypassesAGate = gates.some((gate) => floodDistances(
      maze, maze.start, new Set([edgeName(gate.a, gate.b), edgeName(gate.b, gate.a)]),
    ).has(cellKey(maze.exit.x, maze.exit.y)));
    if (bypassesAGate) {
      cell.walls[dir.name] = true;
      neighbour.walls[dir.opposite] = true;
      continue;
    }
    removed += 1;
  }
  return removed;
}

/**
 * Breadth-first distances over maze cells. `blockedEdges` holds "x,y>nx,ny"
 * strings for locked gates the walker may not cross (the Warden ignores them).
 */
export function floodDistances(maze, from, blockedEdges = new Set()) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [cellAt(maze, from.x, from.y)];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const d = dist.get(cellKey(cell.x, cell.y));
    for (const dir of DIRS) {
      if (cell.walls[dir.name]) continue;
      const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
      if (!next || dist.has(cellKey(next.x, next.y))) continue;
      if (blockedEdges.has(`${cell.x},${cell.y}>${next.x},${next.y}`)) continue;
      dist.set(cellKey(next.x, next.y), d + 1);
      queue.push(next);
    }
  }
  return dist;
}

/** Shortest cell path (inclusive) or null. Used by the Warden and click-to-walk. */
export function findCellPath(maze, from, to, blockedEdges = new Set()) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [cellAt(maze, from.x, from.y)];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const dir of DIRS) {
      if (cell.walls[dir.name]) continue;
      const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
      if (!next || cameFrom.has(cellKey(next.x, next.y))) continue;
      if (blockedEdges.has(`${cell.x},${cell.y}>${next.x},${next.y}`)) continue;
      cameFrom.set(cellKey(next.x, next.y), cell);
      if (next.x === to.x && next.y === to.y) {
        const path = [{ x: next.x, y: next.y }];
        let cursor = cell;
        while (cursor) { path.push({ x: cursor.x, y: cursor.y }); cursor = cameFrom.get(cellKey(cursor.x, cursor.y)); }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

/** Expand cells into the tile grid the collision and renderer use. */
function buildTileGrid(maze) {
  const tileCols = maze.cols * 2 + 1;
  const tileRows = maze.rows * 2 + 1;
  const tiles = new Uint8Array(tileCols * tileRows).fill(TILE_WALL);
  for (const cell of maze.cells) {
    const { tx, ty } = cellCentreTile(cell.x, cell.y);
    tiles[ty * tileCols + tx] = TILE_FLOOR;
    if (!cell.walls.east) tiles[ty * tileCols + tx + 1] = TILE_FLOOR;
    if (!cell.walls.south) tiles[(ty + 1) * tileCols + tx] = TILE_FLOOR;
  }
  return { tiles, tileCols, tileRows };
}

const edgeName = (a, b) => `${a.x},${a.y}>${b.x},${b.y}`;

/**
 * Place locked gates along the start-to-exit route and hide each brass key in
 * a far corner of the region reachable before that gate. Returns gates + keys.
 */
function placeKeysAndGates(maze, rng, gateCount) {
  const gates = [];
  const keys = [];
  const blocked = new Set();
  const route = findCellPath(maze, maze.start, maze.exit) || [];
  if (route.length < 8 || gateCount === 0) return { gates, keys, blocked };
  for (let g = 0; g < gateCount; g += 1) {
    const at = Math.floor(route.length * (0.42 + 0.18 * g));
    let placed = false;
    for (let probe = at; probe < route.length - 2 && !placed; probe += 1) {
      const a = route[probe];
      const b = route[probe + 1];
      if (blocked.has(edgeName(a, b))) continue;
      // The key must be reachable once earlier gates are open, but before
      // this gate — ideally in the stretch between the previous gate and
      // this one, so each key is earned in order.
      const trial = new Set(blocked);
      trial.add(edgeName(a, b)); trial.add(edgeName(b, a));
      const reachBeforeAll = floodDistances(maze, maze.start, trial);
      if (reachBeforeAll.has(cellKey(maze.exit.x, maze.exit.y))) continue; // a loop bypasses it; try later
      const onlyThisGate = new Set([edgeName(a, b), edgeName(b, a)]);
      const reach = floodDistances(maze, maze.start, onlyThisGate);
      let candidates = [...reach.entries()]
        .map(([key, d]) => { const [x, y] = key.split(',').map(Number); return { x, y, d }; })
        .filter((c) => c.d >= 5 && !(c.x === maze.start.x && c.y === maze.start.y)
          && !keys.some((k) => k.x === c.x && k.y === c.y));
      const betweenGates = candidates.filter((c) => !reachBeforeAll.has(cellKey(c.x, c.y)));
      if (betweenGates.length > 0) candidates = betweenGates;
      if (candidates.length === 0) continue;
      candidates.sort((p, q) => q.d - p.d);
      const keyCell = rng.pick(candidates.slice(0, Math.max(1, Math.floor(candidates.length / 4))));
      const gateTile = { tx: a.x + b.x + 1, ty: a.y + b.y + 1 };
      gates.push({ id: g, a, b, tx: gateTile.tx, ty: gateTile.ty, open: false, openAnim: 0 });
      keys.push({ x: keyCell.x, y: keyCell.y, gateId: g, taken: false });
      blocked.add(edgeName(a, b)); blocked.add(edgeName(b, a));
      placed = true;
    }
  }
  return { gates, keys, blocked };
}

/** Scatter pickups and thorn beds away from start, exit, keys and the true route's first steps. */
function scatterPickupsAndThorns(maze, rng, spec, reserved) {
  const dist = floodDistances(maze, maze.start);
  const free = maze.cells
    .filter((c) => !reserved.has(cellKey(c.x, c.y)) && (dist.get(cellKey(c.x, c.y)) || 0) >= 4)
    .map((c) => ({ x: c.x, y: c.y }));
  const shuffled = rng.shuffle(free);
  const pickups = [];
  const kinds = [];
  for (let i = 0; i < spec.oil; i += 1) kinds.push('oil');
  for (let i = 0; i < spec.compass; i += 1) kinds.push('compass');
  for (let i = 0; i < spec.chalk; i += 1) kinds.push('chalk');
  for (let i = 0; i < spec.hearts; i += 1) kinds.push('heart');
  kinds.forEach((kind, i) => {
    if (shuffled[i]) pickups.push({ ...shuffled[i], kind, taken: false });
  });
  const thorns = shuffled.slice(kinds.length, kinds.length + spec.thorns)
    .map((c) => ({ ...c, stingCooldown: 0 }));
  return { pickups, thorns };
}

/**
 * Generate one complete level: braided maze, far exit, key/gate chain,
 * pickups, thorns and Warden spawn cells far from the start.
 */
export function generateMazeWithLoops(spec, seed) {
  const rng = makeSeededRandom(seed);
  const maze = {
    cols: spec.cols, rows: spec.rows,
    cells: blankCells(spec.cols, spec.rows),
    start: { x: 0, y: spec.rows - 1 },
    exit: { x: spec.cols - 1, y: 0 },
    seed,
  };
  carvePerfectMaze(maze, rng);
  // Exit: the farthest cell from the start, biased to the far corner.
  const dist = floodDistances(maze, maze.start);
  let best = maze.exit; let bestScore = -1;
  for (const cell of maze.cells) {
    const score = (dist.get(cellKey(cell.x, cell.y)) || 0) + (cell.x + (spec.rows - cell.y)) * 0.35;
    if (score > bestScore) { bestScore = score; best = { x: cell.x, y: cell.y }; }
  }
  maze.exit = best;
  // Gates first, while the maze is still perfect and every route edge is a
  // bridge; then braid loops that never bypass a locked gate.
  const { gates, keys, blocked } = placeKeysAndGates(maze, rng, spec.gates);
  maze.loopsBraided = braidMazeWithLoops(maze, rng, spec.braid, gates);
  maze.gates = gates;
  maze.keys = keys;
  maze.lockedEdges = blocked;
  const reserved = new Set([
    cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y),
    ...keys.map((k) => cellKey(k.x, k.y)),
  ]);
  const { pickups, thorns } = scatterPickupsAndThorns(maze, rng, spec, reserved);
  maze.pickups = pickups;
  maze.thorns = thorns;
  const grid = buildTileGrid(maze);
  maze.tiles = grid.tiles; maze.tileCols = grid.tileCols; maze.tileRows = grid.tileRows;
  for (const gate of gates) maze.tiles[gate.ty * maze.tileCols + gate.tx] = TILE_GATE;
  // Warden spawns: far from start, spread apart.
  const farCells = maze.cells
    .map((c) => ({ x: c.x, y: c.y, d: dist.get(cellKey(c.x, c.y)) || 0 }))
    .filter((c) => c.d >= Math.floor(spec.cols * 0.7))
    .sort((a, b) => b.d - a.d);
  maze.wardenSpawns = [];
  for (const candidate of farCells) {
    if (maze.wardenSpawns.length >= spec.wardens) break;
    if (maze.wardenSpawns.every((s) => Math.abs(s.x - candidate.x) + Math.abs(s.y - candidate.y) >= 6)) {
      maze.wardenSpawns.push({ x: candidate.x, y: candidate.y });
    }
  }
  while (maze.wardenSpawns.length < spec.wardens && farCells.length > 0) {
    maze.wardenSpawns.push({ x: farCells[0].x, y: farCells[0].y });
  }
  maze.solutionLength = (findCellPath(maze, maze.start, maze.exit) || []).length;
  return maze;
}

/** Is this tile solid for the player right now (walls and still-locked gates)? */
export function isSolidTile(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.tileCols || ty >= maze.tileRows) return true;
  const tile = maze.tiles[ty * maze.tileCols + tx];
  if (tile === TILE_WALL) return true;
  if (tile === TILE_GATE) {
    const gate = maze.gates.find((g) => g.tx === tx && g.ty === ty);
    return !gate || !gate.open;
  }
  return false;
}

/** Locked-gate edges, for pathfinding that must respect keys. */
export function lockedGateEdges(maze) {
  const edges = new Set();
  for (const gate of maze.gates) {
    if (!gate.open) { edges.add(edgeName(gate.a, gate.b)); edges.add(edgeName(gate.b, gate.a)); }
  }
  return edges;
}
