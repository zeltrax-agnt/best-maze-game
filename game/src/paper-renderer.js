// Drawing the living atlas page: cream paper, ink-blue hatched walls,
// a red thread where you walked, a gold compass-rose exit, and the fold.
import { formatClock } from "./chapters-and-rules.js";
import { compassReading, creaseColumn } from "./fold-ink-compass.js";

export const MAZE_RECT = { x: 34, y: 122, w: 800, h: 512 };
const INK = "#1d3a6e", RED = "#c0392b", GOLD = "#d99a16", PAPER = "#f6e8c6", DARK = "#2b2118";

function paperBase(ctx, w, h) {
  ctx.fillStyle = "#31544c"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAPER; ctx.fillRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 3; ctx.strokeRect(22, 22, w - 44, h - 44);
  ctx.fillStyle = "rgba(160,120,60,.16)";
  for (let i = 0; i < 260; i++) {
    const x = 24 + ((i * 173) % (w - 48)), y = 24 + ((i * 269) % (h - 48));
    ctx.fillRect(x, y, 2, 2);
  }
}

function text(ctx, str, x, y, size, color = DARK, align = "left", weight = "bold") {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillText(str, x, y);
}

function hudBox(ctx, x, label, value, color = INK) {
  ctx.fillStyle = "#fff7df"; ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, 30, 128, 62, 8); ctx.fill(); ctx.stroke();
  text(ctx, label, x + 64, 48, 15, "#8a6d35", "center");
  text(ctx, value, x + 64, 74, 30, color, "center");
}

function cellGeom(game) {
  const cw = MAZE_RECT.w / game.maze.cols, ch = MAZE_RECT.h / game.maze.rows;
  return { cw, ch, px: (x) => MAZE_RECT.x + (x + 0.5) * cw, py: (y) => MAZE_RECT.y + (y + 0.5) * ch };
}

function drawWalls(ctx, game, g) {
  const { maze } = game;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const explored = game.explored.has(y * maze.cols + x);
    ctx.fillStyle = explored ? "#fdf3d8" : "rgba(190,170,130,.30)";
    ctx.fillRect(MAZE_RECT.x + x * g.cw, MAZE_RECT.y + y * g.ch, g.cw, g.ch);
  }
  // Tea-stained corridors: one spreading wash with a darker tide line,
  // not a grid of dots — offset blobs merge into a single stain.
  for (const k of game.teaBlocked) {
    const x = k % maze.cols, y = Math.floor(k / maze.cols);
    const wobble = ((x * 31 + y * 57) % 13) - 6;
    ctx.fillStyle = "rgba(150,88,34,.40)";
    ctx.beginPath();
    ctx.ellipse(g.px(x) + wobble, g.py(y) - wobble / 2, g.cw * 0.66, g.ch * 0.66, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const k of game.teaBlocked) {
    const x = k % maze.cols, y = Math.floor(k / maze.cols);
    const edge = !game.teaBlocked.has(k + 1) || !game.teaBlocked.has(k + maze.cols);
    if (!edge) continue;
    ctx.strokeStyle = "rgba(96,52,16,.85)"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(g.px(x), g.py(y), g.cw * 0.55, g.ch * 0.55, 0.4, -0.6, 1.8);
    ctx.stroke();
  }
  if (game.teaBlocked.size) {
    text(ctx, "🍵 TEA — SHUT", MAZE_RECT.x + 92, MAZE_RECT.y + 30, 20, "#5e340e", "center");
  }
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const walls = maze.walls[y * maze.cols + x];
    const explored = game.explored.has(y * maze.cols + x);
    const x0 = MAZE_RECT.x + x * g.cw, y0 = MAZE_RECT.y + y * g.ch;
    const segs = [];
    if (walls & 1) segs.push([x0, y0, x0 + g.cw, y0, 0, 1]);
    if (walls & 8) segs.push([x0, y0, x0, y0 + g.ch, 1, 0]);
    if (y === maze.rows - 1 && (walls & 4)) segs.push([x0, y0 + g.ch, x0 + g.cw, y0 + g.ch, 0, -1]);
    if (x === maze.cols - 1 && (walls & 2)) segs.push([x0 + g.cw, y0, x0 + g.cw, y0 + g.ch, -1, 0]);
    for (const [ax, ay, bx, by, hx, hy] of segs) {
      ctx.strokeStyle = explored ? INK : "rgba(90,110,150,.55)";
      ctx.lineWidth = explored ? 6 : 3;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      if (explored) { // contour hatching along the inked wall
        ctx.strokeStyle = "rgba(29,58,110,.65)"; ctx.lineWidth = 2;
        for (let t = 0.18; t < 1; t += 0.24) {
          const hx0 = ax + (bx - ax) * t, hy0 = ay + (by - ay) * t;
          ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(hx0 + hx * 8, hy0 + hy * 8); ctx.stroke();
        }
      }
    }
  }
}

function drawExitRose(ctx, x, y, r, now) {
  const pulse = 1 + Math.sin(now * 3) * 0.08;
  ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(217,154,22,.25)";
  ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, len = i % 2 ? r * 0.55 : r;
    ctx.fillStyle = i % 2 ? "#8a5a00" : GOLD;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.32) * r * 0.28, Math.sin(a + 0.32) * r * 0.28);
    ctx.lineTo(Math.cos(a - 0.32) * r * 0.28, Math.sin(a - 0.32) * r * 0.28);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawCreaseAndFlap(ctx, game, g, now) {
  const crease = creaseColumn(game, now);
  const cx = MAZE_RECT.x + (crease + 0.5) * g.cw;
  if (game.foldAnim) {
    const t = Math.min(1, game.foldAnim.t);
    const lift = Math.sin(t * Math.PI);
    // The folded flap: the right half of the page lifted over the crease.
    const grad = ctx.createLinearGradient(cx, 0, MAZE_RECT.x + MAZE_RECT.w, 0);
    grad.addColorStop(0, "rgba(255,250,230,.62)");
    grad.addColorStop(1, "rgba(214,186,130,.62)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, MAZE_RECT.y);
    ctx.lineTo(cx + (MAZE_RECT.x + MAZE_RECT.w - cx) * (1 - lift * 0.72), MAZE_RECT.y - lift * 26);
    ctx.lineTo(cx + (MAZE_RECT.x + MAZE_RECT.w - cx) * (1 - lift * 0.72), MAZE_RECT.y + MAZE_RECT.h + lift * 10);
    ctx.lineTo(cx, MAZE_RECT.y + MAZE_RECT.h);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#a8834a"; ctx.lineWidth = 3; ctx.stroke();
    // Mirrored ghost of the maze walls printed on the lifting flap.
    ctx.strokeStyle = "rgba(29,58,110,.55)"; ctx.lineWidth = 3;
    for (let y = 0; y < game.maze.rows; y++) for (let x = Math.ceil(crease); x < game.maze.cols; x++) {
      const walls = game.maze.walls[y * game.maze.cols + x];
      const mx = cx - (MAZE_RECT.x + x * g.cw - cx) * lift;
      const my = MAZE_RECT.y + y * g.ch;
      if (mx < MAZE_RECT.x) continue;
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(mx, my); ctx.lineTo(mx - g.cw * lift, my); }
      if (walls & 8) { ctx.moveTo(mx, my); ctx.lineTo(mx, my + g.ch); }
      ctx.stroke();
    }
    text(ctx, "FOLD!", cx + 66, MAZE_RECT.y + 44, 34, RED, "center");
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.moveTo(cx, MAZE_RECT.y - 6); ctx.lineTo(cx, MAZE_RECT.y + MAZE_RECT.h + 6); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(cx - 44, MAZE_RECT.y + MAZE_RECT.h - 30, 88, 26, 6); ctx.fill();
  text(ctx, "✂ CREASE", cx, MAZE_RECT.y + MAZE_RECT.h - 17, 16, "#fff7df", "center");
}

function drawSidebar(ctx, game, now) {
  const x = 858, w = 388;
  text(ctx, "ATLAS PAGE — INKS IN AS YOU GO", x + w / 2, 122, 17, "#8a6d35", "center");
  // Minimap: the page filling with ink.
  const mw = w, mh = 210, cw = mw / game.maze.cols, ch = mh / game.maze.rows;
  ctx.fillStyle = "#e9d9ae"; ctx.fillRect(x, 140, mw, mh);
  ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 2; ctx.strokeRect(x, 140, mw, mh);
  for (let yy = 0; yy < game.maze.rows; yy++) for (let xx = 0; xx < game.maze.cols; xx++) {
    if (!game.explored.has(yy * game.maze.cols + xx)) continue;
    ctx.fillStyle = "#3560ad"; ctx.fillRect(x + xx * cw + 1, 140 + yy * ch + 1, cw - 2, ch - 2);
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath();
  game.trail.forEach((c, i) => {
    const px = x + (c.x + 0.5) * cw, py = 140 + (c.y + 0.5) * ch;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(x + (game.maze.exit.x + 0.5) * cw, 140 + (game.maze.exit.y + 0.5) * ch, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(x + (game.player.x + 0.5) * cw, 140 + (game.player.y + 0.5) * ch, 7, 0, Math.PI * 2); ctx.fill();
  const pct = Math.round((game.explored.size / (game.maze.cols * game.maze.rows)) * 100);
  text(ctx, `MAP ${pct}% INKED`, x + w / 2, 368, 20, INK, "center");

  // Compass with a needle that lies near magnetic dead ends.
  const reading = compassReading(game, now);
  const ccx = x + 74, ccy = 448;
  ctx.fillStyle = "#fff7df"; ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ccx, ccy, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, "N", ccx, ccy - 40, 16, RED, "center");
  ctx.save(); ctx.translate(ccx, ccy); ctx.rotate(reading.angle);
  ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(42, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, reading.lying ? "COMPASS SPINS!" : "COMPASS → EXIT", ccx, ccy + 68, 16, reading.lying ? RED : INK, "center");

  // Ink meter shaped as a pot.
  const ix = x + 168;
  text(ctx, "INK POT", ix + 96, 398, 17, "#8a6d35", "center");
  ctx.fillStyle = "#2b2118"; ctx.beginPath(); ctx.roundRect(ix, 414, 192, 52, 10); ctx.fill();
  ctx.fillStyle = game.ink < 25 ? RED : "#3f6fd8";
  ctx.beginPath(); ctx.roundRect(ix + 5, 419, 182 * Math.max(0, game.ink) / 100, 42, 7); ctx.fill();
  text(ctx, `${Math.ceil(game.ink)} INK`, ix + 96, 440, 24, "#ffffff", "center");
  text(ctx, "wrong turns drink ink", ix + 96, 484, 16, "#8a6d35", "center");

  ctx.fillStyle = "#fff7df"; ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, 532, w, 104, 10); ctx.fill(); ctx.stroke();
  text(ctx, `CHAPTER ${game.chapter.n} · ${game.chapter.name.toUpperCase()}`, x + w / 2, 556, 19, INK, "center");
  wrapText(ctx, game.chapter.rule, x + w / 2, 580, w - 28, 18, DARK);
  text(ctx, "Arrows/WASD or click · F fold · R restart · C contents", x + w / 2, 622, 15, "#8a6d35", "center");
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.font = `bold ${size}px Georgia, serif`;
  const words = str.split(" "); const lines = []; let line = "";
  for (const word of words) {
    if (ctx.measureText(line + " " + word).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  lines.push(line);
  lines.forEach((l, i) => text(ctx, l, cx, y + i * (size + 4), size, color, "center"));
}

export function drawPlay(ctx, game, now) {
  paperBase(ctx, 1280, 720);
  text(ctx, "PAPER ATLAS", 36, 52, 40, INK);
  text(ctx, "the folding maze", 38, 84, 19, RED, "left", "italic");
  hudBox(ctx, 330, "⏱ TIME", formatClock(game.elapsed));
  hudBox(ctx, 470, "👣 STEPS", String(game.steps));
  hudBox(ctx, 610, "🖋 INK", String(Math.ceil(game.ink)), game.ink < 25 ? RED : INK);
  hudBox(ctx, 750, "✂ FOLDS", String(game.folds), RED);
  hudBox(ctx, 890, "CHAPTER", `${game.chapter.n} / 5`);
  hudBox(ctx, 1030, "REDRAWS", String(game.redraws));

  const g = cellGeom(game);
  drawWalls(ctx, game, g);
  ctx.strokeStyle = "#8a6d35"; ctx.lineWidth = 3;
  ctx.strokeRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.w, MAZE_RECT.h);

  // Ink pots and magnetic dead ends.
  for (const pot of game.pots) {
    if (pot.taken) continue;
    const px = g.px(pot.x), py = g.py(pot.y);
    ctx.fillStyle = "#2b2118"; ctx.beginPath(); ctx.roundRect(px - 11, py - 9, 22, 20, 5); ctx.fill();
    ctx.fillStyle = "#5b8cff"; ctx.beginPath(); ctx.ellipse(px, py - 9, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, "+INK", px, py + 20, 12, INK, "center");
  }
  for (const magnet of game.magnets) {
    const px = g.px(magnet.x), py = g.py(magnet.y);
    ctx.strokeStyle = "#7a3fa0"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(px, py, 12, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
    ctx.fillStyle = "#7a3fa0";
    ctx.fillRect(px - 15, py - 2, 7, 12); ctx.fillRect(px + 8, py - 2, 7, 12);
  }

  // Red thread: everywhere the pin has been.
  if (game.trail.length > 1) {
    ctx.strokeStyle = RED; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.beginPath();
    game.trail.forEach((c, i) => {
      const px = g.px(c.x), py = g.py(c.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.lineTo(g.px(game.drawX), g.py(game.drawY));
    ctx.stroke();
  }

  drawCreaseAndFlap(ctx, game, g, now);

  // Exit and start.
  drawExitRose(ctx, g.px(game.maze.exit.x), g.py(game.maze.exit.y), Math.min(g.cw, g.ch) * 0.46, now);
  text(ctx, "★ EXIT", g.px(game.maze.exit.x) - 20, g.py(game.maze.exit.y) + g.ch * 0.62, 17, "#8a5a00", "center");
  text(ctx, "START", g.px(game.maze.start.x) + 8, g.py(game.maze.start.y) - g.ch * 0.55, 14, INK, "center");

  // Dead-end ink splash feedback.
  if (game.splash && now - game.splash.at < 0.7) {
    const a = 1 - (now - game.splash.at) / 0.7;
    ctx.fillStyle = `rgba(29,58,110,${0.75 * a})`;
    for (let i = 0; i < 9; i++) {
      const ang = i * 2.4, dist = 10 + i * 4;
      ctx.beginPath();
      ctx.arc(g.px(game.splash.x) + Math.cos(ang) * dist, g.py(game.splash.y) + Math.sin(ang) * dist, 5 - i * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, "DEAD END −INK", g.px(game.splash.x), g.py(game.splash.y) - 34, 17, RED, "center");
  }

  // The cartographer's pin.
  const px = g.px(game.drawX), py = g.py(game.drawY);
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(px + 3, py + 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(px, py + 14); ctx.lineTo(px, py - 12); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(px, py - 18, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd9d2"; ctx.beginPath(); ctx.arc(px - 4, py - 22, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7c1d12"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py - 18, 13, 0, Math.PI * 2); ctx.stroke();

  drawSidebar(ctx, game, now);

  if (game.message && game.elapsed < game.messageUntil) {
    ctx.fillStyle = "rgba(43,33,24,.92)";
    ctx.beginPath(); ctx.roundRect(190, 648, 620, 44, 10); ctx.fill();
    text(ctx, game.message, 500, 670, 22, "#fff3cf", "center");
  } else {
    text(ctx, "Reach the gold compass rose. Fold across the crease to steal a shortcut.", 434, 678, 19, "#8a6d35", "center", "italic");
  }
}

export function drawContents(ctx, game, chapters) {
  paperBase(ctx, 1280, 720);
  ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(640, 30); ctx.lineTo(640, 690); ctx.stroke();
  text(ctx, "PAPER ATLAS", 320, 84, 46, INK, "center");
  text(ctx, "the folding maze · contents", 320, 126, 22, RED, "center", "italic");
  drawExitRose(ctx, 320, 250, 74, 1.2);
  text(ctx, "Five chapters. One page that folds.", 320, 368, 24, DARK, "center");
  const how = [
    "✂  F — fold across the crease, mirror yourself",
    "🖋  wrong turns drink ink; ink pots refill",
    "🧭  the compass points home — until it lies",
    "🍵  spilled tea stains corridors shut",
    "★  reach the gold compass rose, timed + counted",
  ];
  how.forEach((line, i) => text(ctx, line, 96, 424 + i * 42, 21, DARK));
  text(ctx, "Click a chapter, or press 1–5", 320, 656, 19, "#8a6d35", "center", "italic");

  chapters.forEach((ch, i) => {
    const y = 74 + i * 118;
    ctx.fillStyle = i + 1 === game.chapter.n ? "#fff0c8" : "#fff7df";
    ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(684, y, 548, 102, 12); ctx.fill(); ctx.stroke();
    text(ctx, `${ch.n}`, 724, y + 51, 44, RED, "center");
    text(ctx, ch.name, 766, y + 32, 27, INK);
    wrapText(ctx, ch.rule, 968, y + 66, 430, 18, DARK);
    if (game.stamps.has(ch.n)) {
      ctx.save(); ctx.translate(1176, y + 51); ctx.rotate(-0.22);
      ctx.strokeStyle = RED; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke();
      text(ctx, "DONE", 0, -8, 17, RED, "center");
      text(ctx, "★", 0, 16, 20, RED, "center");
      ctx.restore();
    } else {
      text(ctx, `${ch.cols}×${ch.rows}`, 1176, y + 51, 20, "#8a6d35", "center");
    }
  });
}

export function drawFinish(ctx, game) {
  paperBase(ctx, 1280, 720);
  text(ctx, "CHAPTER STAMPED!", 640, 104, 56, INK, "center");
  text(ctx, `${game.chapter.name} — the page is complete`, 640, 152, 25, RED, "center", "italic");
  // Gold seal with ribbons.
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(596, 330); ctx.lineTo(556, 452); ctx.lineTo(612, 420); ctx.lineTo(640, 462); ctx.lineTo(640, 330); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(684, 330); ctx.lineTo(724, 452); ctx.lineTo(668, 420); ctx.lineTo(640, 462); ctx.lineTo(640, 330); ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(640, 292, 104, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = "#f6c453"; ctx.beginPath(); ctx.arc(640, 292, 82, 0, Math.PI * 2); ctx.fill();
  drawExitRose(ctx, 640, 272, 46, 0.6);
  text(ctx, "EXIT FOUND", 640, 338, 24, "#8a5a00", "center");
  const stats = [
    ["⏱ TIME", formatClock(game.elapsed)],
    ["👣 STEPS", String(game.steps)],
    ["🖋 INK LEFT", String(Math.ceil(game.ink))],
    ["✂ FOLDS", String(game.folds)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 216 + i * 224;
    ctx.fillStyle = "#fff7df"; ctx.strokeStyle = "#b99b5f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, 496, 200, 92, 12); ctx.fill(); ctx.stroke();
    text(ctx, label, x + 100, 524, 18, "#8a6d35", "center");
    text(ctx, value, x + 100, 560, 38, INK, "center");
  });
  const next = game.chapter.n < 5 ? `Press ENTER for Chapter ${game.chapter.n + 1}` : "Atlas complete! Press ENTER to replay Chapter 1";
  text(ctx, next, 640, 644, 27, RED, "center");
  text(ctx, "C — back to contents", 640, 682, 19, "#8a6d35", "center", "italic");
}
