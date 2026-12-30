import { useEffect } from 'react';
import { useOpened } from './opening.js';

const KEY = 'ladder.court';
function paint(court, deep) {
  const root = document.documentElement;
  root.style.setProperty('--court', court);
  root.style.setProperty('--deep', deep);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', court);
}

// Paints the whole app, and the phone's status bar, in a player's court.
// index.html paints the last one straight away, so there is no flash of another color.
export function useCourt(player) {
  const court = player?.surface?.court || '#2459C9';
  const deep = player?.surface?.deep || '#183F96';
  const opened = useOpened();
  useEffect(() => {
    if (!opened) return; // the opening keeps the color it started with
    paint(court, deep);
    try { localStorage.setItem(KEY, JSON.stringify([court, deep])); } catch { /* private mode */ }
  }, [opened, court, deep]);
}
