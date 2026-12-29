import { setWinner } from '../lib/score.js';

// Rows are players, columns are sets, like the corner of a broadcast.
export default function Scoreboard({ sets, top, bottom, serving }) {
  const row = (player, mine) => (
    <div className="board-row" style={{ '--own': player?.surface?.court }}>
      <span className="flag" />
      <span className="who">{player?.name}{serving === mine && <i className="serving" />}</span>
      {sets.map((s, i) => (
        <span key={i} className={`games num ${setWinner(s) === mine ? 'won' : ''}`}>{mine === 'p1' ? s.p1Score : s.p2Score}</span>
      ))}
    </div>
  );
  const spoken = sets.map((s) => `${s.p1Score} ${s.p2Score}`).join(', ');
  return (
    <div className="board" role="img" aria-label={`${top?.name} against ${bottom?.name}: ${spoken}`}>
      {row(top, 'p1')}{row(bottom, 'p2')}
    </div>
  );
}
