// Tiny WebAudio synth: splashes, key chimes, sluice groans and a win arpeggio.
// No audio files — every sound is a few oscillators shaped on the fly.

let audioContext = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function ensureAudioContext() {
  if (!audioContext && typeof window !== "undefined" && window.AudioContext) {
    audioContext = new window.AudioContext();
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

export function playTone(frequency, seconds, type, volume, slideTo) {
  const ctx = ensureAudioContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type || "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume || 0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

export function playSplashStep() {
  playTone(320 + Math.random() * 80, 0.09, "sine", 0.05, 180);
}

export function playWallBump() {
  playTone(110, 0.14, "triangle", 0.14, 70);
}

export function playKeyChime() {
  playTone(880, 0.16, "sine", 0.14);
  setTimeout(() => playTone(1318, 0.24, "sine", 0.14), 90);
}

export function playSluiceGroan(opening) {
  playTone(opening ? 140 : 220, 0.5, "sawtooth", 0.06, opening ? 320 : 90);
  setTimeout(() => playTone(520, 0.18, "sine", 0.08, 760), 260);
}

export function playDeadEndThud() {
  playTone(180, 0.28, "triangle", 0.16, 80);
}

export function playWinArpeggio() {
  [523, 659, 784, 1046].forEach((note, index) => {
    setTimeout(() => playTone(note, 0.34, "sine", 0.15), index * 130);
  });
}
