// Lantern Cartographer — entry point. Wires input, state, rendering, the
// parchment chart and the screens together, fits the 1280×720 stage to the
// window, and honours ?shot=cover|start|deep|end&seed=N staged scenes.
import { createLevelState, updateGameState, setWalkWaypoint, clearWalkWaypoint, dropChalkMark, useCompassCharge } from './gameState.js';
import { drawMazeStage } from './renderMaze.js';
import { drawParchmentMinimap } from './minimapCartography.js';
import {
  screenButtons, buttonAtPoint, drawTopHud, drawChartLedger, drawMessageToast,
  drawTitleScreen, drawPauseScreen, drawLevelCompleteScreen, drawWinScreen, drawGameOverScreen,
} from './hudAndScreens.js';
import { createInputControls } from './inputControls.js';
import { stageShotScene } from './stagedShots.js';
import { MAZE_STAGE, mazeOriginFor } from './layoutAndPalette.js';
import { isMuted, setMuted, playButtonClick } from './soundSynth.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 20261212);

let runCounter = 0;
let selectedLevel = 0;
let scoreAtLevelStart = 0;
let state;

if (shotName) {
  state = stageShotScene(shotName, shotSeed);
  selectedLevel = state.levelIndex;
} else {
  state = createLevelState(0, 20261212 + (Date.now() % 9973));
  state.screen = 'title';
  state.message = '';
  state.messageTimer = 0;
}

function fitStageToWindow() {
  const scale = Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
window.addEventListener('resize', fitStageToWindow);
fitStageToWindow();

function startLevel(levelIndex, carry = {}) {
  runCounter += 1;
  scoreAtLevelStart = carry.score || 0;
  state = createLevelState(levelIndex, 20261212 + runCounter * 131 + (Date.now() % 997), carry);
}

function restartLevel() {
  startLevel(state.levelIndex, {
    score: scoreAtLevelStart,
    totalTime: state.totalTime,
    totalSteps: state.totalSteps,
    hearts: 3,
  });
}

function handleButton(id) {
  playButtonClick();
  if (id.startsWith('level-')) {
    selectedLevel = Number(id.slice('level-'.length));
    const keepScreen = state.screen;
    state = createLevelState(selectedLevel, 20261212 + selectedLevel * 7919);
    state.screen = keepScreen === 'title' ? 'title' : keepScreen;
    state.message = '';
    state.messageTimer = 0;
  } else if (id === 'start') {
    startLevel(selectedLevel);
  } else if (id === 'pause') {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
  } else if (id === 'resume') {
    state.screen = 'play';
  } else if (id === 'restart') {
    restartLevel();
  } else if (id === 'next-level') {
    startLevel(state.levelIndex + 1, {
      score: state.score, totalTime: state.totalTime,
      totalSteps: state.totalSteps, hearts: Math.min(5, state.hearts + 1),
    });
  } else if (id === 'play-again') {
    selectedLevel = 0;
    startLevel(0);
  } else if (id === 'title') {
    state = createLevelState(selectedLevel, 20261212 + selectedLevel * 7919);
    state.screen = 'title';
    state.message = '';
    state.messageTimer = 0;
  } else if (id === 'chalk') {
    dropChalkMark(state);
  } else if (id === 'mute') {
    setMuted(!isMuted());
  }
}

function handleCanvasClick(x, y) {
  const buttonId = buttonAtPoint(x, y);
  if (buttonId) { handleButton(buttonId); return; }
  if (state.screen !== 'play') return;
  if (x < MAZE_STAGE.x || x > MAZE_STAGE.x + MAZE_STAGE.width
    || y < MAZE_STAGE.y || y > MAZE_STAGE.y + MAZE_STAGE.height) return;
  const origin = mazeOriginFor(state.maze);
  const tx = Math.floor((x - origin.x) / origin.tile);
  const ty = Math.floor((y - origin.y) / origin.tile);
  const cell = {
    x: Math.max(0, Math.min(state.maze.cols - 1, Math.floor(tx / 2))),
    y: Math.max(0, Math.min(state.maze.rows - 1, Math.floor(ty / 2))),
  };
  setWalkWaypoint(state, cell);
}

const input = createInputControls(canvas, {
  onManualMove: () => clearWalkWaypoint(state),
  onPauseToggle: () => {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
  },
  onRestart: () => { if (state.screen !== 'title') restartLevel(); },
  onMuteToggle: () => setMuted(!isMuted()),
  onChalk: () => dropChalkMark(state),
  onCompass: () => useCompassCharge(state),
  onConfirm: () => {
    if (state.screen === 'title') handleButton('start');
    else if (state.screen === 'levelComplete') handleButton('next-level');
    else if (state.screen === 'win') handleButton('play-again');
    else if (state.screen === 'pause') handleButton('resume');
    else if (state.screen === 'gameOver') handleButton('restart');
  },
  onCanvasClick: handleCanvasClick,
});

function drawFrame() {
  screenButtons.length = 0;
  const mouse = input.mousePosition();
  drawMazeStage(ctx, state);
  drawParchmentMinimap(ctx, state);
  drawChartLedger(ctx, state, mouse);
  drawTopHud(ctx, state);
  if (state.screen === 'play') drawMessageToast(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state, mouse);
  else if (state.screen === 'pause') drawPauseScreen(ctx, state, mouse);
  else if (state.screen === 'levelComplete') drawLevelCompleteScreen(ctx, state, mouse);
  else if (state.screen === 'win') drawWinScreen(ctx, state, mouse);
  else if (state.screen === 'gameOver') drawGameOverScreen(ctx, state, mouse);
  canvas.style.cursor = buttonAtPoint(mouse.x, mouse.y) ? 'pointer' : 'default';
}

let lastTimestamp = performance.now();
function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (!shotName) {
    // Sub-step so fast movement never tunnels through a wall corner.
    const subSteps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < subSteps; i += 1) {
      updateGameState(state, dt / subSteps, state.screen === 'play' ? input.movementWish() : null);
    }
  }
  drawFrame();
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
