export const SURFACES = {
  hard: { name: 'Hard court', court: '#2459C9', deep: '#183F96', light: '#2459C9', dark: '#5B8DF6' },
  clay: { name: 'Clay', court: '#BC4522', deep: '#8C2F14', light: '#C44A26', dark: '#EE7048' },
  grass: { name: 'Grass', court: '#2B7544', deep: '#1B5430', light: '#2B7544', dark: '#4CA96B' },
  indoor: { name: 'Indoor', court: '#5F3DB0', deep: '#432885', light: '#5F3DB0', dark: '#9A7BEA' },
  lagoon: { name: 'Lagoon', court: '#0F6E78', deep: '#084E56', light: '#0F6E78', dark: '#2FA3AF' },
};
const ORDER = Object.keys(SURFACES);
const time = (u) => u.createdAt?.toMillis?.() ?? 0;

export const nameOf = (u) => (u?.displayName || '').trim().split(/\s+/)[0] || 'Player';
export function initialsOf(u) {
  const parts = (u?.displayName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase();
}

// Everyone keeps their chosen surface; clashes go to whoever joined first.
export function withSurfaces(users) {
  const sorted = [...users].sort((a, b) => time(a) - time(b) || (a.id < b.id ? -1 : 1));
  const taken = new Set();
  const out = {};
  for (const u of sorted) {
    if (SURFACES[u.surface] && !taken.has(u.surface)) { out[u.id] = u.surface; taken.add(u.surface); }
  }
  for (const u of sorted) {
    if (out[u.id]) continue;
    const free = ORDER.find((s) => !taken.has(s)) || ORDER[sorted.indexOf(u) % ORDER.length];
    out[u.id] = free;
    taken.add(free);
  }
  return sorted.map((u) => ({ ...u, surfaceKey: out[u.id], surface: SURFACES[out[u.id]], name: nameOf(u), initials: initialsOf(u) }));
}

export const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDay = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export function friendlyError(err) {
  const map = {
    'auth/invalid-credential': 'That email and password don’t match. Try again or reset the password.',
    'auth/wrong-password': 'That email and password don’t match. Try again or reset the password.',
    'auth/user-not-found': 'No account uses that email.',
    'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
    'auth/weak-password': 'Use at least 6 characters for the password.',
    'auth/invalid-email': 'That email doesn’t look right.',
    'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
    'auth/network-request-failed': 'No connection. Check your signal and try again.',
    'auth/requires-recent-login': 'For safety, sign out and back in, then change this.',
    'permission-denied': 'You don’t have permission to do that.',
    unavailable: 'No connection. Check your signal and try again.',
  };
  return map[err?.code] || err?.message || 'That didn’t work. Try again.';
}
