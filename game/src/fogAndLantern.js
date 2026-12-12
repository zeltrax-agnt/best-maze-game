// Fog of war and the lantern: corridors near the cartographer burn warm and
// bright, cells once seen stay dimly charted, and the rest is night stone.
// The parchment minimap only inks what the lantern has actually revealed.
import { cellKey } from './mazeGenerator.js';

/** Base lantern reach in cells; oil flasks stretch it for the rest of the level. */
export const LANTERN_BASE_RADIUS = 2.6;
export const LANTERN_OIL_BONUS = 0.7;
export const LANTERN_MAX_RADIUS = 4.8;

export function lanternRadius(state) {
  return Math.min(LANTERN_MAX_RADIUS, LANTERN_BASE_RADIUS + state.oil * LANTERN_OIL_BONUS);
}

/** Mark every cell inside the lantern's reach as charted on the parchment. */
export function chartCellsAroundLantern(state) {
  const radius = lanternRadius(state);
  const pcx = (state.player.x - 1) / 2;
  const pcy = (state.player.y - 1) / 2;
  let newlyCharted = 0;
  const span = Math.ceil(radius);
  for (let y = Math.floor(pcy - span); y <= pcy + span; y += 1) {
    for (let x = Math.floor(pcx - span); x <= pcx + span; x += 1) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      const dx = x - pcx; const dy = y - pcy;
      if (dx * dx + dy * dy > radius * radius) continue;
      const key = cellKey(x, y);
      if (!state.explored.has(key)) { state.explored.add(key); newlyCharted += 1; }
    }
  }
  if (newlyCharted > 0) {
    state.score += newlyCharted * 2;
    state.chartPct = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  }
  return newlyCharted;
}

/** 0 = unseen night, 1 = charted memory, 2 = inside the lantern glow now. */
export function cellVisibility(state, cx, cy) {
  const pcx = (state.player.x - 1) / 2;
  const pcy = (state.player.y - 1) / 2;
  const dx = cx - pcx; const dy = cy - pcy;
  const radius = lanternRadius(state);
  if (dx * dx + dy * dy <= radius * radius) return 2;
  return state.explored.has(cellKey(cx, cy)) ? 1 : 0;
}

/** Smooth lantern falloff 0..1 at a tile position, for warm light pooling. */
export function lanternGlowAt(state, tileX, tileY) {
  const dx = tileX - state.player.x;
  const dy = tileY - state.player.y;
  const reach = lanternRadius(state) * 2;
  const d = Math.sqrt(dx * dx + dy * dy) / reach;
  return Math.max(0, 1 - d) ** 1.6;
}
