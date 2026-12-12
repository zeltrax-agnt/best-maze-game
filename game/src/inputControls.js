// Keyboard and mouse: WASD / arrow keys move at once, a click on the maze
// sets a walking waypoint (the cartographer pathfinds there), a click on a
// button presses it, and single keys pause, restart, mute, chalk and compass.
import { ensureAudioStarted } from './soundSynth.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInputControls(canvas, handlers) {
  const held = new Set();
  let mouse = { x: -100, y: -100, down: false };

  const canvasPoint = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    ensureAudioStarted();
    if (MOVE_KEYS[event.code]) {
      held.add(event.code);
      handlers.onManualMove();
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPauseToggle();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMuteToggle();
    else if (event.code === 'KeyC' || event.code === 'Space') { handlers.onChalk(); event.preventDefault(); }
    else if (event.code === 'KeyQ' || event.code === 'ShiftLeft') handlers.onCompass();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => { mouse = { ...mouse, ...canvasPoint(event) }; });
  canvas.addEventListener('mousedown', (event) => {
    ensureAudioStarted();
    mouse = { ...canvasPoint(event), down: true };
    handlers.onCanvasClick(mouse.x, mouse.y);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('touchstart', (event) => {
    ensureAudioStarted();
    const point = canvasPoint(event.touches[0]);
    handlers.onCanvasClick(point.x, point.y);
    event.preventDefault();
  }, { passive: false });

  return {
    /** Normalised movement wish from held keys, or null. */
    movementWish() {
      let x = 0; let y = 0;
      for (const code of held) { x += MOVE_KEYS[code][0]; y += MOVE_KEYS[code][1]; }
      if (x === 0 && y === 0) return null;
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    mousePosition: () => mouse,
    clearHeld: () => held.clear(),
  };
}
