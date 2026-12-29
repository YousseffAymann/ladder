import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecap, buildTimeline } from '../src/lib/engine.js';
import { scoreSession } from '../src/lib/score.js';

const sets = (str) => str.split(' ').map((x) => { const [a, b] = x.split('-').map(Number); return { p1Score: a, p2Score: b, completed: true }; });
const match = (day, p1, p2, str) => {
  const r = scoreSession(sets(str));
  return { id: `m${day}`, date: new Date(2026, 0, day), player1Id: p1, player2Id: p2, sets: sets(str), status: 'confirmed',
    sessionWinner: r.sessionWinner === 'p1' ? p1 : r.sessionWinner === 'p2' ? p2 : null, ratingChanges: { [p1]: r.p1Change, [p2]: r.p2Change } };
};
const recap = (ms, ids) => buildRecap(buildTimeline(ms, ids), 2026);

test('recap totals add up from both sides of the net', () => {
  const r = recap([match(1, 'a', 'b', '6-0 6-0'), match(2, 'b', 'a', '6-0 3-6 6-4'), match(3, 'b', 'a', '4-6')], ['a', 'b']);
  assert.equal(r.bagels, 3);
  assert.equal(r.games, r.stats.a.gamesWon + r.stats.b.gamesWon);
  assert.equal(r.sets, r.stats.a.setsWon + r.stats.b.setsWon);
  assert.deepEqual(r.favourite, { score: '6–0', times: 3 });
});

test('traits are earned outright and never shared', () => {
  const r = recap([match(1, 'a', 'b', '6-2 6-2'), match(2, 'a', 'b', '6-2 6-2'), match(3, 'a', 'b', '6-2 6-2'), match(4, 'b', 'c', '7-6 7-6')], ['a', 'b', 'c']);
  assert.equal(r.traits.a.id, 'reign');
  assert.equal(r.traits.a.value, 3);
  assert.equal(r.traits.b.id, 'breaker');
  assert.equal(r.traits.c.name, 'The Regular');
});

test('a No. 1 who sat the year out still tops the table', () => {
  const old = { ...match(1, 'c', 'a', '6-0 6-0'), id: 'old', date: new Date(2025, 5, 1) };
  const r = recap([old, match(2, 'a', 'b', '6-4')], ['a', 'b', 'c']);
  assert.equal(r.champion, 'c');
  assert.equal(r.table[0].id, 'c');
  assert.deepEqual(r.ids, ['a', 'b']);
  assert.ok(r.start.a < 1000 && r.stats.a.peak < 1000);
});

test('one lonely session still makes a recap, an empty year does not', () => {
  const r = recap([match(1, 'a', 'b', '6-4')], ['a', 'b']);
  assert.equal(r.sessions.length, 1);
  assert.ok(r.traits.a && r.traits.b);
  assert.equal(recap([], ['a', 'b']), null);
});
