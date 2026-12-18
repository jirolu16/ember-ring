// Synthesized sound effects via WebAudio: no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.06); },
  play() { tone(392, 0.14, 'triangle', 0.12, 587); tone(784, 0.18, 'sine', 0.07, null, 0.05); },
  attack() { tone(220, 0.16, 'sawtooth', 0.08, 90); },
  hurt() { tone(160, 0.2, 'square', 0.07, 70); },
  shatter() { tone(1180, 0.22, 'triangle', 0.09, 240); tone(1560, 0.3, 'sine', 0.06, 320, 0.04); },
  rotate() { tone(196, 0.5, 'sine', 0.1, 392); tone(294, 0.5, 'triangle', 0.06, 588, 0.08); },
  heal() { tone(523, 0.25, 'sine', 0.08, 784); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.12, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, null, i * 0.16)); },
};
