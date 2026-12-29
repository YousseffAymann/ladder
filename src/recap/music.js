// The recap's own track, played live by the browser: kick, bass, off-beat
// chords and a tennis ball for a snare. No audio files.
import { audio } from '../lib/feel.js';

const BPM = 116;
export const STEP = 60 / BPM / 4;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[38, [62, 65, 69, 72]], [34, [62, 65, 70, 74]], [41, [60, 65, 69, 72]], [36, [60, 64, 67, 71]]];
const BASS = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 14: 12 };
const STABS = [2, 5, 10, 13];

export function makeNoise(ctx) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  return b;
}
function voice(ctx, out, { type, from, to = from, t, length, volume, cut }) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + length * 0.6);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  if (cut) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(120, cut / 4), t + length);
    o.connect(f).connect(g).connect(out);
  } else o.connect(g).connect(out);
  o.start(t);
  o.stop(t + length + 0.02);
}
function puff(ctx, out, noise, { t, freq, q = 1, length, volume, type = 'bandpass' }) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(f).connect(g).connect(out);
  s.start(t);
  s.stop(t + length + 0.02);
}

// One sixteenth note. `energy` 0 is an intro, 1 adds the kick, 2 is everything.
export function playStep(ctx, out, noise, step, t, energy) {
  const s = step % 16;
  const [root, chord] = CHORDS[Math.floor(step / 16) % CHORDS.length];
  if (energy >= 1 && s % 4 === 0) voice(ctx, out, { type: 'sine', from: 128, to: 44, t, length: 0.24, volume: 0.5 });
  if (energy >= 1 && s % 4 === 2) puff(ctx, out, noise, { t, freq: 8200, type: 'highpass', length: 0.045, volume: 0.07 });
  if (energy >= 2 && (s === 4 || s === 12)) {
    puff(ctx, out, noise, { t, freq: 1500, length: 0.09, volume: 0.3 });
    voice(ctx, out, { type: 'triangle', from: 420, to: 170, t, length: 0.09, volume: 0.14 });
  }
  if (s in BASS) voice(ctx, out, { type: 'sawtooth', from: midi(root + BASS[s]), t, length: 0.2, volume: 0.17, cut: 520 });
  if (STABS.includes(s)) chord.forEach((n) => voice(ctx, out, { type: 'triangle', from: midi(n), t, length: energy ? 0.17 : 0.34, volume: 0.05, cut: 2600 }));
  if (energy >= 2 && s % 8 === 7) voice(ctx, out, { type: 'sine', from: midi(chord[(step >> 3) % 4] + 12), t, length: 0.3, volume: 0.045 });
}

export function mix(ctx) {
  const master = ctx.createGain();
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -14;
  squash.ratio.value = 4;
  master.connect(squash).connect(ctx.destination);
  return master;
}

export function startMusic() {
  const ctx = audio();
  if (!ctx) return { energy() {}, duck() {}, stop() {} };
  const master = mix(ctx);
  const noise = makeNoise(ctx);
  let energy = 0;
  let step = 0;
  let next = 0;
  master.gain.value = 0.0001;
  master.gain.setTargetAtTime(0.62, ctx.currentTime, 0.25);
  const timer = setInterval(() => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.18) {
      playStep(ctx, master, noise, step, next, energy);
      next += STEP;
      step += 1;
    }
  }, 40);
  return {
    energy(v) { energy = v; },
    duck(on) { master.gain.setTargetAtTime(on ? 0.09 : 0.62, ctx.currentTime, 0.12); },
    stop() {
      clearInterval(timer);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
      setTimeout(() => master.disconnect(), 900);
    },
  };
}
