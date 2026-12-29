import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CourtLines, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { fromSide, headline, medalsFromSession } from '../lib/engine.js';
import { getSetRatingChange } from '../utils/ranking.js';
import { setWinner } from '../lib/score.js';
import { friendlyError, longDay, signed } from '../lib/people.js';
import { useCourt } from '../lib/useCourt.js';

const FACES = ['🔥', '😂', '😤', '🥯', '🍀', '👏'];

export default function SessionPage() {
  const { id } = useParams();
  const { timeline, byId, me, react } = useLeague();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const session = timeline.sessions.find((s) => s.id === id);
  useCourt(byId[session?.leader || timeline.leader]);
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/sessions'));
  if (!session) return <div className="sheet" style={{ margin: 0 }}><div className="card empty"><h2>That session isn’t here</h2><p>It may have been withdrawn.</p><Button onClick={() => navigate('/sessions')}>See all sessions</Button></div></div>;
  const name = (pid) => byId[pid]?.name || 'Player';
  const top = session.winnerId || session.p1;
  const s = fromSide(session, top);
  const change = session.changes[top] || 0;
  const cup = !!session.tournamentId;
  const lines = cup ? [] : s.sets.filter(setWinner).map((x) => {
    const won = setWinner(x) === 'p1';
    const { points } = getSetRatingChange(Math.max(x.p1Score, x.p2Score), Math.min(x.p1Score, x.p2Score));
    return { label: `${x.p1Score}–${x.p2Score}`, value: won ? points : -points };
  });
  if (!cup && s.winnerId) lines.push({ label: 'Won the session', value: 10 });
  if (cup) lines.push({ label: 'Won the cup', value: change });
  const medals = [session.p1, session.p2].flatMap((p) => medalsFromSession(timeline, p, session.id).map((m) => ({ ...m, who: p })));
  const pick = async (face) => { setError(''); try { await react(session.id, session.reactions[me.id] === face ? '' : face); } catch (e) { setError(friendlyError(e)); } };
  return (
    <>
      <header className="court on-court"><CourtLines />
        <div className="bar"><Tap><button className="round" style={{ marginLeft: -12 }} aria-label="Back" onClick={back}><ChevronLeft /></button></Tap></div>
        <h1 className="display page-title">{headline(session, name)}</h1><p className="soft" style={{ marginBottom: 18 }}>{longDay(session.date)}</p>
        <Scoreboard sets={s.sets} top={byId[top]} bottom={byId[s.opponentId]} />
      </header>
      <div className="sheet">
        {session.note && <p className="card">“{session.note}” <span className="soft">{name(session.p1)}</span></p>}
        <section><h2>Points</h2><div className="card stack">
          {lines.map((l, i) => <div key={i} className="between"><span className="num">{l.label}</span><b className={`num ${l.value > 0 ? 'good' : 'bad'}`}>{signed(l.value)}</b></div>)}
          <div className="between" style={{ borderTop: '2px solid var(--line)', paddingTop: 12 }}><b>{name(top)}</b><b className="num">{session.before[top]} to {session.after[top]}</b></div>
          <div className="between"><b>{name(s.opponentId)}</b><b className="num">{session.before[s.opponentId]} to {session.after[s.opponentId]}</b></div>
        </div></section>
        {medals.length > 0 && <section><h2>Medals earned</h2><div className="card stack">{medals.map((m) => <div key={m.id + m.who} className="row"><Avatar player={byId[m.who]} size={34} /><span><b>{m.name}</b> <span className="soft">{m.about}</span></span></div>)}</div></section>}
        {me && <section><h2>Reactions</h2><div className="card stack">
          <div className="between">{FACES.map((f) => <Tap key={f}><button className="round" style={{ fontSize: '1.625rem', background: session.reactions[me.id] === f ? 'var(--ball)' : 'transparent' }} aria-pressed={session.reactions[me.id] === f} aria-label={`React ${f}`} onClick={() => pick(f)}>{f}</button></Tap>)}</div>
          {Object.entries(session.reactions).filter(([p, f]) => f && p !== me.id && byId[p]).map(([p, f]) => <p key={p}>{name(p)} reacted {f}</p>)}
          {error && <p className="notice error" role="alert">{error}</p>}
        </div></section>}
      </div>
    </>
  );
}
