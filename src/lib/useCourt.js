import { useEffect } from 'react';

const KEY = 'ladder.court';
function paint(court, deep) {
  const root = document.documentElement;
  root.style.setProperty('--court', court);
  root.style.setProperty('--deep', deep);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', court);
}

// Open in the last leader's court, so there is no flash of another color.
export function paintLastCourt() {
  try { const last = JSON.parse(localStorage.getItem(KEY)); if (last) paint(...last); } catch { /* first visit */ }
}

// Paints the whole app, and the phone's status bar, in a player's court.
export function useCourt(player) {
  const court = player?.surface?.court || '#2459C9';
  const deep = player?.surface?.deep || '#183F96';
  useEffect(() => {
    paint(court, deep);
    try { localStorage.setItem(KEY, JSON.stringify([court, deep])); } catch { /* private mode */ }
  }, [court, deep]);
}
