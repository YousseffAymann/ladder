import { createContext, useContext, useEffect, useRef, useState } from 'react';

export const Stage = createContext({ paused: false, still: false, release: () => {} });

// Runs a list of moments (in ms) on a clock that stops when the show is paused.
// Returns how many have passed. With reduced motion they have all passed.
export function useBeats(times, onBeat) {
  const { paused, still } = useContext(Stage);
  const [passed, setPassed] = useState(still ? times.length : 0);
  const clock = useRef({ t: 0, n: 0 });
  const beat = useRef(onBeat);
  useEffect(() => { beat.current = onBeat; });
  useEffect(() => {
    if (paused || still) return undefined;
    let last = performance.now();
    let frame = 0;
    const loop = (now) => {
      const c = clock.current;
      c.t += Math.min(80, Math.max(0, now - last));
      last = now;
      let n = c.n;
      while (n < times.length && times[n] <= c.t) n += 1;
      if (n !== c.n) { c.n = n; setPassed(n); beat.current?.(n); }
      if (n < times.length) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [paused, still, times]);
  return passed;
}

// Beats that start slow and rush to the end, like a rally speeding up.
export function rush(n, slow = 340, fast = 95, wait = 500) {
  let t = wait;
  return Array.from({ length: n }, (_, k) => { const at = t; t += fast + (slow - fast) * (1 - (k + 1) / n) ** 2; return Math.round(at); });
}
export const steady = (n, gap, wait = 500) => Array.from({ length: n }, (_, k) => wait + k * gap);
