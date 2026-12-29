// The rivalry engine. Every number in the app is derived from confirmed
// sessions, so ratings, reigns, streaks and medals can never disagree.
import { setWinner, flipSet, scoreSession } from './score.js';

export const BASE_RATING = 1000;

const toTime = (d) => (d instanceof Date ? d.getTime() : new Date(d).getTime());

export function buildTimeline(matches, playerIds) {
  const known = new Set(playerIds);
  const confirmed = matches
    .filter((m) => m.status === 'confirmed' && known.has(m.player1Id) && known.has(m.player2Id))
    .sort((a, b) => toTime(a.date) - toTime(b.date) || (a.id < b.id ? -1 : 1));

  const ratings = Object.fromEntries(playerIds.map((id) => [id, BASE_RATING]));
  let leader = null;

  const sessions = confirmed.map((m, index) => {
    const before = { ...ratings };
    const previousLeader = leader;
    for (const id of [m.player1Id, m.player2Id]) {
      ratings[id] += m.ratingChanges?.[id] || 0;
    }
    const top = Math.max(...Object.values(ratings));
    // A tie never dethrones: you have to go past the leader.
    if (!leader || ratings[leader] < top) {
      const contenders = playerIds.filter((id) => ratings[id] === top);
      leader = contenders.length === 1 ? contenders[0] : leader && ratings[leader] === top ? leader : null;
    }
    return {
      id: m.id,
      index,
      date: m.date,
      p1: m.player1Id,
      p2: m.player2Id,
      sets: m.sets || [],
      winnerId: m.sessionWinner || null,
      changes: m.ratingChanges || {},
      tournamentId: m.tournamentId || null,
      note: m.note || '',
      reactions: m.reactions || {},
      before,
      after: { ...ratings },
      leader,
      previousLeader,
      tookOver: leader !== previousLeader && leader !== null,
    };
  });

  return { sessions, ratings: { ...ratings }, leader, reigns: buildReigns(sessions), playerIds };
}

const plays = (s, id) => s.p1 === id || s.p2 === id;

// A reign is measured in sessions the leader played while holding No. 1.
export function buildReigns(sessions) {
  const reigns = [];
  for (const s of sessions) {
    if (!s.leader) continue;
    let current = reigns[reigns.length - 1];
    if (!current || current.playerId !== s.leader || s.tookOver) {
      current = { playerId: s.leader, from: s.index, to: s.index, length: 0, startDate: s.date };
      reigns.push(current);
    }
    current.to = s.index;
    current.endDate = s.date;
    if (plays(s, s.leader)) current.length += 1;
  }
  return reigns.map((r, i) => ({ ...r, active: i === reigns.length - 1 }));
}

// A session seen from one player's side of the net.
export function fromSide(session, playerId) {
  const isP1 = session.p1 === playerId;
  const sets = isP1 ? session.sets : session.sets.map(flipSet);
  const setsWon = sets.filter((s) => setWinner(s) === 'p1').length;
  const setsLost = sets.filter((s) => setWinner(s) === 'p2').length;
  return {
    ...session,
    sets,
    setsWon,
    setsLost,
    opponentId: isP1 ? session.p2 : session.p1,
    change: session.changes[playerId] || 0,
    outcome: !session.winnerId ? 'draw' : session.winnerId === playerId ? 'win' : 'loss',
  };
}

export const sessionsOf = (sessions, playerId) =>
  sessions.filter((s) => plays(s, playerId)).map((s) => fromSide(s, playerId));

const firstSetLost = (s) => s.sets.length > 1 && setWinner(s.sets[0]) === 'p2';
const isSweep = (s) => s.setsWon >= 2 && s.setsLost === 0;
const isDecider = (s) => {
  const done = s.sets.filter(setWinner);
  if (done.length < 3 || s.outcome === 'draw') return false;
  const early = done.slice(0, -1);
  const won = early.filter((x) => setWinner(x) === 'p1').length;
  return won * 2 === early.length;
};
const countSets = (s, test) => s.sets.filter(test).length;
const bagelWon = (x) => x.p1Score === 6 && x.p2Score === 0;
const bagelLost = (x) => x.p1Score === 0 && x.p2Score === 6;
const breakerWon = (x) => x.p1Score === 7 && x.p2Score === 6;
const breakerLost = (x) => x.p1Score === 6 && x.p2Score === 7;

function longestRun(list, test) {
  let best = 0;
  let run = 0;
  for (const item of list) {
    run = test(item) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { best, current: run };
}

export function playerStats(timeline, playerId) {
  const mine = sessionsOf(timeline.sessions, playerId);
  const sum = (fn) => mine.reduce((n, s) => n + fn(s), 0);
  const allSets = mine.flatMap((s) => s.sets.filter(setWinner));
  const reigns = timeline.reigns.filter((r) => r.playerId === playerId);
  const current = timeline.reigns.find((r) => r.active && r.playerId === playerId);
  const won = mine.filter((s) => s.outcome === 'win').length;
  const lost = mine.filter((s) => s.outcome === 'loss').length;
  const byChange = [...mine].sort((a, b) => b.change - a.change);
  return {
    playerId,
    rating: timeline.ratings[playerId] ?? BASE_RATING,
    peak: mine.reduce((n, s) => Math.max(n, s.after[playerId]), BASE_RATING),
    low: mine.reduce((n, s) => Math.min(n, s.after[playerId]), BASE_RATING),
    lastChange: mine.length ? mine[mine.length - 1].change : 0,
    played: mine.length,
    won,
    lost,
    drawn: mine.length - won - lost,
    setsWon: sum((s) => s.setsWon),
    setsLost: sum((s) => s.setsLost),
    gamesWon: sum((s) => s.sets.reduce((n, x) => n + x.p1Score, 0)),
    gamesLost: sum((s) => s.sets.reduce((n, x) => n + x.p2Score, 0)),
    bagels: sum((s) => countSets(s, bagelWon)),
    bagelsTaken: sum((s) => countSets(s, bagelLost)),
    breakersWon: sum((s) => countSets(s, breakerWon)),
    breakersLost: sum((s) => countSets(s, breakerLost)),
    sweeps: mine.filter(isSweep).length,
    comebacks: mine.filter((s) => s.outcome === 'win' && firstSetLost(s)).length,
    decidersWon: mine.filter((s) => isDecider(s) && s.outcome === 'win').length,
    decidersLost: mine.filter((s) => isDecider(s) && s.outcome === 'loss').length,
    winStreak: longestRun(mine, (s) => s.outcome === 'win'),
    unbeaten: longestRun(mine, (s) => s.outcome !== 'loss'),
    setStreak: longestRun(allSets, (x) => setWinner(x) === 'p1'),
    sessionsAtTop: reigns.reduce((n, r) => n + r.length, 0),
    longestReign: reigns.reduce((n, r) => Math.max(n, r.length), 0),
    currentReign: current ? current.length : 0,
    timesTaken: reigns.length,
    bestSession: byChange[0]?.change > 0 ? byChange[0] : null,
    worstSession: byChange.at(-1)?.change < 0 ? byChange.at(-1) : null,
    form: mine.slice(-5).map((s) => s.outcome),
  };
}

// --- Medals --------------------------------------------------------------
// Each medal is a running total over a player's sessions. A tier is earned at
// the first session where the total reaches it.
const running = (fn) => (mine) => {
  let total = 0;
  return mine.map((s) => (total += fn(s)));
};

export const MEDALS = [
  { id: 'opener', name: 'Off the mark', about: 'Win a session', unit: 'wins', tiers: [1, 10, 25, 50], track: running((s) => (s.outcome === 'win' ? 1 : 0)) },
  { id: 'reign', name: 'Squatter’s rights', about: 'Hold No. 1 for sessions in a row', unit: 'in a row', tiers: [3, 5, 10, 20],
    track: (mine, id) => { let run = 0; let best = 0; return mine.map((s) => { run = s.leader === id ? run + 1 : 0; return (best = Math.max(best, run)); }); } },
  { id: 'coup', name: 'Coup', about: 'Take No. 1 off someone', unit: 'takeovers', tiers: [1, 3, 5, 10], track: (mine, id) => running((s) => (s.tookOver && s.leader === id && s.previousLeader ? 1 : 0))(mine) },
  { id: 'streak', name: 'On a heater', about: 'Win sessions in a row', unit: 'in a row', tiers: [2, 3, 5, 8],
    track: (mine) => { let run = 0; let best = 0; return mine.map((s) => { run = s.outcome === 'win' ? run + 1 : 0; return (best = Math.max(best, run)); }); } },
  { id: 'bagel', name: 'Bakery', about: 'Win sets 6-0', unit: 'bagels', tiers: [1, 3, 5, 10], track: running((s) => countSets(s, bagelWon)) },
  { id: 'sweep', name: 'Clean sweep', about: 'Win two or more sets, drop none', unit: 'sweeps', tiers: [1, 3, 5, 10], track: running((s) => (isSweep(s) ? 1 : 0)) },
  { id: 'breaker', name: 'Ice veins', about: 'Win tiebreak sets', unit: 'tiebreaks', tiers: [1, 3, 5, 10], track: running((s) => countSets(s, breakerWon)) },
  { id: 'comeback', name: 'Never dead', about: 'Lose the first set, win the session', unit: 'comebacks', tiers: [1, 3, 5, 10], track: running((s) => (s.outcome === 'win' && firstSetLost(s) ? 1 : 0)) },
  { id: 'decider', name: 'Last word', about: 'Win a deciding set', unit: 'deciders', tiers: [1, 3, 5, 10], track: running((s) => (isDecider(s) && s.outcome === 'win' ? 1 : 0)) },
  { id: 'haul', name: 'Daylight robbery', about: 'Gain 50 points in one session', unit: 'hauls', tiers: [1, 3, 5, 10], track: running((s) => (s.change >= 50 ? 1 : 0)) },
  { id: 'summit', name: 'Thin air', about: 'Climb to a rating', unit: 'peak', tiers: [1050, 1100, 1150, 1200],
    track: (mine, id) => { let best = BASE_RATING; return mine.map((s) => (best = Math.max(best, s.after[id]))); } },
  { id: 'iron', name: 'Regular', about: 'Play sessions', unit: 'played', tiers: [10, 25, 50, 100], track: running(() => 1) },
];

export function playerMedals(timeline, playerId) {
  const mine = sessionsOf(timeline.sessions, playerId);
  return MEDALS.map(({ track, ...medal }) => {
    const totals = track(mine, playerId);
    const value = totals.at(-1) ?? 0;
    const earned = medal.tiers
      .map((tier) => totals.findIndex((t) => t >= tier))
      .filter((i) => i >= 0)
      .map((i) => mine[i]);
    return { ...medal, value, level: earned.length, earnedIn: earned.map((s) => s.id), latest: earned.at(-1) || null, next: medal.tiers[earned.length] ?? null };
  });
}

export function medalsFromSession(timeline, playerId, sessionId) {
  return playerMedals(timeline, playerId).filter((m) => m.earnedIn.includes(sessionId));
}

// --- What it takes --------------------------------------------------------
const OUTCOMES = [
  [[7, 6]], [[6, 4]], [[7, 6], [7, 6]], [[6, 3]], [[6, 4], [6, 4]], [[6, 3], [6, 3]], [[6, 1], [6, 1]],
  [[6, 3], [6, 3], [6, 3]], [[6, 1], [6, 1], [6, 1]], [[6, 1], [6, 1], [6, 1], [6, 1]],
].map((sets) => {
  const s = sets.map(([p1Score, p2Score]) => ({ p1Score, p2Score }));
  return { sets: s, gain: scoreSession(s).p1Change };
}).sort((a, b) => a.gain - b.gain || a.sets.length - b.sets.length);

// What `chaser` needs against `leader` to go past them.
export function whatItTakes(ratings, chaser, leader) {
  const gap = (ratings[leader] ?? BASE_RATING) - (ratings[chaser] ?? BASE_RATING);
  const need = Math.floor(gap / 2) + 1;
  const option = OUTCOMES.find((o) => o.gain >= need) || null;
  return { gap, need, option, anyWin: need <= OUTCOMES[0].gain };
}

// --- Words -----------------------------------------------------------------
export function headline(session, name) {
  const { winnerId } = session;
  if (!winnerId) return session.tookOver ? `A draw, and ${name(session.leader)} is No. 1` : ['Nobody blinked', 'Honours even', 'All square'][session.index % 3];
  const s = fromSide(session, winnerId);
  const w = name(winnerId);
  const l = name(s.opponentId);
  if (session.tournamentId) return `${w} lifts the cup`;
  if (session.tookOver && session.previousLeader) return `${w} takes No. 1`;
  if (s.sets.filter(bagelWon).length >= 2) return `${w} opens a bakery`;
  if (firstSetLost(s)) return `${w} comes back from the dead`;
  if (isDecider(s)) return `${w} wins the decider`;
  if (s.change >= 50) return `${w} runs riot`;
  if (isSweep(s)) return `${w} in straight sets`;
  if (s.sets.some(breakerWon)) return `${w} steals it in a tiebreak`;
  return `${w} beats ${l}`;
}

// --- Season recap ------------------------------------------------------------
// Who each player was this year. A trait only goes to someone who beat everyone
// else at it, and no two players share one.
const TRAITS = [
  { id: 'reign', name: 'The Squatter', min: 3, of: (s) => s.longestReign, say: () => 'sessions in a row at No. 1' },
  { id: 'sweep', name: 'The Steamroller', min: 2, of: (s) => s.sweeps, say: () => 'wins without dropping a set' },
  { id: 'comeback', name: 'The Escape Artist', min: 2, of: (s) => s.comebacks, say: () => 'wins after losing the first set' },
  { id: 'decider', name: 'The Closer', min: 2, of: (s) => s.decidersWon, say: () => 'deciding sets won' },
  { id: 'breaker', name: 'The Glacier', min: 2, of: (s) => s.breakersWon, say: () => 'tiebreaks won' },
  { id: 'bagel', name: 'The Baker', min: 2, of: (s) => s.bagels, say: () => 'sets won 6–0' },
  { id: 'streak', name: 'The Runaway', min: 3, of: (s) => s.winStreak.best, say: () => 'wins in a row' },
  { id: 'coup', name: 'The Usurper', min: 2, of: (s) => s.timesTaken, say: () => 'times on the throne' },
];
export function recapTraits(stats) {
  const ids = Object.keys(stats);
  const claims = [];
  TRAITS.forEach((t, order) => ids.forEach((id) => {
    const value = t.of(stats[id]);
    const rival = Math.max(0, ...ids.filter((x) => x !== id).map((x) => t.of(stats[x])));
    if (value >= t.min && value > rival) claims.push({ id, order, edge: (value + 1) / (rival + 1), trait: { id: t.id, name: t.name, value, line: t.say() } });
  }));
  claims.sort((a, b) => b.edge - a.edge || a.order - b.order);
  const out = {};
  for (const c of claims) if (!out[c.id] && !Object.values(out).some((t) => t.id === c.trait.id)) out[c.id] = c.trait;
  for (const id of ids) out[id] ||= { id: 'iron', name: 'The Regular', value: stats[id].played, line: stats[id].played === 1 ? 'session, turned up' : 'sessions, always turned up' };
  return out;
}

export function buildRecap(timeline, year) {
  const sessions = timeline.sessions.filter((s) => new Date(s.date).getFullYear() === year);
  if (!sessions.length) return null;
  const ids = timeline.playerIds.filter((id) => sessions.some((s) => plays(s, id)));
  const reigns = buildReigns(sessions.map((s, i) => ({ ...s, index: i, tookOver: i > 0 && s.tookOver })));
  const months = Array.from({ length: 12 }, (_, m) => sessions.filter((s) => new Date(s.date).getMonth() === m).length);
  const swing = (s) => Math.max(...Object.values(s.changes).map(Math.abs));
  const games = (s) => s.sets.reduce((n, x) => n + x.p1Score + x.p2Score, 0);
  const margin = (s) => Math.abs(s.sets.reduce((n, x) => n + x.p1Score - x.p2Score, 0));
  const tight = [...sessions].sort((a, b) => margin(a) - margin(b) || games(b) - games(a))[0];
  const mini = { sessions, reigns, ratings: sessions.at(-1).after, playerIds: ids };
  const start = sessions[0].before;
  const stats = Object.fromEntries(ids.map((id) => [id, { ...playerStats(mini, id), peak: Math.max(start[id], ...sessions.map((s) => s.after[id])) }]));
  const tally = new Map();
  for (const x of sessions.flatMap((s) => s.sets).filter(setWinner)) {
    const key = [x.p1Score, x.p2Score].sort((a, b) => b - a).join('–');
    tally.set(key, (tally.get(key) || 0) + 1);
  }
  const champion = sessions.at(-1).leader;
  const favourite = [...tally].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return {
    year,
    sessions,
    ids,
    months,
    busiest: months.indexOf(Math.max(...months)),
    sets: sessions.reduce((n, s) => n + s.sets.length, 0),
    games: sessions.reduce((n, s) => n + games(s), 0),
    takeovers: sessions.filter((s) => s.tookOver && s.previousLeader).length,
    longestReign: [...reigns].sort((a, b) => b.length - a.length)[0] || null,
    biggest: [...sessions].filter((s) => s.winnerId).sort((a, b) => swing(b) - swing(a))[0] || null,
    tightest: tight,
    margin: margin(tight),
    favourite: favourite ? { score: favourite[0], times: favourite[1] } : null,
    bagels: ids.reduce((n, id) => n + stats[id].bagels, 0),
    stats,
    traits: recapTraits(stats),
    start,
    champion,
    // Includes a No. 1 who sat the whole year out and still wasn't caught.
    table: [...new Set([...ids, champion].filter(Boolean))].map((id) => ({ id, rating: sessions.at(-1).after[id] })).sort((a, b) => b.rating - a.rating || (b.id === champion) - (a.id === champion)),
  };
}
