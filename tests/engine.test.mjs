import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, playerStats, playerMedals, whatItTakes, buildRecap, headline, fromSide } from '../src/lib/engine.js';
import { scoreSession } from '../src/lib/score.js';
import { newLive, playLive, liveToSets } from '../src/lib/live.js';

const sets = (str) => str.split(' ').map((x) => { const [a, b] = x.split('-').map(Number); return { p1Score: a, p2Score: b, completed: true }; });
const match = (day, p1, p2, str, extra = {}) => {
  const r = scoreSession(sets(str), !!extra.tournamentId);
  return { id: `m${day}`, date: new Date(2026, 0, day), player1Id: p1, player2Id: p2, sets: sets(str), status: 'confirmed',
    sessionWinner: r.sessionWinner === 'p1' ? p1 : r.sessionWinner === 'p2' ? p2 : null,
    ratingChanges: { [p1]: r.p1Change, [p2]: r.p2Change }, ...extra };
};

test('rating points match the original rules', () => {
  assert.equal(scoreSession(sets('6-0 6-4 6-7')).p1Change, 39);
  assert.equal(scoreSession(sets('3-6 7-6')).p1Change, -10);
  assert.equal(scoreSession(sets('6-2 6-2 6-4')).p1Change, 58);
  assert.equal(scoreSession(sets('6-4 6-4'), true).p1Change, 50);
});

test('reigns count sessions, and a tie does not dethrone', () => {
  const t = buildTimeline([match(1, 'a', 'b', '6-4'), match(2, 'b', 'a', '6-4'), match(3, 'b', 'a', '6-4'), match(4, 'a', 'b', '6-0 6-0')], ['a', 'b']);
  assert.deepEqual(t.sessions.map((s) => s.leader), ['a', 'a', 'b', 'a']);
  assert.deepEqual(t.reigns.map((r) => [r.playerId, r.length]), [['a', 2], ['b', 1], ['a', 1]]);
  assert.equal(playerStats(t, 'a').longestReign, 2);
  assert.equal(playerStats(t, 'a').currentReign, 1);
});

test('a leader who sits out does not collect sessions', () => {
  const t = buildTimeline([match(1, 'a', 'b', '6-0 6-0 6-0'), match(2, 'b', 'c', '6-4'), match(3, 'c', 'b', '6-4')], ['a', 'b', 'c']);
  assert.equal(playerStats(t, 'a').longestReign, 1);
});

test('unconfirmed sessions and unknown players are ignored', () => {
  const t = buildTimeline([match(1, 'a', 'b', '6-4'), match(2, 'a', 'b', '6-4', { status: 'disputed' }), match(3, 'a', 'ghost', '6-0')], ['a', 'b']);
  assert.equal(t.sessions.length, 1);
});

test('no sessions yet', () => {
  const t = buildTimeline([], ['a', 'b']);
  assert.equal(t.leader, null);
  assert.equal(playerStats(t, 'a').played, 0);
  assert.equal(playerMedals(t, 'a').every((m) => m.level === 0), true);
  assert.equal(buildRecap(t, 2026), null);
});

test('stats read correctly from either side of the net', () => {
  const t = buildTimeline([match(1, 'b', 'a', '6-7 6-0 6-3')], ['a', 'b']);
  const a = playerStats(t, 'a'); const b = playerStats(t, 'b');
  assert.equal(a.breakersWon, 1); assert.equal(b.breakersLost, 1);
  assert.equal(b.bagels, 1); assert.equal(a.bagelsTaken, 1);
  assert.equal(b.comebacks, 1); assert.equal(b.decidersWon, 1); assert.equal(a.decidersLost, 1);
  assert.equal(a.gamesWon, 10); assert.equal(a.gamesLost, 18);
  assert.equal(fromSide(t.sessions[0], 'a').sets[0].p1Score, 7);
  assert.ok(headline(t.sessions[0], (x) => x).length > 0);
});

test('what it takes is enough, and one point less is not', () => {
  for (let gap = 0; gap <= 150; gap += 1) {
    const { need, option } = whatItTakes({ a: 1000 + gap, b: 1000 }, 'b', 'a');
    assert.ok(1000 + need > 1000 + gap - need);
    assert.ok(1000 + need - 1 <= 1000 + gap - (need - 1));
    assert.ok(!option || option.gain >= need);
  }
});

const pts = (s) => [...s].map((c) => (c === 'm' ? 'me' : 'them'));
const gameTo = (c) => c.repeat(4);
test('live: deuce, advantage, set, tiebreak and serve', () => {
  const live = newLive('x', 'me');
  live.points = pts('mmmttt');
  assert.equal(playLive(live).call.deuce, true);
  live.points = pts('mmmtttt');
  assert.deepEqual(playLive(live).call, { me: '40', them: 'Ad' });
  live.points = pts('mmmttttt');
  assert.equal(playLive(live).set.them, 1);
  assert.equal(playLive(live).serving, 'them');
  live.points = pts(gameTo('m').repeat(6));
  assert.deepEqual(liveToSets(live), [{ p1Score: 6, p2Score: 0 }]);
  const six = (gameTo('m') + gameTo('t')).repeat(6);
  live.points = pts(six);
  assert.equal(playLive(live).breaker, true);
  assert.equal(playLive(live).serving, 'me');
  live.points = pts(six + 'm');
  assert.equal(playLive(live).serving, 'them');
  live.points = pts(six + 'mm');
  assert.equal(playLive(live).serving, 'them');
  live.points = pts(six + 'mmm');
  assert.equal(playLive(live).serving, 'me');
  live.points = pts(six + 'm'.repeat(6) + 't'.repeat(6) + 'mm');
  assert.deepEqual(playLive(live).sets, [{ p1Score: 7, p2Score: 6 }]);
  assert.equal(playLive(live).serving, 'them');
  const seven5 = (gameTo('m') + gameTo('t')).repeat(5) + gameTo('m').repeat(2);
  live.points = pts(seven5);
  assert.deepEqual(playLive(live).sets, [{ p1Score: 7, p2Score: 5 }]);
});
