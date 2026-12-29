// Decides which slides a year has earned, in what order, and for how long.
import { SURFACES } from '../lib/people.js';
import { rush, steady } from './stage.js';
import { Bakery, Closest, Cover, Favourite, Finale, Months, Persona, Poster, Quiz, Race, Rally, Reign, Smash, Split } from './slides.jsx';

const BALL = '#DDF247';
const INK = '#26300A';
const NIGHT = '#0C131C';

export function buildDeck(r, byId, me, now = new Date()) {
  const meId = me && r.ids.includes(me.id) ? me.id : r.ids[0];
  const rivals = r.ids.filter((id) => id !== meId);
  const order = [meId, ...rivals];
  const used = new Set(order.map((id) => byId[id].surface.court));
  const spare = Object.values(SURFACES).filter((s) => !used.has(s.court)).map((s) => s.court);
  const tint = (i) => spare[i % spare.length] || NIGHT;
  const p = (id) => byId[id];
  const n = r.sessions.length;
  const over = now.getFullYear() > r.year || now.getMonth() === 11;
  const base = { r, byId, meId, order, over };
  const deck = [];
  const add = (id, Slide, ms, color, props = {}) => deck.push({ id, Slide, ms, color, ink: color === BALL || color === '#F6B443' ? INK : '#fff', energy: 2, ...props, props: { ...base, ...props.props } });

  add('cover', Cover, 4200, BALL, { energy: 0 });
  const hits = rush(Math.min(n, 26));
  add('rally', Rally, hits.at(-1) + 3000, p(meId).surface.court, { energy: 1, props: { times: hits } });
  if (n >= 3) add('months', Months, 1200 + n * 90 + 3200, tint(0), { props: { times: steady(n, 90, 900) } });
  const [a, b] = order;
  if (order.length === 2 && r.stats[a].setsWon + r.stats[a].setsLost >= 4) add('split', Split, 5600, p(b).surface.court);
  if (order.length >= 2 && order.length <= 4 && new Set(order.map((id) => r.stats[id].gamesWon)).size === order.length) add('quiz', Quiz, 4600, BALL, { gate: true, energy: 1 });
  if (n >= 4) {
    const every = Math.ceil(n / 40);
    const frames = r.sessions.filter((_, i) => i % every === 0 || i === n - 1);
    const times = steady(frames.length, Math.min(260, 7000 / frames.length), 900);
    add('race', Race, times.at(-1) + 3400, NIGHT, { props: { frames, times } });
  }
  if (r.longestReign?.length >= 2) {
    const times = steady(Math.min(r.longestReign.length, 12), 190, 500);
    add('reign', Reign, times.at(-1) + 3400, p(r.longestReign.playerId).surface.court, { props: { times } });
  }
  if (r.biggest) add('smash', Smash, 5600, p(r.biggest.winnerId).surface.deep);
  if (n >= 3) add('closest', Closest, 5600, tint(1), { energy: 1 });
  if (r.bagels) add('bakery', Bakery, 5400, '#F6B443');
  if (r.favourite?.times >= 3) add('favourite', Favourite, 5000, tint(2));
  if (n >= 3) order.slice(0, 4).forEach((id) => add(`persona-${id}`, Persona, 6400, p(id).surface.deep, { energy: 1, props: { id } }));
  if (r.champion) add('finale', Finale, 7600, NIGHT, { energy: 0, props: { times: [100, 520, 900, 1230, 1510, 1740, 1920, 2060, 2160, 2500] } });
  add('poster', Poster, 0, p(meId).surface.deep, { energy: 2 });
  return deck;
}
