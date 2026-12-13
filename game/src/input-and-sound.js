// Keyboard + click input, and tiny WebAudio paper-and-ink sounds (no assets).
import { MAZE_RECT } from "./paper-renderer.js";

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

export function bindInput(canvas, handlers) {
  window.addEventListener("keydown", (event) => {
    if (event.code in KEY_DIRS) { event.preventDefault(); handlers.move(KEY_DIRS[event.code]); }
    else if (event.code === "KeyF" || event.code === "Space") { event.preventDefault(); handlers.fold(); }
    else if (event.code === "KeyR") handlers.restart();
    else if (event.code === "KeyC") handlers.contents();
    else if (event.code === "Enter") handlers.confirm();
    else if (/^Digit[1-5]$/.test(event.code)) handlers.chapter(Number(event.code.slice(5)));
  });
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    handlers.click(x, y);
  });
}

export function clickedCell(game, x, y) {
  if (x < MAZE_RECT.x || y < MAZE_RECT.y) return null;
  if (x > MAZE_RECT.x + MAZE_RECT.w || y > MAZE_RECT.y + MAZE_RECT.h) return null;
  return {
    x: Math.floor(((x - MAZE_RECT.x) / MAZE_RECT.w) * game.maze.cols),
    y: Math.floor(((y - MAZE_RECT.y) / MAZE_RECT.h) * game.maze.rows),
  };
}

export function clickedChapter(x, y) {
  if (x < 684 || x > 1232) return 0;
  for (let i = 0; i < 5; i++) {
    const top = 74 + i * 118;
    if (y >= top && y <= top + 102) return i + 1;
  }
  return 0;
}

let audio = null;
export function playTone(kind) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const notes = {
      step: [520, 0.05, "triangle"], bump: [140, 0.09, "square"],
      fold: [300, 0.22, "sine"], ink: [760, 0.14, "sine"],
      dead: [190, 0.18, "sawtooth"], win: [880, 0.4, "triangle"],
    }[kind] || [440, 0.08, "sine"];
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = notes[2];
    osc.frequency.setValueAtTime(notes[0], audio.currentTime);
    if (kind === "fold") osc.frequency.exponentialRampToValueAtTime(720, audio.currentTime + notes[1]);
    if (kind === "win") osc.frequency.exponentialRampToValueAtTime(1320, audio.currentTime + notes[1]);
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + notes[1]);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + notes[1]);
  } catch { /* sound is decoration; never break the game for it */ }
}
