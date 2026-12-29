import { createElement, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Croissant, Crown, Flame, Gem, Hourglass, Mountain, Plus, RotateCcw, Snowflake, Swords, Target, Trophy, Wind } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CourtLines, Sheet, Tap } from '../components/ui.jsx';
import Cup from '../components/Cup.jsx';
import { playerMedals } from '../lib/engine.js';
import { count, day, friendlyError } from '../lib/people.js';
import { useCourt } from '../lib/useCourt.js';

const ICONS = { opener: Target, reign: Crown, coup: Swords, streak: Flame, bagel: Croissant, sweep: Wind, breaker: Snowflake, comeback: RotateCcw, decider: Hourglass, haul: Gem, summit: Mountain, iron: Trophy };
const NAMES = ['Gardenia Open', 'Concorand Garros', 'Winter Classic'];

const MedalIcon = ({ id, size = 32 }) => createElement(ICONS[id], { style: { width: size, height: size } });

export default function HonoursPage() {
  const { timeline, byId, players, me, cups, trophies, createCup, cancelCup } = useLeague();
  const navigate = useNavigate();
  const [who, setWho] = useState(null);
  const [medal, setMedal] = useState(null);
  const [making, setMaking] = useState(false);
  const [error, setError] = useState('');
  useCourt(byId[timeline.leader]);
  const closeMedal = useCallback(() => setMedal(null), []);
  const closeCup = useCallback(() => setMaking(false), []);
  const player = byId[who] || me || players[0];
  const medals = player ? playerMedals(timeline, player.id) : [];
  const active = cups.filter((c) => c.status === 'active');
  const order = me ? [me, ...players.filter((p) => p.id !== me.id)] : players;
  const rivals = players.filter((p) => p.id !== me?.id);
  const open = medals.find((m) => m.id === medal);
  return (
    <>
      <header className="court"><CourtLines /><h1 className="display page-title">Honours</h1><p className="soft">{count(trophies.length, 'cup')} won, {medals.filter((m) => m.level).length} of {medals.length} medals for {player?.id === me?.id ? 'you' : player?.name}</p></header>
      <div className="sheet">
        <section>
          <div className="between"><h2>Cups</h2>{me && rivals.length > 0 && <Button look="slim" onClick={() => setMaking(true)}><Plus />New cup</Button>}</div>
          {error && <p className="notice error" role="alert">{error}</p>}
          {active.map((c) => { const mine = me && c.players?.includes(me.id); const rival = c.players?.find((p) => p !== me?.id && byId[p]); return (
            <div key={c.id} className="card row"><Cup size={64} won={false} /><div className="grow stack tight"><b>{c.name}</b><span className="small soft">Best of {c.format === 'bo5' ? 5 : 3}, 50 points on the line</span>
              {mine && rival && <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}><Button look="slim" onClick={() => navigate('/record', { state: { cup: { tournamentId: c.id, opponentId: rival, sets: [] } } })}>Enter score</Button><Button look="quiet slim" onClick={() => cancelCup(c.id).catch((e) => setError(friendlyError(e)))}>Call off</Button></div>}</div></div>); })}
          {trophies.length > 0 && <div className="records">{trophies.map((t) => <div key={t.id} className="card cup"><Cup own={byId[t.userId]?.surface.court} /><b>{t.tournamentName}</b><span className="small">{byId[t.userId]?.name || 'Player'}, {day(t.dateWon)}</span><span className="small soft num">{t.finalScore}</span></div>)}</div>}
          {!trophies.length && !active.length && <div className="card empty"><Cup won={false} /><p>The cabinet is empty. Start a cup and play for 50 points and a trophy.</p></div>}
        </section>
        <section><h2>Medals</h2>
          {order.length > 1 && <div className="seg">{order.map((p) => <Tap key={p.id}><button aria-pressed={p.id === player.id} onClick={() => setWho(p.id)}>{p.id === me?.id ? 'You' : p.name}</button></Tap>)}</div>}
          <div className="card medals" style={{ '--own': player?.surface.court }}>{medals.map((m) => { return (
            <Tap key={m.id} full><button className="medal" onClick={() => setMedal(m.id)} aria-label={`${m.name}, level ${m.level} of 4`}><span className={`disc3d ${m.level ? '' : 'locked'}`}><MedalIcon id={m.id} /></span><span className="name">{m.name}</span><span className="pips">{m.tiers.map((t, i) => <i key={t} className={i < m.level ? 'on' : ''} />)}</span></button></Tap>); })}</div>
        </section>
      </div>
      <Sheet open={!!open} onClose={closeMedal} title={open?.name || ''}>
        {open && <div className="stack" style={{ '--own': player.surface.court, justifyItems: 'center', textAlign: 'center' }}>
          <span className={`disc3d ${open.level ? '' : 'locked'}`} style={{ width: 128, height: 128 }}><MedalIcon id={open.id} size={56} /></span><p>{open.about}</p>
          {order.map((p) => { const m = playerMedals(timeline, p.id).find((x) => x.id === open.id); return <div key={p.id} className="row" style={{ width: '100%', textAlign: 'left', '--own': p.surface.court }}><Avatar player={p} size={38} /><span className="grow"><b>{p.name}</b><br /><span className="small soft">{m.next ? `Next at ${m.next}` : 'All four levels done'}{m.latest ? `, last earned ${day(m.latest.date)}` : ''}</span></span><b className="num" style={{ fontSize: '1.375rem' }}>{m.value}</b></div>; })}
          {open.latest && <Link className="btn quiet" style={{ width: '100%' }} to={`/session/${open.latest.id}`}>See the session</Link>}
        </div>}
      </Sheet>
      <NewCup key={making ? 'open' : 'shut'} open={making} onClose={closeCup} rivals={rivals} onCreate={createCup} />
    </>
  );
}

function NewCup({ open, onClose, rivals, onCreate }) {
  const [name, setName] = useState(NAMES[0]);
  const [format, setFormat] = useState('bo3');
  const [rival, setRival] = useState(rivals[0]?.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const create = async () => { setBusy(true); try { await onCreate(name.trim(), format, rival); onClose(); } catch (e) { setError(friendlyError(e)); setBusy(false); } };
  return (
    <Sheet open={open} onClose={onClose} title="New cup">
      <div className="row" style={{ flexWrap: 'wrap' }}>{NAMES.map((n) => <Button key={n} look={`slim ${name === n ? '' : 'quiet'}`} aria-pressed={name === n} onClick={() => setName(n)}>{n}</Button>)}</div>
      <label className="field">Name<input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} /></label>
      {rivals.length > 1 && <label className="field">Against<select value={rival} onChange={(e) => setRival(e.target.value)}>{rivals.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      <div className="seg">{[['bo3', 'Best of 3'], ['bo5', 'Best of 5']].map(([v, l]) => <Tap key={v}><button aria-pressed={format === v} onClick={() => setFormat(v)}>{l}</button></Tap>)}</div>
      {error && <p className="notice error" role="alert">{error}</p>}
      <Button full disabled={busy || !name.trim()} onClick={create}>Start the cup</Button>
    </Sheet>
  );
}
