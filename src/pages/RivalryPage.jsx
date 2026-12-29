import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CourtLines } from '../components/ui.jsx';
import RatingChart from '../components/RatingChart.jsx';
import { playerStats } from '../lib/engine.js';
import { count, day, signed } from '../lib/people.js';
import { useCourt } from '../lib/useCourt.js';

export default function RivalryPage() {
  const { timeline, stats, me, players, everyone, byId, ranked } = useLeague();
  const left = me || ranked[0];
  const rivals = players.filter((p) => p.id !== left?.id);
  const [picked, setPicked] = useState(null);
  const right = byId[picked] || rivals[0];
  useCourt(byId[timeline.leader]);
  if (!left || !right || !timeline.sessions.some((s) => [s.p1, s.p2].includes(left.id) && [s.p1, s.p2].includes(right.id))) {
    return (<><header className="court"><CourtLines /><h1 className="display page-title">Rivalry</h1></header><div className="sheet">{rivals.length > 1 && <Picker rivals={rivals} right={right} onPick={setPicked} />}<div className="card empty"><h2>No history yet</h2><p>Play {right ? right.name : 'someone'} once and the numbers start here.</p></div></div></>);
  }
  // Head to head counts only the sessions between these two.
  const duel = timeline.sessions.filter((s) => [s.p1, s.p2].includes(left.id) && [s.p1, s.p2].includes(right.id));
  const h2h = { ...timeline, sessions: duel, reigns: [] };
  const a = playerStats(h2h, left.id); const b = playerStats(h2h, right.id);
  const all = { a: stats[left.id], b: stats[right.id] };
  const rows = [
    ['Sessions won', a.won, b.won], ['Sets won', a.setsWon, b.setsWon], ['Games won', a.gamesWon, b.gamesWon], ['Tiebreaks won', a.breakersWon, b.breakersWon],
    ['Deciding sets won', a.decidersWon, b.decidersWon], ['6–0 sets', a.bagels, b.bagels], ['Clean sweeps', a.sweeps, b.sweeps], ['Best win streak', a.winStreak.best, b.winStreak.best],
  ];
  // Shared records belong to both players.
  const record = (label, read) => {
    const x = read(all.a); const y = read(all.b);
    const holder = !Math.max(x, y) ? 'Nobody yet' : x === y ? 'Both of you' : x > y ? left.name : right.name;
    return <div className="card record" key={label}><span className="small soft">{label}</span><b className="num">{Math.max(x, y)}</b><span className="small">{holder}</span></div>;
  };
  const big = [all.a, all.b].filter((s) => s.bestSession).sort((x, y) => y.bestSession.change - x.bestSession.change)[0];
  const reigns = timeline.reigns.filter((r) => r.length > 0);
  const holders = everyone.filter((p) => stats[p.id].sessionsAtTop > 0);
  return (
    <>
      <header className="court"><CourtLines /><h1 className="display page-title">{a.won === b.won ? 'Dead level' : `${a.won > b.won ? 'You lead' : `${right.name} leads`} ${Math.max(a.won, b.won)}–${Math.min(a.won, b.won)}`}</h1><p className="soft">{count(duel.length, 'session')} against {right.name}{a.drawn ? `, ${a.drawn} drawn` : ''}</p></header>
      <div className="sheet">
        {rivals.length > 1 && <Picker rivals={rivals} right={right} onPick={setPicked} />}
        <section><h2>Sessions spent at No. 1</h2><div className="card stack">
          <div className="reigns" role="img" aria-label={reigns.map((r) => `${byId[r.playerId].name} ${r.length}`).join(', then ')}>{reigns.map((r) => <i key={r.from} className="num" style={{ flexGrow: r.length, flexBasis: 0, background: byId[r.playerId].surface.court }}>{r.length > 1 ? r.length : ''}</i>)}</div>
          <div className="between small soft"><span>{day(timeline.sessions[0].date)}</span><span>Now</span></div>
          {holders.map((p) => <div key={p.id} className="row"><Avatar player={p} size={34} /><span className="grow"><b>{p.name}</b><br /><span className="small soft">Longest reign {stats[p.id].longestReign}{stats[p.id].currentReign ? `, current ${stats[p.id].currentReign}` : ''}</span></span><b className="num" style={{ fontSize: '1.625rem' }}>{stats[p.id].sessionsAtTop}</b></div>)}
        </div></section>
        <section><h2>Ratings</h2><div className="card"><RatingChart sessions={timeline.sessions} a={left} b={right} /></div></section>
        <section><h2>Side by side</h2><dl className="card tape">
          <div className="tape-row"><dt><span className="sr">Players</span></dt><dd className="row" style={{ fontSize: '1rem' }}><Avatar player={left} size={30} /><b>{left.name}</b></dd><dd className="row" style={{ fontSize: '1rem', justifyContent: 'flex-end' }}><b>{right.name}</b><Avatar player={right} size={30} /></dd></div>
          {rows.map(([label, x, y]) => <div key={label} className="stack" style={{ gap: 5 }}><div className="tape-row"><dt>{label}</dt><dd className="num" style={{ opacity: x < y ? 0.62 : 1 }}>{x}</dd><dd className="num" style={{ opacity: y < x ? 0.62 : 1 }}>{y}</dd></div><div className="split" style={{ height: 8 }} aria-hidden="true"><i style={{ flexGrow: x || 0.02, flexBasis: 0, background: left.surface.court }} /><i style={{ flexGrow: y || 0.02, flexBasis: 0, background: right.surface.court }} /></div></div>)}
        </dl></section>
        <section><h2>Records</h2><div className="records">
          {record('Longest reign', (s) => s.longestReign)}
          {record('Highest rating', (s) => s.peak)}
          {record('Wins in a row', (s) => s.winStreak.best)}
          {record('Longest unbeaten run', (s) => s.unbeaten.best)}
          {record('Sets won in a row', (s) => s.setStreak.best)}
          {big && <Link to={`/session/${big.bestSession.id}`} className="card record"><span className="small soft">Biggest session</span><b className="num">{signed(big.bestSession.change)}</b><span className="small">{byId[big.playerId].name}, {day(big.bestSession.date)}</span></Link>}
        </div></section>
        <Link to={`/recap/${timeline.sessions.at(-1).date.getFullYear()}`} className="card between"><h2>Watch the {timeline.sessions.at(-1).date.getFullYear()} recap</h2></Link>
      </div>
    </>
  );
}
function Picker({ rivals, right, onPick }) {
  return <div className="row" style={{ flexWrap: 'wrap' }}>{rivals.map((r) => <Button key={r.id} look={`slim ${r.id === right?.id ? '' : 'quiet'}`} aria-pressed={r.id === right?.id} onClick={() => onPick(r.id)}>{r.name}</Button>)}</div>;
}
