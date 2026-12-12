// Minimap cartography: the parchment chart inks itself in as the lantern
// reveals corridors. Unexplored parchment stays blank, charted corridors
// are drawn in brown ink with their walls, and the exit, keys, gates, chalk
// marks and the cartographer are pinned onto the chart as they are found.
import { cellKey } from './mazeGenerator.js';
import { CHART_PANEL, MINIMAP_BOX, PALETTE, roundedRect } from './layoutAndPalette.js';

function parchmentPanel(ctx) {
  const { x, y, width, height } = CHART_PANEL;
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
  gradient.addColorStop(0, '#efdcb2');
  gradient.addColorStop(0.55, PALETTE.parchment);
  gradient.addColorStop(1, '#d9bd85');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRect(ctx, x, y, width, height, 14);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, x, y, width, height, 14);
  ctx.strokeStyle = PALETTE.parchmentDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Torn-edge speckles, fixed so the parchment never shimmers.
  ctx.fillStyle = 'rgba(122,92,46,.35)';
  for (let i = 0; i < 46; i += 1) {
    const px = x + ((i * 173) % (width - 24)) + 12;
    const py = y + ((i * 271) % (height - 24)) + 12;
    ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

/** Draw the filling parchment chart plus its title and charted percentage. */
export function drawParchmentMinimap(ctx, state) {
  parchmentPanel(ctx);
  const maze = state.maze;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('✦ THE CHART', MINIMAP_BOX.x, CHART_PANEL.y + 26);
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${state.chartPct}% inked`, MINIMAP_BOX.x + MINIMAP_BOX.width, CHART_PANEL.y + 26);
  ctx.textAlign = 'left';

  const cellW = MINIMAP_BOX.width / maze.cols;
  const cellH = MINIMAP_BOX.height / maze.rows;
  const cell = Math.min(cellW, cellH);
  const ox = MINIMAP_BOX.x + (MINIMAP_BOX.width - cell * maze.cols) / 2;
  const oy = MINIMAP_BOX.y + (MINIMAP_BOX.height - cell * maze.rows) / 2;
  // Blank parchment field with a faint survey grid.
  ctx.fillStyle = 'rgba(255,250,230,.45)';
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  ctx.strokeStyle = 'rgba(122,92,46,.22)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= maze.cols; gx += 1) {
    ctx.beginPath(); ctx.moveTo(ox + gx * cell, oy); ctx.lineTo(ox + gx * cell, oy + maze.rows * cell); ctx.stroke();
  }
  for (let gy = 0; gy <= maze.rows; gy += 1) {
    ctx.beginPath(); ctx.moveTo(ox, oy + gy * cell); ctx.lineTo(ox + maze.cols * cell, oy + gy * cell); ctx.stroke();
  }
  // Inked corridors: only cells the lantern has charted.
  for (const key of state.explored) {
    const [cx, cy] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(146,104,52,.34)';
    ctx.fillRect(ox + cx * cell + 1, oy + cy * cell + 1, cell - 2, cell - 2);
  }
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(2, cell * 0.16);
  ctx.lineCap = 'round';
  for (const key of state.explored) {
    const [cx, cy] = key.split(',').map(Number);
    const cellData = maze.cells[cy * maze.cols + cx];
    const x0 = ox + cx * cell; const y0 = oy + cy * cell;
    ctx.beginPath();
    if (cellData.walls.north) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (cellData.walls.south) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    if (cellData.walls.west) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    if (cellData.walls.east) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
    ctx.stroke();
  }
  const pin = (cx, cy, colour, radius, ring = false) => {
    const px = ox + (cx + 0.5) * cell; const py = oy + (cy + 0.5) * cell;
    if (ring) {
      ctx.strokeStyle = colour; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px, py, radius + 3.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(74,52,24,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  };
  // Exit is pinned once charted; before that a compass hint marks the corner.
  if (state.explored.has(cellKey(maze.exit.x, maze.exit.y))) {
    pin(maze.exit.x, maze.exit.y, '#12b981', Math.max(4, cell * 0.34), true);
  }
  for (const key of state.maze.keys) {
    if (!key.taken && state.explored.has(cellKey(key.x, key.y))) pin(key.x, key.y, '#d99a16', Math.max(3.5, cell * 0.3));
  }
  for (const gate of state.maze.gates) {
    if (!gate.open && state.explored.has(cellKey(gate.a.x, gate.a.y))) {
      pin((gate.a.x + gate.b.x) / 2, (gate.a.y + gate.b.y) / 2, '#8a5a2b', Math.max(3, cell * 0.26));
    }
  }
  for (const mark of state.marks) {
    const cx = Math.floor(mark.x / 2); const cy = Math.floor(mark.y / 2);
    const px = ox + (cx + 0.5) * cell; const py = oy + (cy + 0.5) * cell;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px - 4, py - 4); ctx.lineTo(px + 4, py + 4);
    ctx.moveTo(px + 4, py - 4); ctx.lineTo(px - 4, py + 4);
    ctx.stroke();
  }
  // The cartographer: a bright amber pin with a lantern ring.
  const pcx = (state.player.x - 1) / 2; const pcy = (state.player.y - 1) / 2;
  const px = ox + (pcx + 0.5) * cell; const py = oy + (pcy + 0.5) * cell;
  ctx.strokeStyle = '#e8873a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, Math.max(7, cell * 0.55), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath(); ctx.arc(px, py, Math.max(4.5, cell * 0.36), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(px, py, Math.max(2, cell * 0.16), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentDark; ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, cell * maze.cols, cell * maze.rows);
  return { ox, oy, cell };
}
