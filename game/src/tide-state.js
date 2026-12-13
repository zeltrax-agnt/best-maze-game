// Run state and rules: tide clock, steps, brass keys, sluice gates,
// chalk marks, dead-end penalties and the win check. No drawing lives here.
import { generateCanalMaze, cellKey, openNeighbours } from "./maze-generator.js";

export const CANAL_LEVELS = [
  { name: "First Reach", cols: 13, rows: 9, tideSeconds: 150 },
  { name: "Reed Bend", cols: 15, rows: 11, tideSeconds: 180 },
  { name: "Brass Narrows", cols: 17, rows: 11, tideSeconds: 210 },
  { name: "Twin Sluices", cols: 19, rows: 13, tideSeconds: 250 },
  { name: "The Sunlock", cols: 21, rows: 13, tideSeconds: 290 },
];

export const DEAD_END_TIDE_COST = 4;

export function createRunState(levelIndex, seed) {
  const level = CANAL_LEVELS[Math.min(levelIndex, CANAL_LEVELS.length - 1)];
  const maze = generateCanalMaze(level.cols, level.rows, seed + ":level:" + levelIndex);
  const state = {
    levelIndex,
    level,
    seed,
    maze,
    player: { x: maze.start.x, y: maze.start.y },
    drawX: maze.start.x,
    drawY: maze.start.y,
    facing: "east",
    steps: 0,
    keysHeld: 0,
    score: 0,
    elapsed: 0,
    tideLeft: level.tideSeconds,
    started: false,
    finished: false,
    failed: false,
    visited: new Set(),
    seen: new Set(),
    trail: [],
    chalkMarks: new Set(),
    deadEndsHit: new Set(),
    sluiceOpen: maze.sluices.map(() => false),
    sluicesTurned: 0,
    banner: "",
    bannerUntil: 0,
    bumpUntil: 0,
    bumpDir: null,
    autoPath: [],
    confetti: [],
    message: "Find " + maze.keys.length + " brass keys, then reach the EXIT LOCK.",
  };
  markChartSeen(state, state.player.x, state.player.y);
  state.visited.add(cellKey(state.player.x, state.player.y));
  return state;
}

export function markChartSeen(state, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows) {
        state.seen.add(cellKey(nx, ny));
      }
    }
  }
}

export function showBanner(state, text, now, seconds) {
  state.banner = text;
  state.bannerUntil = now + (seconds || 2.4);
}

export function isDeadEndCell(state, x, y) {
  const cell = state.maze.cells[y * state.maze.cols + x];
  const open = cell.walls.filter((w) => !w).length;
  const special = (x === state.maze.exit.x && y === state.maze.exit.y) ||
    (x === state.maze.start.x && y === state.maze.start.y) ||
    state.maze.keys.some((k) => k.x === x && k.y === y) ||
    state.maze.sluices.some((s) => s.wheel.x === x && s.wheel.y === y);
  return open <= 1 && !special;
}

export function enterCell(state, x, y, now) {
  const events = [];
  state.player = { x, y };
  state.steps++;
  state.started = true;
  state.visited.add(cellKey(x, y));
  markChartSeen(state, x, y);
  state.trail.push({ x, y });
  if (state.trail.length > 90) state.trail.shift();

  const key = state.maze.keys.find((k) => !k.taken && k.x === x && k.y === y);
  if (key) {
    key.taken = true;
    state.keysHeld++;
    state.score += 250;
    events.push("key");
    showBanner(state, "BRASS KEY " + state.keysHeld + " OF " + state.maze.keys.length + "!", now, 2.2);
    state.message = state.keysHeld >= state.maze.keys.length
      ? "Every key aboard — the EXIT LOCK will open. Sail for the gold gate!"
      : "Key aboard. " + (state.maze.keys.length - state.keysHeld) + " more, then the EXIT LOCK.";
  }

  if (isDeadEndCell(state, x, y) && !state.deadEndsHit.has(cellKey(x, y))) {
    state.deadEndsHit.add(cellKey(x, y));
    state.chalkMarks.add(cellKey(x, y));
    state.tideLeft = Math.max(0, state.tideLeft - DEAD_END_TIDE_COST);
    events.push("dead-end");
    showBanner(state, "DEAD END — TIDE -" + DEAD_END_TIDE_COST + "s, chalk X dropped", now, 2.4);
    state.message = "A wrong turn costs tide. The chalk X keeps you out of this one.";
  }

  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    if (state.keysHeld >= state.maze.keys.length) {
      state.finished = true;
      state.score += 500 + Math.round(state.tideLeft) * 5;
      events.push("win");
      showBanner(state, "SUNLOCK OPEN!", now, 4);
    } else {
      events.push("locked");
      showBanner(state, "LOCKED — needs " + state.maze.keys.length + " brass keys", now, 2.4);
      state.message = "The lock gate is real, and so is its padlock. Keys first.";
    }
  }
  return events;
}

export function tryMoveBoat(state, dir, now) {
  if (state.finished || state.failed) return [];
  const options = openNeighbours(state.maze, state.player.x, state.player.y, state.sluiceOpen);
  const step = options.find((o) => o.dir === dir);
  state.facing = dir.name;
  if (!step) {
    state.bumpUntil = now + 0.22;
    state.bumpDir = dir;
    return ["bump"];
  }
  return enterCell(state, step.x, step.y, now);
}

export function nearestSluiceWheel(state) {
  let best = null;
  let bestDistance = 99;
  for (const sluice of state.maze.sluices) {
    const d = Math.abs(sluice.wheel.x - state.player.x) + Math.abs(sluice.wheel.y - state.player.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = sluice;
    }
  }
  return bestDistance <= 1 ? best : null;
}

export function turnSluiceWheel(state, now) {
  const sluice = nearestSluiceWheel(state);
  if (!sluice) {
    showBanner(state, "No sluice wheel within reach — stand on a red wheel", now, 2);
    return null;
  }
  state.sluiceOpen[sluice.id] = !state.sluiceOpen[sluice.id];
  state.sluicesTurned++;
  state.started = true;
  if (state.sluiceOpen[sluice.id]) state.score += 100;
  showBanner(
    state,
    "SLUICE " + sluice.label + (state.sluiceOpen[sluice.id] ? " OPEN — new channel cut through!" : " CLOSED — channel sealed"),
    now, 2.8,
  );
  state.message = state.sluiceOpen[sluice.id]
    ? "Water rushes through gate " + sluice.label + ". Your route just changed."
    : "Gate " + sluice.label + " thuds shut. The old route is the only route.";
  return sluice;
}

export function dropChalkMark(state, now) {
  const key = cellKey(state.player.x, state.player.y);
  if (state.chalkMarks.has(key)) state.chalkMarks.delete(key);
  else state.chalkMarks.add(key);
  showBanner(state, "Chalk mark " + (state.chalkMarks.has(key) ? "dropped" : "rubbed out"), now, 1.4);
}

export function tickTideClock(state, deltaSeconds) {
  if (!state.started || state.finished || state.failed) return;
  state.elapsed += deltaSeconds;
  state.tideLeft -= deltaSeconds;
  if (state.tideLeft <= 0) {
    state.tideLeft = 0;
    state.failed = true;
    state.message = "The tide went out and left the boat in the mud. Restart the canal.";
  }
}

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}
