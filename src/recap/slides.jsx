import { useContext, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Check, RotateCcw, Share } from 'lucide-react';
import { Avatar, Button, CourtLines, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import MedalIcon from '../components/MedalIcon.jsx';
import { fromSide } from '../lib/engine.js';
import { count, day, longDay, signed, times as often } from '../lib/people.js';
import { buzz, play } from '../lib/feel.js';
import { Stage, steady, useBeats } from './stage.js';
import { posterBlob } from './poster.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const Ball = ({ className = '', style }) => <i className={`rc-ball ${className}`} style={style} aria-hidden="true"><i /></i>;

// Words land one at a time, stretching out as they rise.
function Say({ children, delay = 0, size = '' }) {
  const words = String(children).split(' ');
  return <h1 className={`display rc-say ${size}`} aria-label={children}>{words.map((w, i) => <span key={`${w}${i}`} aria-hidden="true"><span style={{ animationDelay: `${delay + i * 70}ms` }}>{w}</span>{' '}</span>)}</h1>;
}
const Then = ({ children, delay = 0 }) => <div className="rc-then" style={{ animationDelay: `${delay}ms` }}>{children}</div>;

export function Cover({ r, order, byId }) {
  const names = order.map((id) => byId[id].name);
  const line = names.length === 2 ? `${names[0]} and ${names[1]}.` : `${names.length} players.`;
  useBeats(useMemo(() => [420, 1010, 1420], []), () => play.hit(0.7));
  return (
    <div className="rc-cover">
      <div className="rc-year num" role="img" aria-label={r.year}>{[...String(r.year)].map((d, i) => <span key={i} style={{ '--i': i }}>{d}</span>)}</div>
      <Ball className="drop" />
      <Say delay={1300}>{`${line} One ladder.`}</Say>
      <Then delay={2100}><p>Here’s how the year went.</p></Then>
    </div>
  );
}

export function Rally({ r, times }) {
  const total = r.sessions.length;
  const n = useBeats(times, (k) => { play.hit(0.35 + (k / times.length) * 0.6); buzz('tick'); });
  const gap = n > 0 && n < times.length ? times[n] - times[n - 1] : 300;
  const shown = Math.round((total * n) / times.length);
  return (
    <div className="rc-body">
      <div className="rc-court" aria-hidden="true">
        <Ball className={n % 2 ? 'fly right' : 'fly left'} style={{ '--gap': `${gap}ms` }} />
      </div>
      <div key={n} className="rc-huge num rc-knock">{shown}</div>
      <Say delay={300}>{total === 1 ? 'session on court.' : 'sessions on court.'}</Say>
      <Then delay={times.at(-1) + 350}><p>{count(r.sets, 'set')}. {r.games} games. Zero regrets.</p></Then>
    </div>
  );
}

export function Months({ r, times }) {
  const max = Math.max(...r.months);
  const best = r.months.filter((n) => n === max).length;
  const landed = useBeats(times, (k) => { if (k % 2) play.hit(0.2 + (k / times.length) * 0.5); });
  const done = landed >= times.length;
  const starts = r.months.map((_, i) => r.months.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <div className="rc-body">
      <Say>{best > 1 ? `${MONTHS[r.busiest]} set the pace.` : `${MONTHS[r.busiest]} was the big one.`}</Say>
      <div className="rc-months" role="img" aria-label={r.months.map((n, i) => `${MONTHS[i]} ${n}`).join(', ')}>
        {r.months.map((n, m) => (
          <div key={MONTHS[m]} className={n === max ? 'on' : ''}>
            {n > 0 && done && <b className="num">{n}</b>}
            {Array.from({ length: n }, (_, k) => <Ball key={k} className={starts[m] + k < landed ? 'fall' : 'wait'} style={{ '--size': `${Math.min(25, 220 / max)}px` }} />)}
            <span>{MONTHS[m][0]}</span>
          </div>
        ))}
      </div>
      <Then delay={times.at(-1) + 500}><p>{best > 1 ? `Your busiest months had ${count(max, 'session')} each.` : `${count(max, 'session')} in one month. Every ball is one of them.`}</p></Then>
    </div>
  );
}

export function Split({ r, byId, order }) {
  const [a, b] = order;
  const A = r.stats[a];
  const total = A.setsWon + A.setsLost;
  const level = A.setsWon === A.setsLost;
  const top = A.setsWon > A.setsLost ? a : b;
  const steps = useMemo(() => steady(12, 100, 500), []);
  const n = useBeats(steps, () => play.tick(0.4));
  const at = (v) => Math.round((v * n) / steps.length);
  return (
    <div className="rc-split">
      <div style={{ background: byId[b].surface.court }}><Avatar player={byId[b]} size={52} /><span className="num">{at(A.setsLost)}</span></div>
      <div style={{ background: byId[a].surface.court }}><Avatar player={byId[a]} size={52} /><span className="num">{at(A.setsWon)}</span></div>
      <div className="rc-net"><Say delay={1900}>{level ? `${total} sets. Dead level.` : `${byId[top].name} took more sets.`}</Say><Then delay={2700}><p>{level ? 'All year, and you couldn’t separate yourselves.' : `${Math.max(A.setsWon, A.setsLost)} of the ${total} you finished.`}</p></Then></div>
    </div>
  );
}

export function Quiz({ r, byId, order }) {
  const { release } = useContext(Stage);
  const [pick, setPick] = useState(null);
  const ranked = [...order].sort((x, y) => r.stats[y].gamesWon - r.stats[x].gamesWon);
  const won = (id) => r.stats[id].gamesWon;
  const lead = won(ranked[0]) - won(ranked[1]);
  const right = pick === ranked[0];
  const choose = (id) => {
    if (pick) return;
    setPick(id);
    if (id === ranked[0]) { play.win(); buzz('success'); } else { play.lose(); buzz('fail'); }
    release();
  };
  return (
    <div className="rc-body">
      <div className="rc-ask">{pick ? <Say key="after">{right ? `Good eye. ${byId[ranked[0]].name}, by ${lead}.` : `Nope. ${byId[ranked[0]].name}, by ${lead}.`}</Say>
        : <Say key="before">{`${r.games} games. Who won more of them?`}</Say>}</div>
      <div className="rc-quiz">
        {order.map((id) => (
          <Button key={id} full quiet disabled={!!pick} style={{ '--own': byId[id].surface.court }} className={pick ? 'shown' : ''} onClick={() => choose(id)}>
            <i style={{ transform: `scaleX(${pick ? won(id) / won(ranked[0]) : 1})` }} /><Avatar player={byId[id]} size={44} /><b>{byId[id].name}</b><span className="num">{pick ? won(id) : ''}</span>
          </Button>
        ))}
      </div>
      <p role="status">{pick ? 'Games are only half the story, though.' : 'Take a guess.'}</p>
    </div>
  );
}

export function Race({ r, byId, order, frames, times }) {
  const racers = order.slice(0, 5);
  const n = useBeats(times, (k) => {
    const s = frames[k - 1];
    if (s?.tookOver && s.previousLeader) { play.hit(0.95); buzz('hit'); } else play.tick(0.3 + (k / times.length) * 0.6);
  });
  const now = n ? frames[n - 1] : null;
  const all = frames.flatMap((s) => racers.map((id) => s.after[id])).concat(racers.map((id) => r.start[id]));
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const rating = (id) => now?.after[id] ?? r.start[id];
  const done = n >= times.length;
  return (
    <div className="rc-body race">
      <div className="rc-lead">
        {done ? <Say>{r.takeovers ? `No. 1 changed hands ${often(r.takeovers)}.` : `${byId[r.champion]?.name || 'Nobody'} never let go.`}</Say>
          : <h1 className="display" style={{ '--len': now?.leader ? byId[now.leader].name.length : 6 }}>{now?.leader ? byId[now.leader].name : 'Ready?'}</h1>}
        <p className="num">{now ? day(now.date) : 'The race for No. 1'}</p>
      </div>
      <div className="rc-race">
        {racers.map((id) => (
          <div key={id}><div style={{ background: byId[id].surface.court, transform: `translateY(${(1 - (0.2 + (0.76 * (rating(id) - lo)) / Math.max(1, hi - lo))) * 100}%)` }}>
            <i className={`rc-crown ${now?.leader === id ? 'on' : ''}`}><Ball /></i>
            <Avatar player={byId[id]} size={56} /><b className="num">{rating(id)}</b><span>{byId[id].name}</span>
          </div></div>
        ))}
      </div>
    </div>
  );
}

export function Reign({ r, byId, times }) {
  const { length, playerId, startDate, endDate } = r.longestReign;
  const n = useBeats(times, (k) => { play.hit(0.3 + (k / times.length) * 0.6); buzz('tick'); });
  return (
    <div className="rc-body">
      <div className="rc-tower" aria-hidden="true" style={{ '--rows': times.length }}>
        {times.map((_, i) => <div key={i} className={i < n ? 'on' : ''}><span style={{ animationDirection: i % 2 ? 'reverse' : 'normal' }}>{'No. 1 '.repeat(12)}</span></div>)}
      </div>
      <Say delay={times.at(-1)}>{`${length} sessions in a row at No. 1.`}</Say>
      <Then delay={times.at(-1) + 700}><p><b>{byId[playerId].name}</b> moved in on {day(startDate)}{day(startDate) === day(endDate) ? '' : ` and was still there on ${day(endDate)}`}.</p></Then>
    </div>
  );
}

export function Smash({ r, byId }) {
  const s = r.biggest;
  const v = fromSide(s, s.winnerId);
  useBeats(useMemo(() => [760], []), () => { play.hit(1); buzz('hit'); });
  return (
    <div className="rc-body smash">
      <div className="rc-impact" aria-hidden="true"><Ball /><i /><i /><i /></div>
      <div className="rc-huge swing num rc-slam">{signed(v.change)}</div>
      <Say delay={1200}>{`${byId[s.winnerId].name} hit hardest.`}</Say>
      <Then delay={1900}><Scoreboard sets={v.sets} top={byId[s.winnerId]} bottom={byId[v.opponentId]} /></Then>
      <Then delay={2200}><p>{longDay(s.date)}. The biggest swing of the year.</p></Then>
    </div>
  );
}

export function Closest({ r, byId, meId }) {
  const s = r.tightest;
  const v = fromSide(s, s.winnerId || (s.p1 === meId || s.p2 === meId ? meId : s.p1));
  const games = v.sets.reduce((n, x) => n + x.p1Score, 0);
  const top = s.p1 === v.opponentId ? s.p2 : s.p1;
  const line = r.margin ? `${count(r.margin, 'game')} in it.` : s.winnerId ? `${games} games each. ${byId[s.winnerId].name} still won.` : `${games} games each. Nobody blinked.`;
  return (
    <div className="rc-body">
      <Say>The closest of them all.</Say>
      <div className="rc-tape" style={{ '--sets': v.sets.length }}><Scoreboard sets={v.sets} top={byId[top]} bottom={byId[v.opponentId]} /></div>
      <Then delay={2300}><p className="rc-line">{line}</p><p>{longDay(s.date)}</p></Then>
    </div>
  );
}

const Bagel = ({ style }) => (
  <svg className="rc-bagel" viewBox="0 0 100 100" style={style} aria-hidden="true">
    <circle cx="50" cy="50" r="32" fill="none" stroke="#7A3E0C" strokeWidth="33" /><circle cx="50" cy="49" r="32" fill="none" stroke="#B4621A" strokeWidth="28" /><path d="M24 34a32 32 0 0 1 34-15" fill="none" stroke="#DE9440" strokeWidth="7" strokeLinecap="round" />
    <g fill="#FFF3D9">{[12, 55, 98, 140, 190, 232, 276, 318].map((a, i) => <ellipse key={a} cx={50 + Math.cos((a * Math.PI) / 180) * (28 + (i % 3) * 5)} cy={50 + Math.sin((a * Math.PI) / 180) * (28 + (i % 3) * 5)} rx="3.4" ry="1.8" transform={`rotate(${a * 2} ${50 + Math.cos((a * Math.PI) / 180) * (28 + (i % 3) * 5)} ${50 + Math.sin((a * Math.PI) / 180) * (28 + (i % 3) * 5)})`} />)}</g>
  </svg>
);
export function Bakery({ r, byId, order }) {
  const shown = Math.min(r.bagels, 9);
  useBeats(useMemo(() => steady(shown, 170, 500), [shown]), () => { play.hit(0.25); buzz('tick'); });
  const bakers = [...order].filter((id) => r.stats[id].bagels).sort((a, b) => r.stats[b].bagels - r.stats[a].bagels);
  return (
    <div className="rc-body">
      <div className="rc-tray">{Array.from({ length: shown }, (_, i) => <Bagel key={i} style={{ animationDelay: `${300 + i * 170}ms` }} />)}</div>
      <Say delay={400 + shown * 170}>{r.bagels === 1 ? 'One bagel served.' : `${r.bagels} bagels served.`}</Say>
      <Then delay={1200 + shown * 170}><p>That’s a set won 6–0. {bakers.map((id) => `${byId[id].name} baked ${r.stats[id].bagels}`).join(', ')}.</p></Then>
    </div>
  );
}

export function Favourite({ r }) {
  const { score, times } = r.favourite;
  return (
    <div className="rc-body fave">
      <div className="rc-wall num" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <span key={i} style={{ animationDelay: `${i * 90}ms`, '--drift': i % 2 ? '-14%' : '-2%' }}>{`${score} `.repeat(5)}</span>)}</div>
      <div className="rc-plate"><Say delay={800}>{`${score} is your score.`}</Say><Then delay={1500}><p>{count(times, 'set')} ended that way. No other score came up more.</p></Then></div>
    </div>
  );
}

export function Persona({ r, byId, id, meId }) {
  const player = byId[id];
  const trait = r.traits[id];
  const s = r.stats[id];
  useBeats(useMemo(() => [300, 1500], []), (k) => { if (k === 1) play.tick(0.4); else { play.hit(0.9); buzz('hit'); } });
  return (
    <div className="rc-body persona">
      <Say>{id === meId ? `${player.name}, this year you were` : `And ${player.name} was`}</Say>
      <div className="rc-card" style={{ '--own': player.surface.court }}>
        <div className="back" aria-hidden="true"><CourtLines /><Ball /></div>
        <div className="front">
          <CourtLines /><MedalIcon id={trait.id} size={150} /><Avatar player={player} size={84} />
          <h2 className="display">{trait.name}</h2>
          <p><b className="num">{trait.value}</b>{trait.line}</p>
          <dl className="num"><div><dt>Won</dt><dd>{s.won}</dd></div><div><dt>Drawn</dt><dd>{s.drawn}</dd></div><div><dt>Lost</dt><dd>{s.lost}</dd></div></dl>
          <i className="sheen" />
        </div>
      </div>
    </div>
  );
}

export function Finale({ r, byId, times, over }) {
  const { still } = useContext(Stage);
  const champ = byId[r.champion];
  const n = useBeats(times, (k) => {
    if (k < times.length) { play.hit(0.2 + (k / times.length) * 0.5); buzz('tick'); return; }
    play.win(); buzz('success');
    const shot = { shapes: ['circle'], flat: true, colors: ['#DDF247', '#F6FFA0', '#FFFFFF'], scalar: 1.5, zIndex: 70, ticks: 190, gravity: 1.1, disableForReducedMotion: true };
    [62, 118].forEach((angle, i) => confetti({ ...shot, particleCount: 46, angle, spread: 54, startVelocity: 60, origin: { x: i, y: 0.95 } }));
  });
  useEffect(() => () => confetti.reset(), []);
  const out = n >= times.length;
  const gap = r.table.length > 1 ? r.table[0].rating - r.table[1].rating : 0;
  return (
    <div className="rc-body finale">
      <div className={`rc-flood ${out ? 'on' : ''}`} style={{ background: champ.surface.court }} aria-hidden="true" />
      {!out ? <div className="rc-hush"><Say>{over ? `No. 1 at the end of ${r.year} is` : `No. 1 in ${r.year} so far is`}</Say><Ball key={still ? 0 : n} className="dribble" style={{ '--gap': `${(times[n] ?? 300) - (times[n - 1] ?? 0)}ms` }} /></div>
        : <>
          <Avatar player={champ} size={124} />
          <div className="rc-huge name display rc-slam" style={{ '--len': champ.name.length }}>{champ.name}</div>
          <Then delay={700}><div className="rc-table">{r.table.slice(0, 5).map(({ id, rating }, i) => <div key={id}><b className="num">{i + 1}</b><Avatar player={byId[id]} size={38} /><span>{byId[id].name}</span><b className="num">{rating}</b></div>)}</div></Then>
          {gap > 0 && <Then delay={1300}><p>{gap <= 60 ? `${count(gap, 'point')} in it. One good session flips the whole ladder.` : `${count(gap, 'point')} clear. Somebody has work to do.`}</p></Then>}
        </>}
    </div>
  );
}

export function Poster({ r, byId, meId, again, done }) {
  const [file, setFile] = useState(null);
  const [src, setSrc] = useState('');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState('you');
  const both = r.ids.length === 2;
  useEffect(() => {
    let live = true;
    let url = '';
    // Drawing takes a moment on older phones, so it waits for the slide to settle.
    const settle = new Promise((ok) => { setTimeout(ok, 620); });
    settle.then(() => live && posterBlob({ r, byId, meId, kind })).then((blob) => {
      if (!live || !blob) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
      setFile(new File([blob], `ladder-${r.year}${kind === 'both' ? '-rivalry' : ''}.png`, { type: 'image/png' }));
    }).catch(() => live && setNote('Couldn’t draw the poster on this phone. A screenshot works too.'));
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [r, byId, meId, kind]);
  const share = async () => {
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
      const a = document.createElement('a');
      a.href = src; a.download = file.name; a.click();
      setNote('Saved to your downloads.');
    } catch (e) { if (e.name !== 'AbortError') setNote('Couldn’t open sharing. Take a screenshot instead.'); }
  };
  return (
    <div className="rc-body poster">
      <div className="rc-poster">{src && <img src={src} key={src} alt={kind === 'both' ? `${r.ids.map((id) => `${byId[id].name} won ${r.stats[id].won}`).join(', ')} in ${r.year}.` : `${byId[meId].name}’s ${r.year}: ${r.traits[meId].name}, ${r.traits[meId].value} ${r.traits[meId].line}.`} />}</div>
      {both && <div className="rc-kinds" role="group" aria-label="Poster">{[['you', 'Yours'], ['both', 'The rivalry']].map(([k, label]) => <Tap key={k}><button aria-pressed={kind === k} onClick={() => { setNote(''); setKind(k); }}>{label}</button></Tap>)}</div>}
      {note && <p role="status">{note}</p>}
      <Button look="white" full disabled={!file} onClick={share}><Share />Share this poster</Button>
      <div className="rc-pair"><Button look="glass" full onClick={again}><RotateCcw />Watch again</Button><Button look="glass" full onClick={done}><Check />Done</Button></div>
    </div>
  );
}
