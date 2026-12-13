// The filling chart: parchment minimap that inks in every reach of canal
// the boat has seen, with the boat, keys, wheels and exit lock marked.
import { cellKey } from "./maze-generator.js";

export function drawFillingChart(ctx, state, box) {
  const { maze } = state;
  ctx.save();
  ctx.fillStyle = "#fff3cf";
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.fill();
  ctx.strokeStyle = "#b9823c";
  ctx.lineWidth = 3;
  ctx.stroke();

  const pad = 12;
  const cellW = (box.w - pad * 2) / maze.cols;
  const cellH = (box.h - pad * 2) / maze.rows;
  const cell = Math.min(cellW, cellH);
  const originX = box.x + (box.w - cell * maze.cols) / 2;
  const originY = box.y + (box.h - cell * maze.rows) / 2;

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = cellKey(x, y);
      const px = originX + x * cell;
      const py = originY + y * cell;
      if (state.visited.has(key)) ctx.fillStyle = "#17b6c9";
      else if (state.seen.has(key)) ctx.fillStyle = "#a8e3e8";
      else ctx.fillStyle = "#e8d9ae";
      ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      if (state.chalkMarks.has(key)) {
        ctx.strokeStyle = "#c0392b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 2, py + 2);
        ctx.lineTo(px + cell - 2, py + cell - 2);
        ctx.moveTo(px + cell - 2, py + 2);
        ctx.lineTo(px + 2, py + cell - 2);
        ctx.stroke();
      }
    }
  }

  // Ink the walls of seen cells so the chart reads as a real map.
  ctx.strokeStyle = "#8a5a24";
  ctx.lineWidth = Math.max(1.6, cell * 0.16);
  ctx.lineCap = "round";
  for (const cellData of maze.cells) {
    if (!state.seen.has(cellKey(cellData.x, cellData.y))) continue;
    const px = originX + cellData.x * cell;
    const py = originY + cellData.y * cell;
    ctx.beginPath();
    if (cellData.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (cellData.walls[1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (cellData.walls[2]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (cellData.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    ctx.stroke();
  }

  const dot = (x, y, radius, fill, ring) => {
    ctx.beginPath();
    ctx.arc(originX + (x + 0.5) * cell, originY + (y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (ring) {
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };
  for (const keyItem of maze.keys) {
    if (!keyItem.taken) dot(keyItem.x, keyItem.y, cell * 0.3, "#ffcf3f", "#8a5a24");
  }
  for (const sluice of maze.sluices) {
    dot(sluice.wheel.x, sluice.wheel.y, cell * 0.28, state.sluiceOpen[sluice.id] ? "#2ecc71" : "#e74c3c", "#ffffff");
  }
  drawChartStar(ctx, originX + (maze.exit.x + 0.5) * cell, originY + (maze.exit.y + 0.5) * cell, cell * 0.48);
  dot(state.player.x, state.player.y, cell * 0.34, "#ff6b35", "#ffffff");
  ctx.restore();
}

export function drawChartStar(ctx, cx, cy, radius) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffb400";
  ctx.fill();
  ctx.strokeStyle = "#8a5a24";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
