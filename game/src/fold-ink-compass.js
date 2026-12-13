// The signature systems: folding the page, ink as a cost, a lying compass,
// and the tea stain that closes corridors in the last chapter.
export function creaseColumn(game, nowSeconds) {
  const mid = (game.maze.cols - 1) / 2;
  if (game.chapter.n !== 4) return mid;
  return mid + Math.sin(nowSeconds / 6) * (game.maze.cols / 5);
}

export function foldTarget(game, nowSeconds) {
  const crease = creaseColumn(game, nowSeconds);
  const mirroredX = Math.round(2 * crease - game.player.x);
  return {
    x: Math.max(0, Math.min(game.maze.cols - 1, mirroredX)),
    y: game.player.y,
    crease,
  };
}

export function spendInk(game, amount, reason) {
  game.ink = Math.max(0, game.ink - amount);
  game.lastInkReason = reason;
  if (game.ink <= 0 && game.mode === "play") {
    // Out of ink: the cartographer redraws the page and starts the chapter again.
    game.redraws += 1;
    game.player = { ...game.maze.start };
    game.drawX = game.player.x; game.drawY = game.player.y;
    game.trail = [{ ...game.player }];
    game.ink = 62;
    game.message = "Out of ink — the page is redrawn!";
    game.messageUntil = game.elapsed + 2.4;
  }
}

export function compassReading(game, nowSeconds) {
  const dx = game.maze.exit.x - game.player.x;
  const dy = game.maze.exit.y - game.player.y;
  let angle = Math.atan2(dy, dx);
  let lying = false;
  for (const magnet of game.magnets) {
    const dist = Math.abs(magnet.x - game.player.x) + Math.abs(magnet.y - game.player.y);
    if (dist <= 2) { lying = true; angle += Math.sin(nowSeconds * 9) * 2.4 + dist; }
  }
  if (game.chapter.n === 3 && !lying) angle += 0.55; // a gentle, learnable bias
  return { angle, lying };
}

export function advanceTeaStain(game) {
  // Chapter 5: every few seconds the tea spreads one ring from the top-left.
  if (game.chapter.n !== 5 || game.mode !== "play") return;
  const ring = Math.floor(game.elapsed / 14);
  if (ring <= game.teaRing) return;
  game.teaRing = ring;
  for (let y = 0; y < game.maze.rows; y++) for (let x = 0; x < game.maze.cols; x++) {
    if (x + y > ring) continue;
    const isPlayer = x === game.player.x && y === game.player.y;
    const isExit = x === game.maze.exit.x && y === game.maze.exit.y;
    const isStart = x === game.maze.start.x && y === game.maze.start.y;
    if (!isPlayer && !isExit && !isStart) game.teaBlocked.add(y * game.maze.cols + x);
  }
  if (ring > 0) {
    game.message = "The tea stain spreads — corridors close!";
    game.messageUntil = game.elapsed + 2.2;
  }
}
