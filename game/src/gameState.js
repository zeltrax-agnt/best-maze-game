// Game state and rules: five charting expeditions of growing size, each with
// more loops, more locked gates and faster Wardens. Movement is smooth and
// continuous with circle-versus-tile collision; every pickup, sting, catch
// and charted cell feeds the timer, step counter and score the HUD shows.
import {
  generateMazeWithLoops, isSolidTile, lockedGateEdges, findCellPath, cellCentreTile,
} from './mazeGenerator.js';
import { chartCellsAroundLantern } from './fogAndLantern.js';
import { spawnWardens, updateWardenHunter, CATCH_PENALTY_SECONDS } from './wardenHunter.js';
import * as sfx from './soundSynth.js';

export const LEVEL_SPECS = [
  { name: 'The Sunken Hedge', cols: 13, rows: 9, braid: 0.55, gates: 1, wardens: 1, wardenSpeed: 3.1, oil: 2, compass: 2, chalk: 1, hearts: 1, thorns: 2 },
  { name: 'Vault of Brambles', cols: 17, rows: 11, braid: 0.5, gates: 1, wardens: 1, wardenSpeed: 3.45, oil: 2, compass: 2, chalk: 2, hearts: 1, thorns: 4 },
  { name: 'The Drowned Arcade', cols: 21, rows: 13, braid: 0.45, gates: 2, wardens: 2, wardenSpeed: 3.7, oil: 3, compass: 2, chalk: 2, hearts: 1, thorns: 6 },
  { name: 'Thornspire Deep', cols: 25, rows: 15, braid: 0.42, gates: 2, wardens: 2, wardenSpeed: 4.0, oil: 3, compass: 3, chalk: 2, hearts: 2, thorns: 9 },
  { name: 'The Cartographer’s Night', cols: 29, rows: 17, braid: 0.4, gates: 3, wardens: 3, wardenSpeed: 4.3, oil: 4, compass: 3, chalk: 3, hearts: 2, thorns: 12 },
];

export const PLAYER_RADIUS = 0.34; // in tiles
export const PLAYER_SPEED = 7.4; // tiles per second — answers at once, never sluggish

export function createLevelState(levelIndex, seed, carry = {}) {
  const spec = LEVEL_SPECS[levelIndex];
  const maze = generateMazeWithLoops(spec, seed + levelIndex * 7919);
  const start = cellCentreTile(maze.start.x, maze.start.y);
  const state = {
    levelIndex, spec, maze, seed,
    screen: 'play',
    player: {
      x: start.tx + 0.5, y: start.ty + 0.5,
      facing: 1, bobPhase: 0, moving: false, invulnTimer: 0, squash: 0,
    },
    wardens: spawnWardens(maze, spec, seed + levelIndex * 104729),
    explored: new Set(),
    time: 0, steps: 0, distanceTiles: 0, stepAccumulator: 0,
    score: carry.score || 0,
    totalTime: carry.totalTime || 0, totalSteps: carry.totalSteps || 0,
    hearts: carry.hearts ?? 3,
    keysHeld: 0, oil: 0, compassCharges: 1, compassTimer: 0, chalk: 6,
    marks: [], particles: [], floaters: [],
    waypoint: null, waypointPath: [], waypointIndex: 0,
    message: '', messageTimer: 0,
    chartPct: 0, caughtCount: 0, keysFound: 0, gatesOpened: 0,
    flashTimer: 0, shakeTimer: 0, finishTimer: 0, footstepTimer: 0,
    elapsed: 0, levelBonus: 0,
  };
  chartCellsAroundLantern(state);
  showMessage(state, `Chart ${spec.name} — find the brass key, then the glowing gate.`);
  return state;
}

export function showMessage(state, text) {
  state.message = text;
  state.messageTimer = 4.2;
}

function spawnParticles(state, x, y, colour, count = 14, speed = 2.2) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.7,
      life: 0.55 + Math.random() * 0.5, maxLife: 1, colour, size: 0.05 + Math.random() * 0.07,
    });
  }
}

function addFloater(state, x, y, text, colour = '#ffd98a') {
  state.floaters.push({ x, y, text, colour, life: 1.5 });
}

/** Circle-versus-solid-tiles collision, resolved one axis at a time so walls slide. */
function moveWithCollision(state, dx, dy) {
  const p = state.player;
  const r = PLAYER_RADIUS;
  const blocked = (x, y) => {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty += 1) {
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx += 1) {
        if (!isSolidTile(state.maze, tx, ty)) continue;
        const nearX = Math.max(tx, Math.min(x, tx + 1));
        const nearY = Math.max(ty, Math.min(y, ty + 1));
        if ((x - nearX) ** 2 + (y - nearY) ** 2 < r * r) return true;
      }
    }
    return false;
  };
  if (!blocked(p.x + dx, p.y)) p.x += dx; else p.squash = 1;
  if (!blocked(p.x, p.y + dy)) p.y += dy; else p.squash = 1;
}

/** Click-to-walk: pathfind to a cell, respecting locked gates. */
export function setWalkWaypoint(state, cell) {
  const from = {
    x: Math.max(0, Math.min(state.maze.cols - 1, Math.floor(state.player.x / 2))),
    y: Math.max(0, Math.min(state.maze.rows - 1, Math.floor(state.player.y / 2))),
  };
  let path = findCellPath(state.maze, from, cell, lockedGateEdges(state.maze));
  if ((!path || path.length < 2) && state.keysHeld > 0) {
    // Holding a brass key, route through the locked gate — it opens on touch.
    path = findCellPath(state.maze, from, cell);
  }
  if (!path || path.length < 2) {
    showMessage(state, 'No charted route there — a locked gate may bar the way.');
    return false;
  }
  state.waypoint = cell;
  state.waypointPath = path;
  state.waypointIndex = 1;
  return true;
}

export function clearWalkWaypoint(state) {
  state.waypoint = null;
  state.waypointPath = [];
}

function waypointWish(state) {
  if (!state.waypoint || state.waypointIndex >= state.waypointPath.length) {
    clearWalkWaypoint(state);
    return null;
  }
  const cell = state.waypointPath[state.waypointIndex];
  const centre = cellCentreTile(cell.x, cell.y);
  const dx = centre.tx + 0.5 - state.player.x;
  const dy = centre.ty + 0.5 - state.player.y;
  if (Math.hypot(dx, dy) < 0.22) {
    state.waypointIndex += 1;
    return waypointWish(state);
  }
  const length = Math.hypot(dx, dy);
  return { x: dx / length, y: dy / length };
}

function nearCell(state, cx, cy, radiusTiles = 0.85) {
  const centre = cellCentreTile(cx, cy);
  return Math.hypot(state.player.x - (centre.tx + 0.5), state.player.y - (centre.ty + 0.5)) < radiusTiles;
}

function collectPickupsAndKeys(state) {
  for (const key of state.maze.keys) {
    if (key.taken || !nearCell(state, key.x, key.y)) continue;
    key.taken = true;
    state.keysHeld += 1;
    state.keysFound += 1;
    state.score += 150;
    const centre = cellCentreTile(key.x, key.y);
    spawnParticles(state, centre.tx + 0.5, centre.ty + 0.5, '#ffcf5e', 20, 2.6);
    addFloater(state, centre.tx + 0.5, centre.ty, 'BRASS KEY +150');
    showMessage(state, 'Brass key in hand — it will open the next locked gate you touch.');
    sfx.playKeyChime();
  }
  for (const pickup of state.maze.pickups) {
    if (pickup.taken || !nearCell(state, pickup.x, pickup.y)) continue;
    pickup.taken = true;
    const centre = cellCentreTile(pickup.x, pickup.y);
    const labels = {
      oil: ['LANTERN OIL — light widens', '#ffb347', () => { state.oil += 1; }],
      compass: ['COMPASS CHARGE +1 (Q)', '#9fe8ff', () => { state.compassCharges += 1; }],
      chalk: ['CHALK +4 (C marks a dead end)', '#f4ecd8', () => { state.chalk += 4; }],
      heart: ['HEART RESTORED', '#ff8fa3', () => { state.hearts = Math.min(5, state.hearts + 1); }],
    };
    const [label, colour, apply] = labels[pickup.kind];
    apply();
    state.score += 60;
    spawnParticles(state, centre.tx + 0.5, centre.ty + 0.5, colour, 14, 2);
    addFloater(state, centre.tx + 0.5, centre.ty, label, colour);
    sfx.playPickupSparkle();
  }
}

function tryOpenGates(state) {
  for (const gate of state.maze.gates) {
    if (gate.open) { gate.openAnim = Math.min(1, gate.openAnim + 0.04); continue; }
    const dist = Math.hypot(state.player.x - (gate.tx + 0.5), state.player.y - (gate.ty + 0.5));
    if (dist > 1.25) continue;
    if (state.keysHeld > 0) {
      gate.open = true;
      state.keysHeld -= 1;
      state.gatesOpened += 1;
      state.score += 200;
      spawnParticles(state, gate.tx + 0.5, gate.ty + 0.5, '#7dffd4', 26, 3);
      addFloater(state, gate.tx + 0.5, gate.ty - 0.4, 'GATE OPEN +200', '#7dffd4');
      showMessage(state, 'The brass key turns. The way deeper is open.');
      sfx.playGateCreak();
      if (state.waypoint) setWalkWaypoint(state, state.waypoint);
    } else if (state.messageTimer <= 0) {
      showMessage(state, 'Locked. A brass key hides somewhere in the charted dark.');
    }
  }
}

function thornBedsBite(state, dt) {
  for (const thorn of state.maze.thorns) {
    thorn.stingCooldown = Math.max(0, thorn.stingCooldown - dt);
    if (thorn.stingCooldown > 0 || !nearCell(state, thorn.x, thorn.y, 0.7)) continue;
    thorn.stingCooldown = 2.5;
    state.time += 3;
    state.score = Math.max(0, state.score - 40);
    state.flashTimer = 0.25;
    const centre = cellCentreTile(thorn.x, thorn.y);
    addFloater(state, centre.tx + 0.5, centre.ty, 'THORNS +3s', '#ff9d7a');
    showMessage(state, 'Thorn bed! +3 seconds while you pick the barbs out.');
    sfx.playThornSting();
  }
}

function wardenCaughtPlayer(state, warden) {
  state.hearts -= 1;
  state.caughtCount += 1;
  state.time += CATCH_PENALTY_SECONDS;
  state.score = Math.max(0, state.score - 120);
  state.flashTimer = 0.6;
  state.shakeTimer = 0.45;
  warden.stunTimer = 3.5;
  spawnParticles(state, state.player.x, state.player.y, '#ff6b81', 30, 3.4);
  addFloater(state, state.player.x, state.player.y - 0.8, `CAUGHT! +${CATCH_PENALTY_SECONDS}s`, '#ff8fa3');
  sfx.playCaughtSting();
  if (state.hearts <= 0) {
    state.screen = 'gameOver';
    showMessage(state, 'The Wardens keep the chart tonight.');
    return;
  }
  const start = cellCentreTile(state.maze.start.x, state.maze.start.y);
  state.player.x = start.tx + 0.5;
  state.player.y = start.ty + 0.5;
  state.player.invulnTimer = 2.5;
  clearWalkWaypoint(state);
  showMessage(state, `Caught! Back to the trailhead, +${CATCH_PENALTY_SECONDS}s. Your chart survives.`);
}

export function dropChalkMark(state) {
  if (state.screen !== 'play') return;
  if (state.chalk <= 0) { showMessage(state, 'Out of chalk — find a chalk bundle.'); return; }
  state.chalk -= 1;
  state.marks.push({ x: state.player.x, y: state.player.y });
  state.score += 5;
  sfx.playChalkScratch();
  showMessage(state, 'Chalk mark dropped. Dead ends fear you now.');
}

export function useCompassCharge(state) {
  if (state.screen !== 'play') return;
  if (state.compassCharges <= 0) { showMessage(state, 'No compass charges left — find a compass rose.'); return; }
  state.compassCharges -= 1;
  state.compassTimer = 6;
  sfx.playCompassPing();
  showMessage(state, 'The compass needle swings toward the glowing gate…');
}

function finishLevel(state) {
  const par = state.maze.solutionLength * 2.1;
  state.levelBonus = Math.max(0, Math.round((par - state.time) * 12)) + state.chartPct * 4 + state.hearts * 100;
  state.score += state.levelBonus + 500;
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  state.finishTimer = 0;
  const exit = cellCentreTile(state.maze.exit.x, state.maze.exit.y);
  spawnParticles(state, exit.tx + 0.5, exit.ty + 0.5, '#7dffd4', 60, 4.2);
  spawnParticles(state, exit.tx + 0.5, exit.ty + 0.5, '#ffd98a', 40, 3.2);
  if (state.levelIndex >= LEVEL_SPECS.length - 1) {
    state.screen = 'win';
    sfx.playGameWinFanfare();
  } else {
    state.screen = 'levelComplete';
    sfx.playLevelWinArpeggio();
  }
}

/** One fixed-ish simulation step. `wish` is the keyboard direction or null. */
export function updateGameState(state, dt, wish) {
  state.elapsed += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.flashTimer = Math.max(0, state.flashTimer - dt);
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);
  state.player.squash = Math.max(0, state.player.squash - dt * 6);
  state.compassTimer = Math.max(0, state.compassTimer - dt);
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.4 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const floater of state.floaters) { floater.y -= dt * 0.9; floater.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.screen !== 'play') {
    if (state.screen === 'levelComplete' || state.screen === 'win') state.finishTimer += dt;
    return;
  }
  state.time += dt;
  const direction = wish || waypointWish(state);
  state.player.moving = Boolean(direction);
  if (direction) {
    const beforeX = state.player.x; const beforeY = state.player.y;
    moveWithCollision(state, direction.x * PLAYER_SPEED * dt, direction.y * PLAYER_SPEED * dt);
    const moved = Math.hypot(state.player.x - beforeX, state.player.y - beforeY);
    state.distanceTiles += moved;
    state.stepAccumulator += moved;
    while (state.stepAccumulator >= 1.6) { state.stepAccumulator -= 1.6; state.steps += 1; }
    if (Math.abs(direction.x) > 0.1) state.player.facing = direction.x > 0 ? 1 : -1;
    state.player.bobPhase += dt * 11;
    state.footstepTimer -= dt;
    if (moved > 0.001 && state.footstepTimer <= 0) { sfx.playFootstep(); state.footstepTimer = 0.34; }
    // Lantern trail sparks while walking.
    if (Math.random() < 0.35) {
      state.particles.push({
        x: state.player.x + (Math.random() - 0.5) * 0.4, y: state.player.y + 0.25,
        vx: (Math.random() - 0.5) * 0.4, vy: -0.5 - Math.random() * 0.5,
        life: 0.6, maxLife: 0.6, colour: '#ffbf69', size: 0.045,
      });
    }
  }
  chartCellsAroundLantern(state);
  collectPickupsAndKeys(state);
  tryOpenGates(state);
  thornBedsBite(state, dt);
  for (const warden of state.wardens) {
    if (updateWardenHunter(state, warden, dt) === 'caught') {
      wardenCaughtPlayer(state, warden);
      if (state.screen !== 'play') return;
      break;
    }
  }
  if (nearCell(state, state.maze.exit.x, state.maze.exit.y, 0.8)) finishLevel(state);
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
