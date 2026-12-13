// Keyboard and mouse: arrows/WASD sail, SPACE turns a sluice, C chalks,
// R restarts, M mutes, ENTER takes the next canal. Clicking a canal cell
// plots a course there; clicking a panel button presses it.
import { DIRECTIONS } from "./maze-generator.js";
import { BOARD, boardGeometry } from "./canal-renderer.js";

export function directionFromKey(key) {
  const map = {
    ArrowNorth: 0, ArrowUp: 0, w: 0, W: 0,
    ArrowRight: 1, d: 1, D: 1,
    ArrowDown: 2, s: 2, S: 2,
    ArrowLeft: 3, a: 3, A: 3,
  };
  return key in map ? DIRECTIONS[map[key]] : null;
}

export function canvasPointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function cellFromCanvasPoint(state, point) {
  const geometry = boardGeometry(state.maze);
  const x = Math.floor((point.x - geometry.originX) / geometry.cell);
  const y = Math.floor((point.y - geometry.originY) / geometry.cell);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

export function buttonFromCanvasPoint(state, point) {
  if (!state.uiButtons) return null;
  return state.uiButtons.find((button) =>
    point.x >= button.x && point.x <= button.x + button.w &&
    point.y >= button.y && point.y <= button.y + button.h) || null;
}

export function bindKeyboardAndMouse(canvas, handlers) {
  const held = new Set();
  window.addEventListener("keydown", (event) => {
    const dir = directionFromKey(event.key);
    if (dir) {
      event.preventDefault();
      if (!held.has(dir.name)) handlers.onDirection(dir);
      held.add(dir.name);
      return;
    }
    if (event.key === " " || event.key === "e" || event.key === "E") {
      event.preventDefault();
      handlers.onSluice();
    } else if (event.key === "c" || event.key === "C") handlers.onChalk();
    else if (event.key === "r" || event.key === "R") handlers.onRestart();
    else if (event.key === "m" || event.key === "M") handlers.onMute();
    else if (event.key === "Enter") handlers.onNext();
  });
  window.addEventListener("keyup", (event) => {
    const dir = directionFromKey(event.key);
    if (dir) held.delete(dir.name);
  });
  canvas.addEventListener("pointerdown", (event) => {
    const point = canvasPointFromEvent(canvas, event);
    const button = handlers.getButtonAt(point);
    if (button) {
      handlers.onButton(button.id);
      return;
    }
    if (point.x >= BOARD.x && point.x <= BOARD.x + BOARD.w &&
        point.y >= BOARD.y && point.y <= BOARD.y + BOARD.h) {
      const cell = handlers.getCellAt(point);
      if (cell) handlers.onCellClick(cell);
    }
  });
  return held;
}
