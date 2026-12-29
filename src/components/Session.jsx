import { Link } from 'react-router-dom';
import { Crown, Trophy } from 'lucide-react';
import Scoreboard from './Scoreboard.jsx';
import { headline } from '../lib/engine.js';
import { day, signed } from '../lib/people.js';
import { useLeague } from '../data/LeagueContext.jsx';

export function SessionCard({ session }) {
  const { byId, cups } = useLeague();
  const name = (id) => byId[id]?.name || 'Player';
  const top = session.winnerId || session.p1;
  const cup = session.tournamentId && cups.find((c) => c.id === session.tournamentId);
  const sets = top === session.p1 ? session.sets : session.sets.map((s) => ({ ...s, p1Score: s.p2Score, p2Score: s.p1Score }));
  const reactions = Object.values(session.reactions);
  return (
    <Link to={`/session/${session.id}`} className="card session">
      <div className="between"><h2>{headline(session, name)}</h2><span className="small soft" style={{ whiteSpace: 'nowrap' }}>{day(session.date)}</span></div>
      <Scoreboard sets={sets} top={byId[top]} bottom={byId[top === session.p1 ? session.p2 : session.p1]} />
      <div className="row small" style={{ flexWrap: 'wrap' }}>
        <span className="chip num">{name(top)} {signed(session.changes[top] || 0)}</span>
        {session.tookOver && session.previousLeader && <span className="chip lead"><Crown size={14} /> New No. 1</span>}
        {cup && <span className="chip"><Trophy size={14} /> {cup.name}</span>}
        {reactions.length > 0 && <span aria-label="Reactions">{reactions.join(' ')}</span>}
      </div>
    </Link>
  );
}
