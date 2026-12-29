// Sound and haptics. Sounds are synthesised, vary slightly every time, and
// opposite actions use reversed gestures so the app speaks one language.
const KEY = 'ladder.feel';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
export const feel = { sound: saved.sound ?? true, haptics: saved.haptics ?? true };
export function setFeel(patch) {
  Object.assign(feel, patch);
  try { localStorage.setItem(KEY, JSON.stringify(feel)); } catch { /* private mode */ }
}

export const isIOS = typeof navigator !== 'undefined'
  && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const PATTERNS = { tick: 6, tap: 10, hit: 18, success: [16, 50, 16, 50, 40], fail: [40, 60, 40] };
export function buzz(kind = 'tap') {
  if (feel.haptics && navigator.vibrate) { try { navigator.vibrate(PATTERNS[kind] ?? 10); } catch { /* blocked */ } }
}

let ctx;
let noise;
export function audio() {
  if (!feel.sound) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
const vary = (v, by = 0.07) => v * (1 + (Math.random() * 2 - 1) * by);

function tone(a, { from, to = from, at = 0, length = 0.1, volume = 0.1, type = 'sine' }) {
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}
function thud(a, { at = 0, freq = 1400, volume = 0.16, length = 0.05 }) {
  const t = a.currentTime + at;
  const s = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  s.buffer = noise;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.1;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t);
  s.stop(t + length + 0.02);
}

export const play = {
  // Ball on strings. `power` 0..1 brightens it.
  hit(power = 0.5, at = 0) {
    const a = audio(); if (!a) return;
    thud(a, { at, freq: vary(1100 + power * 900), volume: 0.1 + power * 0.12 });
    tone(a, { at, from: vary(330 + power * 160), to: 150, length: 0.09, volume: 0.12 + power * 0.08, type: 'triangle' });
  },
  tick(height = 0.5) {
    const a = audio(); if (!a) return;
    tone(a, { from: vary(700 + height * 700, 0.02), to: 500 + height * 500, length: 0.03, volume: 0.035 });
  },
  undo() {
    const a = audio(); if (!a) return;
    tone(a, { from: 180, to: vary(380), length: 0.09, volume: 0.09, type: 'triangle' });
  },
  win() {
    const a = audio(); if (!a) return;
    [0, 0.09, 0.18].forEach((at, i) => play.hit(0.4 + i * 0.3, at));
    [523, 659, 784, 1047].forEach((f, i) => tone(a, { at: 0.28 + i * 0.06, from: f, length: 0.7, volume: 0.06 }));
  },
  lose() {
    const a = audio(); if (!a) return;
    [523, 440, 349].forEach((f, i) => tone(a, { at: i * 0.11, from: f, to: f * 0.94, length: 0.4, volume: 0.06 }));
  },
  // A swell that follows a held button; call stop() to release.
  swell() {
    const a = audio(); if (!a) return { set() {}, stop() {} };
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'triangle';
    o.frequency.value = 140;
    g.gain.value = 0.0001;
    o.connect(g).connect(a.destination);
    o.start();
    return {
      set(p) {
        o.frequency.setTargetAtTime(140 + p * p * 420, a.currentTime, 0.02);
        g.gain.setTargetAtTime(0.01 + p * 0.05, a.currentTime, 0.02);
      },
      stop() { g.gain.setTargetAtTime(0.0001, a.currentTime, 0.03); o.stop(a.currentTime + 0.2); },
    };
  },
};
