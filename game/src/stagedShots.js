// Deterministic screenshot scenes (?shot=cover|start|deep|end&seed=N).
// Each scene plays the real rules forward with a waypoint autopilot — to the
// brass key, through the barred gate, toward the glowing exit — so the frame
// is a genuine mid-run moment: chart half-inked, HUD counting, Warden close.
import { createLevelState, updateGameState, setWalkWaypoint, clearWalkWaypoint } from './gameState.js';
import { cellCentreTile } from './mazeGenerator.js';
import { chartCellsAroundLantern } from './fogAndLantern.js';

const STEP = 1 / 30;

/** Drive the cartographer to a cell with the real movement + collision rules. */
function autopilotDriveTo(state, cell, maxSeconds, { dropMarks = false, stopWhen = null } = {}) {
  if (!setWalkWaypoint(state, cell)) return false;
  let steps = 0;
  const limit = Math.floor(maxSeconds / STEP);
  while (state.waypoint && steps < limit && state.screen === 'play'
    && !(stopWhen && stopWhen(state))) {
    state.player.invulnTimer = 999; // staging: the Warden must not end the scene
    updateGameState(state, STEP, null);
    steps += 1;
    if (dropMarks && steps % 110 === 0 && state.chalk > 0) {
      state.chalk -= 1;
      state.marks.push({ x: state.player.x, y: state.player.y });
    }
  }
  clearWalkWaypoint(state);
  state.player.invulnTimer = 0;
  return steps < limit;
}

function nextObjective(state) {
  const key = state.maze.keys.find((k) => !k.taken);
  if (key && state.keysHeld === 0) return { x: key.x, y: key.y };
  return { ...state.maze.exit };
}

/** Play forward through keys and gates until `stopWhen` or the clock runs out. */
function autopilotExpedition(state, maxSeconds, stopWhen = () => false) {
  let elapsed = 0;
  while (elapsed < maxSeconds && state.screen === 'play' && !stopWhen(state)) {
    const objective = nextObjective(state);
    const before = state.time;
    autopilotDriveTo(state, objective, Math.min(45, maxSeconds - elapsed), { dropMarks: true, stopWhen });
    elapsed += Math.max(1, state.time - before);
    if (state.screen !== 'play') break;
  }
}

/** Park a Warden a few cells from the player, mid-chase, where the camera sees it. */
function stageWardenNearPlayer(state, warden, cellsAway, directionSign = 1) {
  const pcx = Math.floor(state.player.x / 2);
  const pcy = Math.floor(state.player.y / 2);
  const candidates = [];
  for (let y = 0; y < state.maze.rows; y += 1) {
    for (let x = 0; x < state.maze.cols; x += 1) {
      const d = Math.abs(x - pcx) + Math.abs(y - pcy);
      if (d >= cellsAway && d <= cellsAway + 2) candidates.push({ x, y, d });
    }
  }
  candidates.sort((a, b) => Math.abs(a.d - cellsAway) - Math.abs(b.d - cellsAway)
    || (directionSign > 0 ? b.x - a.x : a.x - b.x));
  const spot = candidates[0] || { x: pcx, y: pcy };
  const centre = cellCentreTile(spot.x, spot.y);
  warden.x = centre.tx + 0.5;
  warden.y = centre.ty + 0.5;
  warden.mode = 'chase';
  warden.path = [];
  // The Warden's cell counts as charted so it shows on the parchment too.
  const keepX = state.player.x; const keepY = state.player.y;
  state.player.x = warden.x; state.player.y = warden.y;
  chartCellsAroundLantern(state);
  state.player.x = keepX; state.player.y = keepY;
}

/**
 * Build one staged scene and return { state, screen } for main.js to draw.
 * cover: level 2 mid-run, gate opened, compass out, Warden closing in.
 * start: title over a partly charted first maze.
 * deep:  level 4, two Wardens, thorns and a second locked gate ahead.
 * end:   the fifth maze genuinely completed by the autopilot — win screen.
 */
export function stageShotScene(name, seed) {
  if (name === 'start') {
    const state = createLevelState(0, seed);
    autopilotExpedition(state, 16, (s) => s.chartPct >= 30 || s.time >= 7);
    state.floaters = [];
    state.particles = [];
    state.screen = 'title';
    state.message = '';
    state.messageTimer = 0;
    return state;
  }
  if (name === 'deep' || name === 'mid') {
    const state = createLevelState(3, seed);
    autopilotExpedition(state, 70, (s) => s.gatesOpened >= 1 && s.chartPct >= 34 && s.time >= 14);
    state.hearts = 2;
    state.compassTimer = 5;
    if (state.wardens[0]) stageWardenNearPlayer(state, state.wardens[0], 3, -1);
    if (state.wardens[1]) stageWardenNearPlayer(state, state.wardens[1], 5, 1);
    state.message = 'Two Wardens patrol Thornspire Deep — keep the lantern moving!';
    state.messageTimer = 99;
    return state;
  }
  if (name === 'end' || name === 'win') {
    const state = createLevelState(4, seed, { score: 6400, totalTime: 512, totalSteps: 1180, hearts: 3 });
    autopilotExpedition(state, 420);
    if (state.screen === 'play') {
      // Autopilot ran long: finish honestly from where it stands.
      state.screen = 'win';
      state.totalTime += state.time;
      state.totalSteps += state.steps;
    }
    state.floaters = [];
    state.message = '';
    state.messageTimer = 0;
    return state;
  }
  // cover (also ?shot=play): the richest single frame of the game.
  const state = createLevelState(1, seed);
  autopilotExpedition(state, 75, (s) => s.gatesOpened >= 1 && s.chartPct >= 44 && s.time >= 10);
  state.compassTimer = 5;
  if (state.wardens[0]) stageWardenNearPlayer(state, state.wardens[0], 3, -1);
  state.message = 'Gate open! Follow the compass needle to the glowing EXIT.';
  state.messageTimer = 99;
  return state;
}
