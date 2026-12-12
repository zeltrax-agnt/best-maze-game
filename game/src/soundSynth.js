// Sound, synthesised live with WebAudio — no audio files, nothing to load.
// A soft footstep shuffle, a brass key chime, a gate creak, the Warden sting
// and a small win arpeggio. Starts on the first user gesture, as browsers ask.

let audioContext = null;
let masterGain = null;
let muted = false;

export function ensureAudioStarted() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  audioContext = new Ctor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = muted ? 0 : 0.5;
  masterGain.connect(audioContext.destination);
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
}
export const isMuted = () => muted;

function tone(freq, { type = 'sine', at = 0, dur = 0.18, gain = 0.2, slideTo = null } = {}) {
  if (!audioContext || muted) return;
  const start = audioContext.currentTime + at;
  const osc = audioContext.createOscillator();
  const env = audioContext.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env); env.connect(masterGain);
  osc.start(start); osc.stop(start + dur + 0.05);
}

function noiseBurst({ at = 0, dur = 0.12, gain = 0.12, filterFreq = 900 } = {}) {
  if (!audioContext || muted) return;
  const start = audioContext.currentTime + at;
  const length = Math.max(1, Math.floor(audioContext.sampleRate * dur));
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const env = audioContext.createGain();
  env.gain.value = gain;
  source.connect(filter); filter.connect(env); env.connect(masterGain);
  source.start(start);
}

export const playFootstep = () => noiseBurst({ dur: 0.07, gain: 0.045, filterFreq: 520 });
export const playKeyChime = () => { tone(1318, { type: 'triangle', dur: 0.22, gain: 0.16 }); tone(1975, { type: 'triangle', at: 0.07, dur: 0.3, gain: 0.13 }); };
export const playGateCreak = () => { tone(140, { type: 'sawtooth', dur: 0.55, gain: 0.05, slideTo: 82 }); noiseBurst({ dur: 0.4, gain: 0.05, filterFreq: 380 }); };
export const playPickupSparkle = () => { tone(880, { type: 'sine', dur: 0.14, gain: 0.12 }); tone(1174, { at: 0.06, dur: 0.18, gain: 0.1 }); };
export const playThornSting = () => tone(620, { type: 'square', dur: 0.12, gain: 0.06, slideTo: 310 });
export const playCaughtSting = () => { tone(392, { type: 'sawtooth', dur: 0.35, gain: 0.11, slideTo: 196 }); tone(98, { type: 'sine', dur: 0.5, gain: 0.2 }); };
export const playCompassPing = () => tone(1568, { type: 'sine', dur: 0.4, gain: 0.09 });
export const playChalkScratch = () => noiseBurst({ dur: 0.16, gain: 0.07, filterFreq: 2400 });
export const playLevelWinArpeggio = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.11, dur: 0.34, gain: 0.15 }));
export const playGameWinFanfare = () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.14, dur: 0.42, gain: 0.16 }));
export const playButtonClick = () => tone(740, { type: 'triangle', dur: 0.08, gain: 0.08 });
