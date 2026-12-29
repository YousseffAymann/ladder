import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CountUp, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { buildRecap, fromSide } from '../lib/engine.js';
import { count, longDay, signed } from '../lib/people.js';
import { buzz, play } from '../lib/feel.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function RecapPage() {
  const year = Number(useParams().year);
  const { timeline, byId, me } = useLeague();
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const recap = useMemo(() => buildRecap(timeline, year), [timeline, year]);
  const pages = useMemo(() => (recap ? makePages(recap, byId, me) : []), [recap, byId, me]);
  const last = pages.length - 1;
  const close = () => navigate('/');
  const step = (d) => { const next = Math.max(0, Math.min(last, at + d)); if (next !== at) { buzz('tap'); play.hit(0.3 + next / 14); setAt(next); } };
  useEffect(() => {
    const key = (e) => { if (e.key === 'ArrowRight') setAt((v) => Math.min(last, v + 1)); if (e.key === 'ArrowLeft') setAt((v) => Math.max(0, v - 1)); if (e.key === 'Escape') navigate('/'); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [last, navigate]);
  if (!recap) return <div className="sheet" style={{ margin: 0 }}><div className="card empty"><h2>No sessions in {year}</h2><Button onClick={close}>Go to the ladder</Button></div></div>;
  const page = pages[Math.min(at, last)];
  return (
    <div className="story on-court" style={{ background: page.color }} onClick={(e) => { if (!e.target.closest('button, a')) step(e.clientX < window.innerWidth * 0.3 ? -1 : 1); }}>
      <div className="inside">
        <div className="story-bars" aria-hidden="true">{pages.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>
        <div className="bar"><b>{year}</b><Tap><button className="round" style={{ marginRight: -12 }} aria-label="Close" onClick={close}><X /></button></Tap></div>
        <motion.div key={at} className="body" aria-live="polite" initial={{ opacity: 0, x: 34 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>{page.body}</motion.div>
        <div className="row"><Button look="glass" quiet disabled={at === 0} onClick={() => step(-1)}>Back</Button><span className="grow" /><Button look="white" quiet onClick={() => (at === last ? close() : step(1))}>{at === last ? 'Done' : 'Next'}</Button></div>
      </div>
    </div>
  );
}

function makePages(r, byId, me) {
  const name = (id) => byId[id]?.name || 'Player';
  const court = (id) => byId[id]?.surface.court || '#2459C9';
  const meId = me && r.ids.includes(me.id) ? me.id : r.ids[0];
  const max = Math.max(...r.months);
  const top = [...r.ids].sort((a, b) => r.stats[b].won - r.stats[a].won);
  const title = (t) => <h1 className="display" style={{ fontSize: 'clamp(2rem, 9.5vw, 2.75rem)' }}>{t}</h1>;
  const board = (s, id) => { const v = fromSide(s, id); return <><Scoreboard sets={v.sets} top={byId[id]} bottom={byId[v.opponentId]} /><p>{longDay(s.date)}</p></>; };
  const pages = [
    { color: byId[meId].surface.deep, body: <><div className="big num"><CountUp from={0} value={r.sessions.length} /></div>{title(r.sessions.length === 1 ? 'session on court' : 'sessions on court')}<p>{count(r.sets, 'set')} and {r.games} games.</p></> },
    { color: '#0F6E78', body: <>{title(`${MONTHS[r.busiest]} was the big one`)}<div className="columns" role="img" aria-label={r.months.map((n, i) => `${MONTHS[i]} ${n}`).join(', ')}>{r.months.map((n, i) => <div key={MONTHS[i]}><span className="num">{n || ''}</span><i style={{ height: `${(n / max) * 72}%`, minHeight: n ? 6 : 2, opacity: i === r.busiest ? 1 : 0.5 }} /><span>{MONTHS[i][0]}</span></div>)}</div><p>{count(max, 'session')} in one month.</p></> },
  ];
  if (r.biggest) pages.push({ color: court(r.biggest.winnerId), body: <><div className="big num">{signed(r.biggest.changes[r.biggest.winnerId])}</div>{title(`${name(r.biggest.winnerId)} landed the biggest hit`)}{board(r.biggest, r.biggest.winnerId)}</> });
  pages.push({ color: '#5F3DB0', body: <>{title('The closest of them all')}{board(r.tightest, meId)}</> });
  if (r.longestReign) pages.push({ color: court(r.longestReign.playerId), body: <><div className="big num"><CountUp from={0} value={r.longestReign.length} /></div>{title(`${r.longestReign.length === 1 ? 'session' : 'sessions in a row'} at No. 1`)}<p>{name(r.longestReign.playerId)} had the longest reign. No. 1 changed hands {count(r.takeovers, 'time')}.</p></> });
  pages.push({ color: court(top[0]), body: <>{title(r.stats[top[0]].won === r.stats[top[1]]?.won ? 'Level on wins' : `${name(top[0])} won the most`)}<div className="stack">{top.map((id) => <div key={id} className="row"><Avatar player={byId[id]} size={46} /><b className="grow">{name(id)}</b><b className="num" style={{ fontSize: '2.25rem' }}>{r.stats[id].won}</b></div>)}</div>{r.stats[top[0]].drawn > 0 && <p>And {r.stats[top[0]].drawn} drawn.</p>}</> });
  if (r.champion) pages.push({ color: court(r.champion), body: <><Avatar player={byId[r.champion]} size={120} />{title(`${name(r.champion)} ends ${r.year} as No. 1`)}<p>{r.ids.map((id) => `${name(id)} ${r.sessions.at(-1).after[id]}`).join(', ')}. See you on court.</p></> });
  return pages;
}
