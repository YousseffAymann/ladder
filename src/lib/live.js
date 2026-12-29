// Point-by-point scoring for a live session. Pure and undoable: the whole
// state is replayed from the list of points, so undo is always exact.
const other = (p) => (p === 'me' ? 'them' : 'me');

export const newLive = (opponentId, server = 'me') => ({ opponentId, server, points: [], startedAt: Date.now() });

export function playLive({ points, server }) {
  let serving = server;
  let game = { me: 0, them: 0 };
  let set = { me: 0, them: 0 };
  const sets = [];
  let breaker = false;
  let breakerFirst = null;
  let event = null;

  const closeSet = (w) => {
    sets.push({ p1Score: set.me, p2Score: set.them });
    set = { me: 0, them: 0 };
    event = { type: 'set', winner: w };
  };

  for (const p of points) {
    event = { type: 'point', winner: p };
    game[p] += 1;
    const lead = game[p] - game[other(p)];
    if (breaker) {
      if (game[p] >= 7 && lead >= 2) {
        set[p] += 1;
        serving = other(breakerFirst);
        breaker = false;
        game = { me: 0, them: 0 };
        closeSet(p);
      } else if ((game.me + game.them) % 2 === 1) {
        serving = other(serving);
      }
      continue;
    }
    if (game[p] >= 4 && lead >= 2) {
      set[p] += 1;
      game = { me: 0, them: 0 };
      serving = other(serving);
      event = { type: 'game', winner: p };
      const setLead = set[p] - set[other(p)];
      if ((set[p] === 6 && setLead >= 2) || set[p] === 7) closeSet(p);
      else if (set.me === 6 && set.them === 6) {
        breaker = true;
        breakerFirst = serving;
      }
    }
  }
  return { serving, game, set, sets, breaker, event, call: callScore(game, breaker) };
}

const NAMES = ['0', '15', '30', '40'];
export function callScore(game, breaker) {
  if (breaker) return { me: String(game.me), them: String(game.them) };
  if (game.me >= 3 && game.them >= 3) {
    if (game.me === game.them) return { me: '40', them: '40', deuce: true };
    return game.me > game.them ? { me: 'Ad', them: '40' } : { me: '40', them: 'Ad' };
  }
  return { me: NAMES[game.me], them: NAMES[game.them] };
}

// Sets to send for confirmation. An unfinished set counts only if games were played.
export function liveToSets(live) {
  const { sets, set } = playLive(live);
  const open = set.me + set.them > 0 ? [{ p1Score: set.me, p2Score: set.them }] : [];
  return [...sets, ...open];
}
