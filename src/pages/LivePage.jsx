import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Undo2, X } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Button, Sheet, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { liveToSets, newLive, playLive } from '../lib/live.js';
import { loadLive, saveLive } from '../lib/store.js';
import { buzz, isIOS, play } from '../lib/feel.js';

export default function LivePage() {
  const { players, me, byId } = useLeague();
  const navigate = useNavigate();
  const rivals = players.filter((p) => p.id !== me?.id);
  const [live, setLive] = useState(loadLive);
  const [ending, setEnding] = useState(false);
  const [ripples, setRipples] = useState([]);
  const nextRipple = useRef(0);
  const rival = byId[live?.opponentId];
  const on = !!live && !!rival;

  useEffect(() => { saveLive(live); }, [live]);
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock;
    let gone = false;
    const hold = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (gone) l.release(); else lock = l; }).catch(() => {}); };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, [on]);

  if (!me || !rivals.length) return <div className="sheet" style={{ margin: 0 }}><div className="card empty"><h2>No one to play yet</h2><Button onClick={() => navigate('/')}>Go to the ladder</Button></div></div>;
  if (!on) return <Setup rivals={rivals} me={me} onStart={(id, server) => setLive(newLive(id, server))} onClose={() => navigate('/')} />;

  const s = playLive(live);
  const point = (p, e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const id = nextRipple.current; nextRipple.current += 1;
    const x = e.clientX ? e.clientX - box.left : box.width / 2;
    const y = e.clientY ? e.clientY - box.top : box.height / 2;
    setRipples((r) => [...r.slice(-3), { id, p, x, y }]);
    const next = { ...live, points: [...live.points, p] };
    const { event } = playLive(next);
    if (event.type === 'set') { buzz('success'); play.win(); } else if (event.type === 'game') { buzz('hit'); play.hit(1); play.hit(0.7, 0.12); } else { buzz('tap'); play.hit(0.5); }
    setLive(next);
  };
  const undo = () => { if (live.points.length) { play.undo(); buzz('tick'); setLive({ ...live, points: live.points.slice(0, -1) }); } };
  const finish = () => {
    const sets = liveToSets(live);
    navigate('/record', { replace: true, state: { live: { opponentId: live.opponentId, sets, date: live.startedAt, tournamentId: live.tournamentId || null } } });
  };
  const sets = [...s.sets, { p1Score: s.set.me, p2Score: s.set.them }];
  const status = s.breaker ? 'Tiebreak' : s.call.deuce ? 'Deuce' : `Set ${s.sets.length + 1}`;
  const half = (p, player) => (
    <button className="half" style={{ '--own': player.surface.court }} onClick={(e) => point(p, e)} aria-label={`Point to ${player.name}. They have ${s.call[p]}`}>
      <AnimatePresence>{ripples.filter((r) => r.p === p).map((r) => <motion.i key={r.id} className="ripple" style={{ left: r.x, top: r.y, x: '-50%', y: '-50%' }} initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.6 }} onAnimationComplete={() => setRipples((all) => all.filter((x) => x.id !== r.id))} />)}</AnimatePresence>
      <span className="row"><b>{p === 'me' ? 'You' : player.name}</b>{s.serving === p && <span className="serving" aria-label="serving" />}</span>
      <motion.span key={`${s.call[p]}-${s.sets.length}`} className="points num" initial={{ y: 24, scale: 0.86 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }}>{s.call[p]}</motion.span>
      {isIOS && <span className="sr">Tap for a point</span>}
    </button>
  );
  return (
    <div className="live">
      {half('them', rival)}
      <div className="mid">
        <span className="row"><Tap quiet><button className="round" aria-label="Undo last point" disabled={!live.points.length} style={{ opacity: live.points.length ? 1 : 0.35 }} onClick={undo}><Undo2 /></button></Tap><b className="small">{status}</b></span>
        <span className="num" style={{ display: 'flex', gap: 14 }}>{sets.map((x, i) => <span key={i} style={{ display: 'grid', textAlign: 'center', lineHeight: 1.15, fontSize: '1.4375rem', opacity: i === sets.length - 1 ? 1 : 0.6 }}><span>{x.p2Score}</span><span>{x.p1Score}</span></span>)}</span>
        <span className="row" style={{ justifyContent: 'flex-end' }}><Button look="glass slim" onClick={() => setEnding(true)}>Finish</Button></span>
      </div>
      {half('me', me)}
      <Sheet open={ending} onClose={() => setEnding(false)} title="Finish the session?">
        {liveToSets(live).length > 0 ? <><Scoreboard sets={liveToSets(live)} top={me} bottom={rival} /><Button full onClick={finish}>Use this score</Button></> : <p className="soft">No games finished yet, so there’s nothing to record.</p>}
        <Button look="quiet" full onClick={() => { setEnding(false); navigate('/'); }}>Leave it running</Button>
        <Button look="danger" full onClick={() => { saveLive(null); setLive(null); setEnding(false); navigate('/', { replace: true }); }}>Throw it away</Button>
      </Sheet>
    </div>
  );
}

function Setup({ rivals, me, onStart, onClose }) {
  const [rivalId, setRivalId] = useState(rivals[0].id);
  const rival = rivals.find((r) => r.id === rivalId) || rivals[0];
  return (
    <div className="gate on-court">
      <Tap><button className="round" style={{ marginLeft: -12 }} aria-label="Close" onClick={onClose}><X /></button></Tap>
      <h1 className="display" style={{ fontSize: 'clamp(2.5rem, 12vw, 3.25rem)' }}>Who serves first?</h1>
      {rivals.length > 1 && <div className="row" style={{ flexWrap: 'wrap' }}>{rivals.map((r) => <Button key={r.id} look={`slim ${r.id === rival.id ? 'white' : 'glass'}`} aria-pressed={r.id === rival.id} onClick={() => setRivalId(r.id)}>{r.name}</Button>)}</div>}
      <div className="pick">{[['me', me, 'You'], ['them', rival, rival.name]].map(([k, p, l]) => <Tap key={k} full kind="hit"><button style={{ '--own': p.surface.deep }} onClick={() => { play.hit(0.8); onStart(rival.id, k); }}>{l}</button></Tap>)}</div>
      <p>Put the phone by the net post. Tap the half of whoever wins the point. {navigator.wakeLock ? 'The screen stays on, and nothing is lost if you lock it.' : 'Nothing is lost if the screen locks.'}</p>
    </div>
  );
}
