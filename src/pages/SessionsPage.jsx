import { useMemo, useState } from 'react';
import { useLeague } from '../data/LeagueContext.jsx';
import { CourtLines, Tap } from '../components/ui.jsx';
import { SessionCard } from '../components/Session.jsx';
import { useCourt } from '../lib/useCourt.js';
import { count } from '../lib/people.js';

export default function SessionsPage() {
  const { timeline, byId, me, players } = useLeague();
  const [mine, setMine] = useState(false);
  useCourt(byId[timeline.leader]);
  const months = useMemo(() => {
    const out = [];
    for (const s of [...timeline.sessions].reverse()) {
      if (mine && s.p1 !== me?.id && s.p2 !== me?.id) continue;
      const label = s.date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      if (out.at(-1)?.label !== label) out.push({ label, items: [] });
      out.at(-1).items.push(s);
    }
    return out;
  }, [timeline.sessions, mine, me]);
  return (
    <>
      <header className="court"><CourtLines /><h1 className="display page-title">Sessions</h1><p className="soft">{count(timeline.sessions.length, 'session')} played</p></header>
      <div className="sheet">
        {players.length > 2 && <div className="seg">{[[false, 'Everyone'], [true, 'Just mine']].map(([v, l]) => <Tap key={l}><button aria-pressed={mine === v} onClick={() => setMine(v)}>{l}</button></Tap>)}</div>}
        {!months.length && <div className="card empty"><h2>Nothing here yet</h2><p>Confirmed sessions show up here with the full score.</p></div>}
        {months.map((m) => <section key={m.label}><h2>{m.label}</h2>{m.items.map((s) => <SessionCard key={s.id} session={s} />)}</section>)}
      </div>
    </>
  );
}
