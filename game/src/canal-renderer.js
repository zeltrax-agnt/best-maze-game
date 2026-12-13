// All drawing: sunlit water channels, sandstone walls, the boat, brass keys,
// sluice wheels and gates, the glowing exit lock, HUD and overlays.
import { cellKey } from "./maze-generator.js";
import { cellHash } from "./seeded-random.js";
import { formatClock } from "./tide-state.js";
import { drawFillingChart, roundRectPath } from "./chart-minimap.js";

export const BOARD = { x: 24, y: 92, w: 868, h: 604 };
export const PANEL = { x: 908, y: 92, w: 348, h: 604 };

export function boardGeometry(maze) {
  const cell = Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows);
  return {
    cell,
    originX: BOARD.x + (BOARD.w - cell * maze.cols) / 2,
    originY: BOARD.y + (BOARD.h - cell * maze.rows) / 2,
  };
}

export function cellCenter(geometry, x, y) {
  return {
    px: geometry.originX + (x + 0.5) * geometry.cell,
    py: geometry.originY + (y + 0.5) * geometry.cell,
  };
}

export function drawWholeScene(ctx, state, timeSeconds) {
  drawSunlitBackdrop(ctx, timeSeconds);
  drawTopHud(ctx, state);
  drawCanalMaze(ctx, state, timeSeconds);
  drawSidePanel(ctx, state, timeSeconds);
  if (state.banner && timeSeconds < state.bannerUntil) drawBanner(ctx, state.banner);
  if (state.showStart) drawStartOverlay(ctx, state);
  if (state.finished) drawWinOverlay(ctx, state, timeSeconds);
  if (state.failed) drawFailOverlay(ctx, state);
}

export function drawSunlitBackdrop(ctx, timeSeconds) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#ffe9a8");
  sky.addColorStop(0.55, "#f9d07c");
  sky.addColorStop(1, "#f2b95e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 7; i++) {
    const sway = Math.sin(timeSeconds * 0.4 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(90 + i * 170 + sway, 0);
    ctx.lineTo(170 + i * 170 + sway, 0);
    ctx.lineTo(60 + i * 170, 720);
    ctx.lineTo(-40 + i * 170, 720);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(1218, 46, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3b0";
  ctx.fill();
  ctx.strokeStyle = "#ffb400";
  ctx.lineWidth = 5;
  ctx.stroke();
}

export function drawPill(ctx, x, y, w, label, value, accent) {
  ctx.fillStyle = "rgba(255,250,235,0.94)";
  roundRectPath(ctx, x, y, w, 52, 14);
  ctx.fill();
  ctx.strokeStyle = accent || "#b9823c";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#8a5a24";
  ctx.font = "bold 12px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + 17);
  ctx.fillStyle = "#4a2f10";
  ctx.font = "bold 23px Georgia, serif";
  ctx.fillText(value, x + w / 2, y + 43);
}

export function drawTopHud(ctx, state) {
  ctx.textAlign = "left";
  ctx.fillStyle = "#6b3d10";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText("SUNLOCK CANALS", 24, 46);
  ctx.font = "italic 17px Georgia, serif";
  ctx.fillStyle = "#8a5a24";
  ctx.fillText("a tidal sluice maze — keys, wheels, one gold exit lock", 26, 72);

  drawPill(ctx, 492, 14, 104, "CANAL", (state.levelIndex + 1) + " / 5", "#0e8fa8");
  drawPill(ctx, 606, 14, 112, "TIME", formatClock(state.elapsed), "#0e8fa8");
  drawPill(ctx, 728, 14, 104, "STEPS", String(state.steps), "#0e8fa8");
  drawPill(ctx, 842, 14, 128, "BRASS KEYS", state.keysHeld + " / " + state.maze.keys.length, "#ffb400");
  drawPill(ctx, 980, 14, 128, "SCORE", String(state.score), "#e74c3c");

  // Tide bar: the run's real clock, draining from teal to alarm red.
  const tideFraction = Math.max(0, state.tideLeft / state.level.tideSeconds);
  ctx.fillStyle = "rgba(255,250,235,0.94)";
  roundRectPath(ctx, 1118, 14, 138, 52, 14);
  ctx.fill();
  ctx.strokeStyle = tideFraction < 0.25 ? "#e74c3c" : "#0e8fa8";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#8a5a24";
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("TIDE LEFT " + formatClock(state.tideLeft), 1187, 33);
  ctx.fillStyle = "#d9e8e4";
  roundRectPath(ctx, 1130, 41, 114, 13, 7);
  ctx.fill();
  ctx.fillStyle = tideFraction < 0.25 ? "#e74c3c" : "#17b6c9";
  if (tideFraction > 0.01) {
    roundRectPath(ctx, 1130, 41, Math.max(12, 114 * tideFraction), 13, 7);
    ctx.fill();
  }
}

export function drawCanalMaze(ctx, state, timeSeconds) {
  const { maze } = state;
  const geometry = boardGeometry(maze);
  const { cell, originX, originY } = geometry;

  ctx.save();
  ctx.shadowColor = "rgba(107,61,16,0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#c98d45";
  roundRectPath(ctx, originX - 14, originY - 14, cell * maze.cols + 28, cell * maze.rows + 28, 20);
  ctx.fill();
  ctx.restore();

  // Water first: bright teal channels, lighter where the boat has sailed.
  for (const cellData of maze.cells) {
    const px = originX + cellData.x * cell;
    const py = originY + cellData.y * cell;
    const visited = state.visited.has(cellKey(cellData.x, cellData.y));
    const checker = (cellData.x + cellData.y) % 2 === 0;
    ctx.fillStyle = visited ? "#3fd2dd" : (checker ? "#17b6c9" : "#12a7bd");
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    // Flow streaks so corridors read as moving water, not flat tiles.
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    const wobble = cellHash(cellData.x, cellData.y, 3) * cell * 0.4;
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.18, py + cell * 0.34 + wobble * 0.3);
    ctx.quadraticCurveTo(px + cell * 0.5, py + cell * 0.24 + wobble * 0.3, px + cell * 0.82, py + cell * 0.34 + wobble * 0.3);
    ctx.stroke();
    if (cellHash(cellData.x, cellData.y, 9) > 0.86) drawLilyPad(ctx, px + cell * 0.72, py + cell * 0.74, cell * 0.16);
  }

  drawFoamTrail(ctx, state, geometry);
  drawSandstoneWalls(ctx, state, geometry);
  drawStartDock(ctx, state, geometry);
  for (const keyItem of maze.keys) {
    if (!keyItem.taken) drawBrassKey(ctx, state, geometry, keyItem, timeSeconds);
  }
  for (const sluice of maze.sluices) drawSluiceWheel(ctx, state, geometry, sluice, timeSeconds);
  for (const sluice of maze.sluices) drawSluiceGate(ctx, state, geometry, sluice, timeSeconds);
  drawChalkMarks(ctx, state, geometry);
  // Exit lock last among the fixtures: its label must never hide under a wall.
  drawExitLockGate(ctx, state, geometry, timeSeconds);
  drawBoat(ctx, state, geometry, timeSeconds);
  drawConfetti(ctx, state);
}

export function drawLilyPad(ctx, cx, cy, radius) {
  ctx.save();
  ctx.fillStyle = "#2fae5f";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, radius, 0.5, Math.PI * 2 - 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff9ecb";
  ctx.beginPath();
  ctx.arc(cx + radius * 0.3, cy - radius * 0.3, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFoamTrail(ctx, state, geometry) {
  ctx.save();
  state.trail.forEach((point, index) => {
    const { px, py } = cellCenter(geometry, point.x, point.y);
    const fade = (index + 1) / Math.max(1, state.trail.length);
    ctx.globalAlpha = 0.14 + fade * 0.5;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px, py, geometry.cell * (0.07 + fade * 0.09), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

export function drawStartDock(ctx, state, geometry) {
  const { px, py } = cellCenter(geometry, state.maze.start.x, state.maze.start.y);
  const cell = geometry.cell;
  ctx.save();
  ctx.fillStyle = "#8a5a24";
  roundRectPath(ctx, px - cell * 0.42, py + cell * 0.08, cell * 0.84, cell * 0.24, 5);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + Math.max(11, cell * 0.24) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("START", px, py + cell * 0.26);
  ctx.restore();
}

export function drawBrassKey(ctx, state, geometry, keyItem, timeSeconds) {
  const { px, py } = cellCenter(geometry, keyItem.x, keyItem.y);
  const cell = geometry.cell;
  const bob = Math.sin(timeSeconds * 3 + keyItem.x) * cell * 0.05;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.shadowColor = "rgba(255,180,0,0.9)";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#ffb400";
  ctx.lineWidth = Math.max(4, cell * 0.11);
  ctx.beginPath();
  ctx.arc(-cell * 0.14, 0, cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cell * 0.34, 0);
  ctx.moveTo(cell * 0.24, 0);
  ctx.lineTo(cell * 0.24, cell * 0.16);
  ctx.moveTo(cell * 0.34, 0);
  ctx.lineTo(cell * 0.34, cell * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function drawSluiceWheel(ctx, state, geometry, sluice, timeSeconds) {
  const { px, py } = cellCenter(geometry, sluice.wheel.x, sluice.wheel.y);
  const cell = geometry.cell;
  const open = state.sluiceOpen[sluice.id];
  const near = Math.abs(sluice.wheel.x - state.player.x) + Math.abs(sluice.wheel.y - state.player.y) <= 1;
  ctx.save();
  ctx.translate(px, py);
  if (near && !state.finished) {
    ctx.strokeStyle = "rgba(255,255,255," + (0.55 + Math.sin(timeSeconds * 6) * 0.35) + ")";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.46, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#7a4a1e";
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(open ? timeSeconds * 0.9 : 0.4);
  ctx.strokeStyle = open ? "#2ecc71" : "#e74c3c";
  ctx.lineWidth = Math.max(4, cell * 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * cell * 0.38, Math.sin(angle) * cell * 0.38);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + Math.max(12, cell * 0.3) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(sluice.label, px, py + cell * 0.11);
  ctx.restore();
}

export function drawSluiceGate(ctx, state, geometry, sluice, timeSeconds) {
  const a = cellCenter(geometry, sluice.gate.ax, sluice.gate.ay);
  const b = cellCenter(geometry, sluice.gate.bx, sluice.gate.by);
  const mx = (a.px + b.px) / 2;
  const my = (a.py + b.py) / 2;
  const vertical = sluice.gate.ax !== sluice.gate.bx;
  const cell = geometry.cell;
  const open = state.sluiceOpen[sluice.id];
  ctx.save();
  ctx.translate(mx, my);
  if (!vertical) ctx.rotate(Math.PI / 2);
  if (open) {
    // Planks slid aside, green chevrons show the new channel is live.
    ctx.fillStyle = "#8a5a24";
    roundRectPath(ctx, -cell * 0.1, -cell * 0.52, cell * 0.2, cell * 0.3, 4);
    ctx.fill();
    roundRectPath(ctx, -cell * 0.1, cell * 0.22, cell * 0.2, cell * 0.3, 4);
    ctx.fill();
    ctx.fillStyle = "#2ecc71";
    const pulse = Math.sin(timeSeconds * 5) * cell * 0.04;
    for (const offset of [-0.14, 0.1]) {
      ctx.beginPath();
      ctx.moveTo(-cell * 0.16 + pulse, cell * offset);
      ctx.lineTo(cell * 0.05 + pulse, cell * (offset + 0.12));
      ctx.lineTo(-cell * 0.16 + pulse, cell * (offset + 0.24));
      ctx.lineTo(-cell * 0.05 + pulse, cell * (offset + 0.12));
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#6e4517";
    roundRectPath(ctx, -cell * 0.13, -cell * 0.52, cell * 0.26, cell * 1.04, 5);
    ctx.fill();
    ctx.strokeStyle = "#ffb400";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-cell * 0.13, -cell * 0.5);
    ctx.lineTo(cell * 0.13, cell * 0.5);
    ctx.moveTo(cell * 0.13, -cell * 0.5);
    ctx.lineTo(-cell * 0.13, cell * 0.5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = open ? "#1e8449" : "#6e4517";
  ctx.beginPath();
  ctx.arc(mx, my - cell * 0.42, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + Math.max(11, cell * 0.24) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(sluice.label, mx, my - cell * 0.42 + cell * 0.09);
  ctx.restore();
}

export function drawExitLockGate(ctx, state, geometry, timeSeconds) {
  const { px, py } = cellCenter(geometry, state.maze.exit.x, state.maze.exit.y);
  const cell = geometry.cell;
  const ready = state.keysHeld >= state.maze.keys.length;
  ctx.save();
  ctx.translate(px, py);
  const glow = ctx.createRadialGradient(0, 0, cell * 0.1, 0, 0, cell * 0.85);
  glow.addColorStop(0, ready ? "rgba(46,204,113,0.85)" : "rgba(255,180,0,0.85)");
  glow.addColorStop(1, "rgba(255,180,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.85, 0, Math.PI * 2);
  ctx.fill();
  // Twin gold towers and an arch: unmistakable at thumbnail size.
  ctx.fillStyle = "#ffb400";
  roundRectPath(ctx, -cell * 0.46, -cell * 0.42, cell * 0.24, cell * 0.84, 6);
  ctx.fill();
  roundRectPath(ctx, cell * 0.22, -cell * 0.42, cell * 0.24, cell * 0.84, 6);
  ctx.fill();
  ctx.fillStyle = "#ff8c00";
  roundRectPath(ctx, -cell * 0.5, -cell * 0.52, cell, cell * 0.24, 8);
  ctx.fill();
  if (!ready) {
    ctx.fillStyle = "#4a2f10";
    roundRectPath(ctx, -cell * 0.17, -cell * 0.05, cell * 0.34, cell * 0.34, 6);
    ctx.fill();
    ctx.strokeStyle = "#4a2f10";
    ctx.lineWidth = Math.max(3, cell * 0.08);
    ctx.beginPath();
    ctx.arc(0, -cell * 0.05, cell * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#ffcf3f";
    ctx.beginPath();
    ctx.arc(0, cell * 0.12, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(14, cell * 0.34) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("OPEN", 0, cell * 0.16 + Math.sin(timeSeconds * 4) * 2);
  }
  ctx.restore();
  // Label pill, clamped inside the board.
  const labelW = Math.max(110, cell * 2.3);
  const labelX = Math.min(Math.max(px - labelW / 2, BOARD.x + 4), BOARD.x + BOARD.w - labelW - 4);
  // The exit sits on the top row, so its label hangs below the gate where
  // nothing can cover it — the way out must stay findable at a glance.
  const labelY = py - cell * 1.05 < BOARD.y + 30 ? py + cell * 0.58 : py - cell * 1.05;
  ctx.save();
  ctx.fillStyle = ready ? "#1e8449" : "#b35400";
  roundRectPath(ctx, labelX, labelY, labelW, 26, 13);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("★ EXIT LOCK", labelX + labelW / 2, labelY + 18);
  ctx.restore();
}

export function drawChalkMarks(ctx, state, geometry) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = Math.max(3, geometry.cell * 0.09);
  ctx.lineCap = "round";
  for (const mark of state.chalkMarks) {
    const [x, y] = mark.split(",").map(Number);
    const { px, py } = cellCenter(geometry, x, y);
    const r = geometry.cell * 0.22;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r);
    ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r);
    ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSandstoneWalls(ctx, state, geometry) {
  const { cell, originX, originY } = geometry;
  const thick = Math.max(7, cell * 0.24);
  ctx.save();
  ctx.lineCap = "round";
  for (const cellData of state.maze.cells) {
    const px = originX + cellData.x * cell;
    const py = originY + cellData.y * cell;
    const segments = [];
    if (cellData.walls[0]) segments.push([px, py, px + cell, py]);
    if (cellData.walls[3]) segments.push([px, py, px, py + cell]);
    if (cellData.y === state.maze.rows - 1 && cellData.walls[2]) segments.push([px, py + cell, px + cell, py + cell]);
    if (cellData.x === state.maze.cols - 1 && cellData.walls[1]) segments.push([px + cell, py, px + cell, py + cell]);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = "#a96f2f";
      ctx.lineWidth = thick + 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + 3);
      ctx.lineTo(x2, y2 + 3);
      ctx.stroke();
      ctx.strokeStyle = "#e0a458";
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = "#f6cd8a";
      ctx.lineWidth = Math.max(2, thick * 0.34);
      ctx.beginPath();
      ctx.moveTo(x1, y1 - thick * 0.22);
      ctx.lineTo(x2, y2 - thick * 0.22);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawBoat(ctx, state, geometry, timeSeconds) {
  const { px, py } = cellCenter(geometry, state.drawX, state.drawY);
  const cell = geometry.cell;
  const bob = Math.sin(timeSeconds * 4) * cell * 0.03;
  const angles = { north: -Math.PI / 2, east: 0, south: Math.PI / 2, west: Math.PI };
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(angles[state.facing] || 0);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.ellipse(-cell * 0.34, 0, cell * 0.24, cell * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "rgba(74,47,16,0.5)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ff6b35";
  ctx.beginPath();
  ctx.moveTo(cell * 0.42, 0);
  ctx.lineTo(-cell * 0.3, -cell * 0.26);
  ctx.lineTo(-cell * 0.18, 0);
  ctx.lineTo(-cell * 0.3, cell * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#8a3b12";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(cell * 0.14, 0);
  ctx.lineTo(-cell * 0.2, -cell * 0.38);
  ctx.lineTo(-cell * 0.2, cell * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#0e8fa8";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffb400";
  ctx.beginPath();
  ctx.moveTo(cell * 0.02, -cell * 0.04);
  ctx.lineTo(-cell * 0.18, -cell * 0.3);
  ctx.lineTo(-cell * 0.18, -cell * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#4a2f10";
  ctx.beginPath();
  ctx.arc(cell * 0.12, 0, cell * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // White ring so the player is findable in a shrunk screenshot.
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -timeSeconds * 22;
  ctx.beginPath();
  ctx.arc(px, py + bob, cell * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawConfetti(ctx, state) {
  ctx.save();
  for (const piece of state.confetti) {
    ctx.fillStyle = piece.color;
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function drawBanner(ctx, text) {
  ctx.save();
  ctx.font = "bold 24px Georgia, serif";
  const width = Math.min(820, ctx.measureText(text).width + 56);
  const x = BOARD.x + (BOARD.w - width) / 2;
  ctx.fillStyle = "rgba(74,47,16,0.92)";
  roundRectPath(ctx, x, BOARD.y + BOARD.h - 58, width, 46, 23);
  ctx.fill();
  ctx.strokeStyle = "#ffcf3f";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.textAlign = "center";
  ctx.fillText(text, x + width / 2, BOARD.y + BOARD.h - 27);
  ctx.restore();
}

export function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawSidePanel(ctx, state, timeSeconds) {
  ctx.save();
  ctx.fillStyle = "rgba(255,250,235,0.96)";
  roundRectPath(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 20);
  ctx.fill();
  ctx.strokeStyle = "#b9823c";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#6b3d10";
  ctx.font = "bold 21px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("CHART — FILLS AS YOU SAIL", PANEL.x + PANEL.w / 2, PANEL.y + 32);
  drawFillingChart(ctx, state, { x: PANEL.x + 18, y: PANEL.y + 44, w: PANEL.w - 36, h: 232 });

  const filled = Math.round(100 * state.seen.size / (state.maze.cols * state.maze.rows));
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillStyle = "#0e8fa8";
  ctx.fillText("chart inked: " + filled + "%   ·   " + state.level.name, PANEL.x + PANEL.w / 2, PANEL.y + 298);

  ctx.textAlign = "left";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillStyle = "#4a2f10";
  const legend = [
    ["#ff6b35", "your boat (white ring)"],
    ["#ffb400", "★ EXIT LOCK — needs every key"],
    ["#ffcf3f", "brass key in a dead end"],
    ["#e74c3c", "sluice wheel — SPACE turns it"],
    ["#2ecc71", "open gate = new channel"],
  ];
  legend.forEach(([color, text], index) => {
    const ly = PANEL.y + 330 + index * 27;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(PANEL.x + 34, ly - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5a24";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#4a2f10";
    ctx.fillText(text, PANEL.x + 54, ly);
  });

  ctx.font = "italic 16px Georgia, serif";
  ctx.fillStyle = "#6b3d10";
  const messageLines = wrapTextLines(ctx, state.message, PANEL.w - 44).slice(0, 3);
  messageLines.forEach((line, index) => {
    ctx.fillText(line, PANEL.x + 22, PANEL.y + 482 + index * 21);
  });

  state.uiButtons = [
    { id: "sluice", x: PANEL.x + 18, y: PANEL.y + 540, w: 150, h: 46, label: "⟳ SLUICE" },
    { id: "chalk", x: PANEL.x + 180, y: PANEL.y + 540, w: 150, h: 46, label: "✕ CHALK" },
  ];
  for (const button of state.uiButtons) drawPanelButton(ctx, button, timeSeconds);
  ctx.restore();
}

export function drawPanelButton(ctx, button, timeSeconds) {
  ctx.save();
  ctx.fillStyle = "#0e8fa8";
  roundRectPath(ctx, button.x, button.y, button.w, button.h, 14);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(button.label, button.x + button.w / 2, button.y + 30);
  ctx.restore();
}

export function drawOverlayCard(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = "rgba(74,47,16,0.45)";
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  const cardW = 620;
  const cardH = 92 + lines.length * 34;
  const cardX = BOARD.x + (BOARD.w - cardW) / 2;
  const cardY = BOARD.y + (BOARD.h - cardH) / 2;
  ctx.fillStyle = "#fffaf0";
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#6b3d10";
  ctx.font = "bold 42px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(title, cardX + cardW / 2, cardY + 58);
  ctx.font = "20px Georgia, serif";
  ctx.fillStyle = "#4a2f10";
  lines.forEach((line, index) => {
    ctx.fillText(line, cardX + cardW / 2, cardY + 104 + index * 34);
  });
  ctx.restore();
}

export function drawStartOverlay(ctx, state) {
  drawOverlayCard(ctx, "SUNLOCK CANALS", [
    "Sail the bright canals. Grab every brass key",
    "hiding in the dead ends — wrong turns cost tide!",
    "Stand on a red sluice wheel and press SPACE:",
    "its gate opens a brand-new channel across the maze.",
    "Arrows / WASD or click a canal to sail there.",
    "C drops a chalk X · R restarts · M mutes",
    "Press any arrow to cast off →",
  ], "#ffb400");
}

export function drawWinOverlay(ctx, state, timeSeconds) {
  const last = state.levelIndex >= 4;
  drawOverlayCard(ctx, last ? "★ EVERY SUNLOCK OPEN ★" : "★ SUNLOCK OPEN! ★", [
    "Canal " + (state.levelIndex + 1) + " cleared in " + formatClock(state.elapsed) +
      " · " + state.steps + " steps",
    "Keys " + state.keysHeld + "/" + state.maze.keys.length +
      " · sluices turned " + state.sluicesTurned +
      " · tide to spare " + formatClock(state.tideLeft),
    "Score " + state.score,
    last ? "Press R to sail the whole river again" : "Press ENTER for the next, harder canal →",
  ], "#2ecc71");
}

export function drawFailOverlay(ctx, state) {
  drawOverlayCard(ctx, "THE TIDE WENT OUT", [
    "The boat sits in warm mud, " + state.steps + " steps from home.",
    "Dead ends cost 4s of tide each — chalk them,",
    "turn sluices early, and sail the chart you inked.",
    "Press R to refloat this canal",
  ], "#e74c3c");
}
