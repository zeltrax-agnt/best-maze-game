// One layout and one palette for the whole game: a big maze stage on the
// left, a parchment chart panel on the right, and a counted HUD across the
// top. Deep teal night stone, warm amber lantern light, and a mint-gold
// exit gate that can be found at a glance in any screenshot.

export const CANVAS = { width: 1280, height: 720 };
export const HUD_BAR = { x: 0, y: 0, width: 1280, height: 66 };
export const MAZE_STAGE = { x: 14, y: 78, width: 884, height: 628 };
export const CHART_PANEL = { x: 910, y: 78, width: 356, height: 628 };
export const MINIMAP_BOX = { x: 926, y: 122, width: 324, height: 252 };

export const PALETTE = {
  night: '#071018',
  deepTeal: '#0b2530',
  stoneDark: '#123240',
  stone: '#1b4a5a',
  stoneLit: '#2a6b74',
  stoneEdge: '#3f9186',
  moss: '#4fae7d',
  floorDark: '#0d2233',
  floor: '#14344a',
  floorLit: '#1d4a5e',
  lantern: '#ffb347',
  lanternCore: '#ffe3a3',
  parchment: '#e8d5a8',
  parchmentDark: '#c9ab72',
  ink: '#4a3418',
  inkSoft: '#7a5c2e',
  exitMint: '#4dffc3',
  exitGold: '#ffd94d',
  keyBrass: '#ffcf5e',
  wardenCloak: '#7a1f3d',
  wardenTrim: '#ff6b81',
  playerCoat: '#e8873a',
  playerScarf: '#37c8b4',
  text: '#f2ead2',
  textDim: '#a8c4c0',
  danger: '#ff6b81',
};

/** Pixel size of one tile so the whole maze always fits the stage. */
export function tileSizeFor(maze) {
  return Math.min(MAZE_STAGE.width / maze.tileCols, MAZE_STAGE.height / maze.tileRows);
}

/** Top-left pixel of the maze drawing, centred in the stage. */
export function mazeOriginFor(maze) {
  const tile = tileSizeFor(maze);
  return {
    tile,
    x: MAZE_STAGE.x + (MAZE_STAGE.width - maze.tileCols * tile) / 2,
    y: MAZE_STAGE.y + (MAZE_STAGE.height - maze.tileRows * tile) / 2,
  };
}

export function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}
