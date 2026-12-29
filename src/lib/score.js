// Tennis scoring rules and rating points. Pure functions, no React.
import { calculateMatchRatings } from '../utils/ranking.js';
import { isValidCompletedSet } from '../utils/validation.js';

export { isValidCompletedSet };

export const TOURNAMENT_POINTS = 50;

// The winner's games follow from the loser's: 6-0..6-4, 7-5, 7-6.
export const winningGames = (loserGames) => (loserGames >= 5 ? 7 : 6);

export function setWinner(set) {
  if (!isValidCompletedSet(set.p1Score, set.p2Score)) return null;
  return set.p1Score > set.p2Score ? 'p1' : 'p2';
}

export function flipSet(set) {
  return { ...set, p1Score: set.p2Score, p2Score: set.p1Score };
}

export function normaliseSets(sets) {
  return sets.map((s) => ({
    p1Score: s.p1Score,
    p2Score: s.p2Score,
    completed: isValidCompletedSet(s.p1Score, s.p2Score),
  }));
}

// Everything a finished session is worth, from player 1's side.
export function scoreSession(sets, isCup = false) {
  const clean = normaliseSets(sets);
  const result = calculateMatchRatings(clean);
  if (!isCup) return { ...result, sets: clean };
  const sign = result.sessionWinner === 'p1' ? 1 : result.sessionWinner === 'p2' ? -1 : 0;
  return {
    ...result,
    sets: clean,
    p1Change: sign * TOURNAMENT_POINTS,
    p2Change: -sign * TOURNAMENT_POINTS,
  };
}

export const formatSets = (sets) => sets.map((s) => `${s.p1Score}-${s.p2Score}`).join('  ');
