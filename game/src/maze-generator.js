// Seeded maze carving: recursive backtracker plus a few knocked-through loops,
// so folding and route choice matter instead of one forced corridor.
export const DIRS = [
  { dx: 0, dy: -1, wall: 1, opposite: 4, name: "north" },
  { dx: 1, dy: 0, wall: 2, opposite: 8, name: "east" },
  { dx: 0, dy: 1, wall: 4, opposite: 1, name: "south" },
  { dx: -1, dy: 0, wall: 8, opposite: 2, name: "west" },
];

export function seededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function insideMaze(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

export function generateMaze(chapter) {
  const { cols, rows } = chapter;
  const rand = seededRandom(chapter.seed);
  const walls = new Array(cols * rows).fill(15);
  const seen = new Array(cols * rows).fill(false);
  const stack = [{ x: 0, y: rows - 1 }];
  seen[cellIndex({ cols }, 0, rows - 1)] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rand() * options.length)];
    const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
    walls[cur.y * cols + cur.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    seen[ny * cols + nx] = true;
    stack.push({ x: nx, y: ny });
  }
  // Knock through extra walls: loops make ink and folds into real decisions.
  let loops = Math.floor(cols * rows / 14);
  while (loops-- > 0) {
    const x = 1 + Math.floor(rand() * (cols - 2));
    const y = 1 + Math.floor(rand() * (rows - 2));
    const dir = DIRS[Math.floor(rand() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    walls[y * cols + x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
  }
  const maze = { cols, rows, walls, start: { x: 0, y: rows - 1 }, exit: { x: cols - 1, y: 0 } };
  maze.deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const open = DIRS.filter((d) => !(walls[y * cols + x] & d.wall)).length;
    const isEnd = (x === maze.start.x && y === maze.start.y) || (x === maze.exit.x && y === maze.exit.y);
    if (open === 1 && !isEnd) maze.deadEnds.push({ x, y });
  }
  return maze;
}

export function canWalk(maze, x, y, dir, blocked) {
  if (maze.walls[y * maze.cols + x] & dir.wall) return false;
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!insideMaze(maze, nx, ny)) return false;
  return !(blocked && blocked.has(ny * maze.cols + nx));
}

export function findPath(maze, from, to, blocked) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const dir of DIRS) {
      if (!canWalk(maze, cur.x, cur.y, dir, blocked)) continue;
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      if (!prev.has(key(nx, ny))) { prev.set(key(nx, ny), cur); queue.push({ x: nx, y: ny }); }
    }
  }
  if (!prev.has(key(to.x, to.y))) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) { path.unshift(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path;
}

export function scatterPickups(maze, chapter, avoid) {
  const rand = seededRandom(chapter.seed * 7 + 13);
  const pots = [], magnets = [];
  const taken = new Set(avoid.map((c) => c.y * maze.cols + c.x));
  const place = (list, count, fromDeadEnds) => {
    let guard = 0;
    while (list.length < count && guard++ < 600) {
      const cell = fromDeadEnds && maze.deadEnds.length
        ? maze.deadEnds[Math.floor(rand() * maze.deadEnds.length)]
        : { x: Math.floor(rand() * maze.cols), y: Math.floor(rand() * maze.rows) };
      const k = cell.y * maze.cols + cell.x;
      if (taken.has(k)) continue;
      taken.add(k); list.push({ x: cell.x, y: cell.y, taken: false });
    }
  };
  place(pots, chapter.pots, false);
  place(magnets, chapter.magnets, true);
  return { pots, magnets };
}
