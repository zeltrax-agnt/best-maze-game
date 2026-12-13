// Sunlock Canals boot and game loop: smooth boat movement between cells,
// held-key sailing, click-to-sail courses, tide clock and level flow.
import { DIRECTIONS, shortestCanalPath } from "./maze-generator.js";
import {
  createRunState, tryMoveBoat, turnSluiceWheel, dropChalkMark, tickTideClock,
} from "./tide-state.js";
import { drawWholeScene, boardGeometry, cellCenter } from "./canal-renderer.js";
import { bindKeyboardAndMouse, cellFromCanvasPoint, buttonFromCanvasPoint } from "./input-controls.js";
import { stageScreenshotState } from "./shot-staging.js";
import {
  ensureAudioContext, toggleMute, playSplashStep, playWallBump, playKeyChime,
  playSluiceGroan, playDeadEndThud, playWinArpeggio,
} from "./sound-synth.js";

const canvas = document.getElementById("canal-canvas");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
const seed = params.get("seed") || "sunlock-river";

let state = shotName ? stageScreenshotState(shotName, seed) : createRunState(0, seed);
if (!shotName) state.showStart = true;
let queuedDirection = null;
let lastFrameAt = performance.now() / 1000;
let framesDrawn = 0;

export function announceStatus() {
  statusLine.textContent = state.message;
}

export function handleMoveEvents(events) {
  for (const event of events) {
    if (event === "key") playKeyChime();
    else if (event === "dead-end") playDeadEndThud();
    else if (event === "bump") playWallBump();
    else if (event === "locked") playWallBump();
    else if (event === "win") {
      playWinArpeggio();
      spawnWinConfetti();
    }
  }
  if (events.length > 0) announceStatus();
}

export function spawnWinConfetti() {
  const geometry = boardGeometry(state.maze);
  const { px, py } = cellCenter(geometry, state.maze.exit.x, state.maze.exit.y);
  const colors = ["#ff6b35", "#ffb400", "#17b6c9", "#2ecc71", "#ff9ecb"];
  for (let i = 0; i < 110; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    state.confetti.push({
      x: px,
      y: py,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 160,
      spin: Math.random() * Math.PI,
      color: colors[i % colors.length],
    });
  }
}

export function boatIsGliding() {
  return Math.abs(state.drawX - state.player.x) > 0.02 ||
    Math.abs(state.drawY - state.player.y) > 0.02;
}

export function attemptDirection(dir, now) {
  ensureAudioContext();
  state.showStart = false;
  if (boatIsGliding()) {
    queuedDirection = dir;
    return;
  }
  state.autoPath = [];
  const events = tryMoveBoat(state, dir, now);
  if (!events.includes("bump")) playSplashStep();
  handleMoveEvents(events);
}

export function stepAlongAutoPath(now) {
  if (state.autoPath.length === 0 || boatIsGliding()) return;
  const next = state.autoPath.shift();
  const dir = DIRECTIONS.find((d) =>
    state.player.x + d.dx === next.x && state.player.y + d.dy === next.y);
  if (!dir) {
    state.autoPath = [];
    return;
  }
  state.facing = dir.name;
  const events = tryMoveBoat(state, dir, now);
  if (!events.includes("bump")) playSplashStep();
  handleMoveEvents(events);
}

export function restartCanal() {
  const levelIndex = state.levelIndex;
  state = createRunState(levelIndex, seed);
  queuedDirection = null;
  announceStatus();
}

export function advanceToNextCanal() {
  if (!state.finished) return;
  const nextLevel = Math.min(state.levelIndex + 1, 4);
  const carriedScore = state.score;
  state = createRunState(nextLevel, seed);
  state.score = carriedScore;
  queuedDirection = null;
  announceStatus();
}

export function plotCourseTo(cell, now) {
  ensureAudioContext();
  state.showStart = false;
  const wheelHere = state.maze.sluices.some((s) =>
    s.wheel.x === cell.x && s.wheel.y === cell.y &&
    Math.abs(s.wheel.x - state.player.x) + Math.abs(s.wheel.y - state.player.y) <= 1);
  if (wheelHere) {
    pressSluiceButton(now);
    return;
  }
  const path = shortestCanalPath(state.maze, state.player, cell, state.sluiceOpen);
  if (path.length > 1) {
    state.autoPath = path.slice(1);
    state.message = "Course plotted — sailing " + state.autoPath.length + " reaches. Click elsewhere to re-plot.";
    announceStatus();
  }
}

export function pressSluiceButton(now) {
  ensureAudioContext();
  state.showStart = false;
  const sluice = turnSluiceWheel(state, now);
  if (sluice) playSluiceGroan(state.sluiceOpen[sluice.id]);
  announceStatus();
}

const heldKeys = bindKeyboardAndMouse(canvas, {
  onDirection: (dir) => attemptDirection(dir, performance.now() / 1000),
  onSluice: () => pressSluiceButton(performance.now() / 1000),
  onChalk: () => { dropChalkMark(state, performance.now() / 1000); announceStatus(); },
  onRestart: () => restartCanal(),
  onMute: () => {
    state.message = toggleMute() ? "Sound muted. M brings the splashes back." : "Sound on — splashes, chimes and sluice groans.";
    announceStatus();
  },
  onNext: () => advanceToNextCanal(),
  onButton: (id) => {
    if (id === "sluice") pressSluiceButton(performance.now() / 1000);
    else if (id === "chalk") { dropChalkMark(state, performance.now() / 1000); announceStatus(); }
  },
  onCellClick: (cell) => plotCourseTo(cell, performance.now() / 1000),
  getCellAt: (point) => cellFromCanvasPoint(state, point),
  getButtonAt: (point) => buttonFromCanvasPoint(state, point),
});

export function glideBoatTowardCell(deltaSeconds) {
  const speed = 7.5;
  const dx = state.player.x - state.drawX;
  const dy = state.player.y - state.drawY;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.001) {
    state.drawX = state.player.x;
    state.drawY = state.player.y;
    return;
  }
  const step = Math.min(distance, speed * deltaSeconds);
  state.drawX += (dx / distance) * step;
  state.drawY += (dy / distance) * step;
}

export function updateConfetti(deltaSeconds) {
  for (const piece of state.confetti) {
    piece.x += (piece.vx || 0) * deltaSeconds;
    piece.y += (piece.vy || 0) * deltaSeconds;
    piece.vy = (piece.vy || 0) + 320 * deltaSeconds;
    piece.spin += deltaSeconds * 5;
  }
  state.confetti = state.confetti.filter((piece) => piece.y < 740);
}

export function gameLoop() {
  const now = performance.now() / 1000;
  const delta = Math.min(0.05, now - lastFrameAt);
  lastFrameAt = now;

  if (!shotName) {
    tickTideClock(state, delta);
    glideBoatTowardCell(delta);
    if (!boatIsGliding()) {
      if (queuedDirection) {
        const dir = queuedDirection;
        queuedDirection = null;
        attemptDirection(dir, now);
      } else if (heldKeys.size > 0) {
        const heldName = [...heldKeys][heldKeys.size - 1];
        attemptDirection(DIRECTIONS.find((d) => d.name === heldName), now);
      } else {
        stepAlongAutoPath(now);
      }
    }
    updateConfetti(delta);
  }

  // Wall bump: a short shove toward the sandstone, then the boat settles.
  let bumpX = 0;
  let bumpY = 0;
  if (state.bumpDir && now < state.bumpUntil) {
    const strength = (state.bumpUntil - now) / 0.22;
    bumpX = state.bumpDir.dx * 0.14 * strength;
    bumpY = state.bumpDir.dy * 0.14 * strength;
  }
  const savedX = state.drawX;
  const savedY = state.drawY;
  state.drawX += bumpX;
  state.drawY += bumpY;
  drawWholeScene(ctx, state, shotName ? 12.5 : now);
  state.drawX = savedX;
  state.drawY = savedY;

  framesDrawn++;
  if (shotName && framesDrawn >= 3) window.__shotReady = true;
  requestAnimationFrame(gameLoop);
}

announceStatus();
requestAnimationFrame(gameLoop);
