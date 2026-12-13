// Deterministic staged states for screenshots (?shot=cover|contents|deep|finish).
// Every shot is the real game, walked partway along a real solution path.
import { findPath } from "./maze-generator.js";

function walkSolution(game, fraction, exploreRadius) {
  const path = findPath(game.maze, game.maze.start, game.maze.exit, game.teaBlocked);
  const upto = Math.max(2, Math.floor(path.length * fraction));
  game.trail = path.slice(0, upto);
  game.player = { ...path[upto - 1] };
  game.drawX = game.player.x; game.drawY = game.player.y;
  game.steps = upto + 23;
  for (const cell of game.trail) revealAround(game, cell.x, cell.y, exploreRadius);
  revealAround(game, game.maze.exit.x, game.maze.exit.y, 1);
  return path;
}

export function revealAround(game, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x >= 0 && y >= 0 && x < game.maze.cols && y < game.maze.rows) {
        game.explored.add(y * game.maze.cols + x);
      }
    }
  }
}

export function stageShot(game, shot, startChapter) {
  if (shot === "cover") {
    startChapter(2);
    walkSolution(game, 0.52, 2);
    game.elapsed = 84; game.ink = 57; game.folds = 2;
    game.foldAnim = { t: 0.3, frozen: true };
    game.message = "Folding the page — mirror across the crease!";
    game.messageUntil = 9999;
  } else if (shot === "contents") {
    startChapter(3);
    game.mode = "contents";
    game.stamps = new Set([1, 2]);
  } else if (shot === "deep") {
    startChapter(5);
    // Walk the real solution first, then let tea claim the top-left behind
    // the thread — the stain closes corridors the player already escaped.
    walkSolution(game, 0.62, 2);
    game.elapsed = 168; game.teaRing = 9;
    const spared = new Set(game.trail.map((c) => c.y * game.maze.cols + c.x));
    spared.add(game.maze.exit.y * game.maze.cols + game.maze.exit.x);
    spared.add(game.player.y * game.maze.cols + game.player.x);
    for (let y = 0; y < game.maze.rows; y++) for (let x = 0; x < game.maze.cols; x++) {
      const k = y * game.maze.cols + x;
      if (x + y <= 9 && !spared.has(k)) game.teaBlocked.add(k);
    }
    game.ink = 34; game.folds = 3; game.steps = 141;
    // A magnetic dead end near the thread makes the compass visibly lie:
    // move the nearest magnet beside the pin for this staged moment.
    if (game.magnets.length) {
      game.magnets[0] = { x: Math.min(game.maze.cols - 1, game.player.x + 1), y: game.player.y, taken: false };
      revealAround(game, game.player.x, game.player.y, 2);
    }
    game.message = "Tea closes corridors — and the compass spins!";
    game.messageUntil = 9999;
  } else if (shot === "finish") {
    startChapter(2);
    walkSolution(game, 1, 2);
    game.elapsed = 97; game.steps = 88; game.ink = 46; game.folds = 2;
    game.stamps = new Set([1, 2]);
    game.mode = "finish";
  }
  return game;
}
