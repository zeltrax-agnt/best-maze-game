// Paper Atlas — The Folding Maze. Game state, movement, and the main loop.
import { CHAPTERS, chapterByNumber } from "./chapters-and-rules.js";
import { DIRS, canWalk, findPath, generateMaze, scatterPickups } from "./maze-generator.js";
import { advanceTeaStain, foldTarget, spendInk } from "./fold-ink-compass.js";
import { drawContents, drawFinish, drawPlay } from "./paper-renderer.js";
import { bindInput, clickedCell, clickedChapter, playTone } from "./input-and-sound.js";
import { revealAround, stageShot } from "./shot-staging.js";

const canvas = document.getElementById("atlas-canvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

const game = {
  mode: "play", chapter: CHAPTERS[0], maze: null, player: { x: 0, y: 0 },
  drawX: 0, drawY: 0, trail: [], explored: new Set(), pots: [], magnets: [],
  teaBlocked: new Set(), teaRing: -1, steps: 0, folds: 0, redraws: 0,
  ink: 100, elapsed: 0, stamps: new Set(), foldAnim: null, splash: null,
  message: "", messageUntil: 0, queue: [], anim: null, lastInkReason: "",
};

function startChapter(n) {
  game.chapter = chapterByNumber(n);
  game.maze = generateMaze(game.chapter);
  const placed = scatterPickups(game.maze, game.chapter, [game.maze.start, game.maze.exit]);
  game.pots = placed.pots; game.magnets = placed.magnets;
  game.player = { ...game.maze.start };
  game.drawX = game.player.x; game.drawY = game.player.y;
  game.trail = [{ ...game.player }];
  game.explored = new Set();
  revealAround(game, game.player.x, game.player.y, 2);
  revealAround(game, game.maze.exit.x, game.maze.exit.y, 1);
  game.teaBlocked = new Set(); game.teaRing = -1;
  game.steps = 0; game.folds = 0; game.ink = game.chapter.ink;
  game.elapsed = 0; game.foldAnim = null; game.splash = null;
  game.queue = []; game.anim = null; game.mode = "play";
  game.message = `Chapter ${game.chapter.n}: ${game.chapter.rule}`;
  game.messageUntil = 3.2;
}

function isDeadEnd(x, y) {
  return game.maze.deadEnds.some((c) => c.x === x && c.y === y);
}

function arrive() {
  revealAround(game, game.player.x, game.player.y, 2);
  for (const pot of game.pots) {
    if (!pot.taken && pot.x === game.player.x && pot.y === game.player.y) {
      pot.taken = true;
      game.ink = Math.min(100, game.ink + 35);
      game.message = "Ink pot! +35 ink";
      game.messageUntil = game.elapsed + 1.8;
      playTone("ink");
    }
  }
  if (game.player.x === game.maze.exit.x && game.player.y === game.maze.exit.y) {
    game.stamps.add(game.chapter.n);
    game.mode = "finish";
    playTone("win");
  }
}

function stepTo(nx, ny) {
  const backtracking = game.trail.length > 1 &&
    game.trail[game.trail.length - 2].x === nx && game.trail[game.trail.length - 2].y === ny;
  game.anim = { fromX: game.player.x, fromY: game.player.y, toX: nx, toY: ny, t: 0 };
  game.player = { x: nx, y: ny };
  game.trail.push({ x: nx, y: ny });
  game.steps += 1;
  spendInk(game, backtracking ? 2.2 : 0.55, backtracking ? "backtrack" : "step");
  if (isDeadEnd(nx, ny)) {
    game.splash = { x: nx, y: ny, at: performance.now() / 1000 };
    spendInk(game, 4, "dead end");
    playTone("dead");
  } else {
    playTone("step");
  }
  arrive();
}

function tryMove(dirIndex) {
  if (game.mode !== "play" || game.anim || game.foldAnim) return;
  const dir = DIRS[dirIndex];
  if (!canWalk(game.maze, game.player.x, game.player.y, dir, game.teaBlocked)) {
    game.splash = { x: game.player.x, y: game.player.y, at: performance.now() / 1000 };
    playTone("bump");
    return;
  }
  game.queue = [];
  stepTo(game.player.x + dir.dx, game.player.y + dir.dy);
}

function foldPage() {
  if (game.mode !== "play" || game.anim || game.foldAnim) return;
  const target = foldTarget(game, game.elapsed);
  if (target.x === game.player.x) {
    game.message = "You stand on the crease — step aside to fold";
    game.messageUntil = game.elapsed + 1.8;
    return;
  }
  if (game.teaBlocked.has(target.y * game.maze.cols + target.x)) {
    game.message = "The far side is tea-stained shut!";
    game.messageUntil = game.elapsed + 1.8;
    playTone("bump");
    return;
  }
  game.foldAnim = { t: 0, target };
  game.folds += 1;
  spendInk(game, 3, "fold");
  playTone("fold");
}

function finishFold() {
  const { target } = game.foldAnim;
  game.foldAnim = null;
  game.player = { x: target.x, y: target.y };
  game.drawX = target.x; game.drawY = target.y;
  game.trail.push({ x: target.x, y: target.y });
  game.steps += 1;
  game.message = "Folded! The far half of the page is yours";
  game.messageUntil = game.elapsed + 2;
  arrive();
}

bindInput(canvas, {
  move: tryMove,
  fold: foldPage,
  restart: () => { if (game.mode !== "contents") startChapter(game.chapter.n); },
  contents: () => { game.mode = game.mode === "contents" ? "play" : "contents"; },
  confirm: () => {
    if (game.mode === "finish") startChapter(game.chapter.n < 5 ? game.chapter.n + 1 : 1);
    else if (game.mode === "contents") startChapter(game.chapter.n);
  },
  chapter: (n) => startChapter(n),
  click: (x, y) => {
    if (game.mode === "contents") {
      const n = clickedChapter(x, y);
      if (n) startChapter(n);
      return;
    }
    if (game.mode === "finish") { startChapter(game.chapter.n < 5 ? game.chapter.n + 1 : 1); return; }
    // Clicking the crease label folds; clicking a cell walks the thread there.
    if (y > 634 && y < 668 && x > 300 && x < 560) { foldPage(); return; }
    const cell = clickedCell(game, x, y);
    if (!cell) return;
    const path = findPath(game.maze, game.player, cell, game.teaBlocked);
    game.queue = path.slice(1);
  },
});

startChapter(1);
const shot = params.get("shot");
if (shot) stageShot(game, shot, startChapter);
window.__shotReady = true;

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const now = nowMs / 1000;
  if (game.mode === "play" && !shot) {
    game.elapsed += dt;
    advanceTeaStain(game);
  }
  if (game.anim) {
    game.anim.t += dt * 7;
    const t = Math.min(1, game.anim.t);
    const ease = 1 - (1 - t) * (1 - t);
    game.drawX = game.anim.fromX + (game.anim.toX - game.anim.fromX) * ease;
    game.drawY = game.anim.fromY + (game.anim.toY - game.anim.fromY) * ease;
    if (t >= 1) {
      game.anim = null;
      if (game.queue.length && game.mode === "play") {
        const next = game.queue.shift();
        stepTo(next.x, next.y);
      }
    }
  } else if (game.queue.length && game.mode === "play" && !game.foldAnim) {
    const next = game.queue.shift();
    stepTo(next.x, next.y);
  }
  if (game.foldAnim && !game.foldAnim.frozen) {
    game.foldAnim.t += dt * 1.6;
    if (game.foldAnim.t >= 1) finishFold();
  }
  if (game.mode === "contents") drawContents(ctx, game, CHAPTERS);
  else if (game.mode === "finish") drawFinish(ctx, game);
  else drawPlay(ctx, game, shot ? 2.4 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
