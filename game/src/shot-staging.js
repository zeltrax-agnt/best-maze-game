// Screenshot staging: ?shot=cover|start|sluice|win sails the boat along real
// routes through the real maze, so every screenshot is an honest render of
// a reachable game state — mid-run, start card, sluice moment and the win.
import { shortestCanalPath, cellKey, findDeadEnds } from "./maze-generator.js";
import { createRunState, markChartSeen } from "./tide-state.js";

export function sailRouteThrough(state, waypoints) {
  let cursor = { x: state.player.x, y: state.player.y };
  for (const waypoint of waypoints) {
    const leg = shortestCanalPath(state.maze, cursor, waypoint, state.sluiceOpen);
    for (const step of leg.slice(1)) {
      state.player = { x: step.x, y: step.y };
      state.steps++;
      state.visited.add(cellKey(step.x, step.y));
      markChartSeen(state, step.x, step.y);
      state.trail.push({ x: step.x, y: step.y });
    }
    if (leg.length > 0) cursor = waypoint;
  }
  state.drawX = state.player.x;
  state.drawY = state.player.y;
  state.started = true;
}

export function collectKeyAt(state, index) {
  const key = state.maze.keys[index];
  if (key && !key.taken) {
    key.taken = true;
    state.keysHeld++;
    state.score += 250;
  }
}

export function chalkOneDeadEndDetour(state) {
  const deadEnds = findDeadEnds(state.maze)
    .filter((c) => !state.maze.keys.some((k) => k.x === c.x && k.y === c.y))
    .filter((c) => !(c.x === state.maze.exit.x && c.y === state.maze.exit.y));
  if (deadEnds.length === 0) return;
  const target = deadEnds[Math.floor(deadEnds.length / 2)];
  const before = { x: state.player.x, y: state.player.y };
  sailRouteThrough(state, [target]);
  state.chalkMarks.add(cellKey(target.x, target.y));
  state.deadEndsHit.add(cellKey(target.x, target.y));
  sailRouteThrough(state, [before]);
}

export function stageScreenshotState(shotName, seed) {
  if (shotName === "start") {
    const state = createRunState(0, seed);
    state.showStart = true;
    return state;
  }
  if (shotName === "sluice") {
    const state = createRunState(2, seed);
    const sluice = state.maze.sluices[0];
    sailRouteThrough(state, [state.maze.keys[0], sluice.wheel]);
    collectKeyAt(state, 0);
    state.sluiceOpen[sluice.id] = true;
    state.sluicesTurned = 1;
    state.score += 100;
    state.elapsed = 96;
    state.tideLeft = state.level.tideSeconds - 104;
    state.facing = "east";
    state.banner = "SLUICE " + sluice.label + " OPEN — new channel cut through!";
    state.bannerUntil = Number.MAX_SAFE_INTEGER;
    state.message = "Water rushes through gate " + sluice.label + ". Your route just changed — sail the green chevrons.";
    return state;
  }
  if (shotName === "win") {
    const state = createRunState(1, seed);
    sailRouteThrough(state, [...state.maze.keys, state.maze.exit]);
    state.maze.keys.forEach((_, index) => collectKeyAt(state, index));
    if (state.maze.sluices[0]) {
      state.sluiceOpen[state.maze.sluices[0].id] = true;
      state.sluicesTurned = 1;
    }
    state.elapsed = 128;
    state.tideLeft = 64;
    state.finished = true;
    state.score += 500 + 64 * 5;
    state.message = "Every key aboard and the gold gate swung wide. The chart tells the whole voyage.";
    state.confetti = makeStagedConfetti();
    return state;
  }
  // Cover: mid-run on canal 2 — one key aboard, one sluice open, a chalked
  // dead end behind the boat, chart half inked, exit lock in plain sight.
  const state = createRunState(1, seed);
  const sluice = state.maze.sluices[0];
  sailRouteThrough(state, [state.maze.keys[0]]);
  collectKeyAt(state, 0);
  chalkOneDeadEndDetour(state);
  if (sluice) {
    sailRouteThrough(state, [sluice.wheel]);
    state.sluiceOpen[sluice.id] = true;
    state.sluicesTurned = 1;
    state.score += 100;
  }
  const towardExit = shortestCanalPath(state.maze, state.player, state.maze.exit, state.sluiceOpen);
  const advance = towardExit[Math.min(towardExit.length - 1, Math.floor(towardExit.length * 0.45))];
  if (advance) sailRouteThrough(state, [advance]);
  state.elapsed = 74;
  state.tideLeft = state.level.tideSeconds - 82;
  state.facing = "east";
  state.banner = "SLUICE " + (sluice ? sluice.label : "A") + " OPEN — new channel cut through!";
  state.bannerUntil = Number.MAX_SAFE_INTEGER;
  state.message = "One key aboard, gate " + (sluice ? sluice.label : "A") +
    " open, chalk X on the dead end. One more key, then the EXIT LOCK.";
  return state;
}

export function makeStagedConfetti() {
  const colors = ["#ff6b35", "#ffb400", "#17b6c9", "#2ecc71", "#ff9ecb"];
  const pieces = [];
  for (let i = 0; i < 90; i++) {
    pieces.push({
      x: 60 + ((i * 137) % 800),
      y: 110 + ((i * 89) % 520),
      vx: 0,
      vy: 0,
      spin: i * 0.7,
      color: colors[i % colors.length],
    });
  }
  return pieces;
}
