// The last ladder this phone saw. It opens at once from here, and live scores
// replace it as soon as the signal allows. Signing out wipes it.
import { Timestamp } from 'firebase/firestore';

const KEY = 'ladder.saved';
const VERSION = 1;
const revive = (_, v) => (v && v.type === 'firestore/timestamp/1.0' ? new Timestamp(v.seconds, v.nanoseconds) : v);

export function loadSaved() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY), revive);
    const mine = s?.version === VERSION && s.users.find((u) => u.id === s.uid);
    return mine && mine.status === 'approved' ? { ...s, profile: mine } : null;
  } catch { return null; }
}
export function keepSaved(data) {
  try { localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...data })); } catch { clearSaved(); /* full or private */ }
}
export function clearSaved() {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}
