import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ChevronRight, Play, Send, Settings2 } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { useAuth } from '../data/AuthContext.jsx';
import { Dial, LadderView } from '../components/Ladder.jsx';
import { Avatar, Button, CourtLines, HoldButton, Mark, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { SessionCard } from '../components/Session.jsx';
import Moment from '../components/Moment.jsx';
import { scoreSession, formatSets } from '../lib/score.js';
import { whatItTakes } from '../lib/engine.js';
import { count, day, friendlyError, longDay, signed } from '../lib/people.js';
import { useCourt } from '../lib/useCourt.js';
import { loadLive } from '../lib/store.js';
import { useOpened } from '../lib/opening.js';

const SEEN = 'ladder.seen';
const readSeen = () => { try { return localStorage.getItem(SEEN); } catch { return null; } };

export default function HomePage() {
  const league = useLeague();
  const { user } = useAuth();
  const { timeline, me, ranked, byId, stats, waiting, disputed } = league;
  const { sessions } = timeline;
  const total = sessions.length;

  // Open on the last session this phone saw, then play forward to now.
  const [at, setAt] = useState(() => {
    const seen = sessions.findIndex((s) => s.id === readSeen());
    return seen >= 0 ? seen + 1 : total;
  });
  const [follow, setFollow] = useState(true);
  const opened = useOpened();
  const [moment, setMoment] = useState(null);
  const closeMoment = useCallback(() => setMoment(null), []);
  const celebrated = useRef(null);
  const latest = sessions[total - 1];
  useEffect(() => {
    if (!opened || !follow || at >= total || moment) return undefined;
    const t = setTimeout(() => {
      // A score you sent was confirmed while you were away: celebrate, then climb.
      if (latest.p1 === me?.id && celebrated.current !== latest.id) {
        celebrated.current = latest.id;
        setMoment(latest.id);
      } else setAt(total);
    }, 700);
    return () => clearTimeout(t);
  }, [opened, follow, at, total, moment, latest, me]);
  useEffect(() => {
    if (total && at === total) { try { localStorage.setItem(SEEN, sessions[total - 1].id); } catch { /* private mode */ } }
  }, [at, total, sessions]);

  const shown = Math.min(at, total);
  const current = shown > 0 ? sessions[shown - 1] : null;
  const start = useMemo(() => Object.fromEntries(timeline.playerIds.map((id) => [id, 1000])), [timeline.playerIds]);
  const ratings = current ? current.after : start;
  const leader = current?.leader || null;
  useCourt(byId[leader]);

  const climbers = useMemo(() => {
    if (!me) return ranked.slice(0, 4);
    return [me, ...ranked.filter((p) => p.id !== me.id)].slice(0, 4);
  }, [me, ranked]);
  const reach = useMemo(() => Math.max(60, ...sessions.flatMap((s) => Object.values(s.after).map((r) => Math.abs(r - 1000)))) * 1.04, [sessions]);
  const now = shown === total;
  const name = (id) => byId[id]?.name || 'Player';
  const dialLabel = current ? `${day(current.date)}, ${formatSets(current.sets)}` : 'Before the first session';

  const momentSession = moment && sessions.find((s) => s.id === moment);

  const toAnswer = waiting.filter((m) => m.player2Id === me?.id);
  const sent = waiting.filter((m) => m.player1Id === me?.id);
  const wrong = disputed.filter((m) => m.player1Id === me?.id);
  const live = loadLive();
  const reign = leader ? timeline.reigns.find((r) => r.from <= current.index && r.to >= current.index && r.playerId === leader) : null;
  const heldFor = reign ? sessions.slice(reign.from, current.index + 1).filter((s) => s.p1 === leader || s.p2 === leader).length : 0;
  const year = new Date().getFullYear();
  const month = new Date().getMonth();
  const recapYear = month === 11 ? year : month === 0 ? year - 1 : null;
  const hasRecap = recapYear && sessions.some((s) => s.date.getFullYear() === recapYear);

  return (
    <>
      <header className="court hero">
        <CourtLines />
        <div className="bar">
          <span className="brand"><Mark />Ladder</span>
          <Tap><Link to="/profile" className="round" style={{ margin: '0 -6px 0 0' }} aria-label="Your profile">{me ? <Avatar player={me} size={36} /> : <Settings2 />}</Link></Tap>
        </div>
        <h1 className="display">{leader ? `${leader === me?.id ? 'You’re' : `${name(leader)} is`} No. 1` : 'No. 1 is up for grabs'}</h1>
        <p className="soft">{leader ? (heldFor <= 1 ? 'Just took it' : `Held for ${count(heldFor, 'session')}`) : 'Play the first session to claim it'}</p>
        <LadderView climbers={climbers} ratings={ratings} leader={leader} reach={reach} />
        {total > 1 && me && (
          <>
            <Dial sessions={sessions} at={shown} meId={me.id} label={dialLabel} onChange={(v) => { setFollow(false); setAt(v); }} />
            <div className="dial-note">
              {now ? <span className="soft">Drag the ball to replay the rivalry</span> : (
                <>
                  {current ? <Link to={`/session/${current.id}`} className="num" style={{ padding: '10px 0' }}>{day(current.date)}: {formatSets(current.sets)}</Link> : <span>Before the first session</span>}
                  <Button look="glass slim" onClick={() => { setAt(total); setFollow(true); }}>Back to now</Button>
                </>
              )}
            </div>
          </>
        )}
      </header>

      <div className="sheet">
        {!user.isAdmin && !me && <p className="notice">You’re hidden from the ladder. Ask an admin to show you again.</p>}
        {live && byId[live.opponentId] && (
          <Link to="/live" className="card between"><span className="row"><span className="serving" /><b>Session with {name(live.opponentId)} in progress</b></span><ChevronRight size={20} /></Link>
        )}
        {toAnswer.map((m) => <Answer key={m.id} match={m} onConfirmed={() => { setMoment(m.id); setFollow(true); }} />)}
        {sent.length > 0 && <section><h2>Waiting on {sent.length === 1 ? name(sent[0].player2Id) : 'the others'}</h2>{sent.map((m) => <Sent key={m.id} match={m} />)}</section>}
        {wrong.length > 0 && <section><h2>{wrong.length === 1 ? 'A score to fix' : 'Scores to fix'}</h2>{wrong.map((m) => <Sent key={m.id} match={m} />)}</section>}

        {me && leader && ranked.length > 1 && <Stakes timeline={timeline} me={me} byId={byId} />}

        {ranked.length > 2 && (
          <section>
            <h2>Rankings</h2>
            <ol className="card stack">
              {ranked.map((p, i) => (
                <li key={p.id} className="row"><b className="num" style={{ width: 22 }}>{i + 1}</b><Avatar player={p} size={40} /><b className="grow">{p.name}</b><span className="small soft num">{signed(stats[p.id].lastChange)}</span><b className="num">{stats[p.id].rating}</b></li>
              ))}
            </ol>
          </section>
        )}

        {hasRecap && (
          <Link to={`/recap/${recapYear}`} className="card between" style={{ background: 'var(--ball)', color: '#26300A' }}>
            <span className="stack tight"><b className="display" style={{ fontSize: '1.5rem' }}>Your {recapYear}</b><span>Every session, set and bagel. Press play.</span></span><Play size={30} fill="currentColor" />
          </Link>
        )}

        {total > 0 ? (
          <section>
            <div className="between"><h2>Latest session</h2><Link to="/sessions" className="small soft" style={{ padding: '12px 0 12px 16px' }}>All {total}</Link></div>
            <SessionCard session={sessions[total - 1]} />
          </section>
        ) : (
          <div className="card empty"><h2>{ranked.length > 1 ? 'Nobody has played yet' : 'You’re the only one here'}</h2><p>{ranked.length > 1 ? 'Tap the ball to keep score live, or add a result after you play.' : 'Send your rival the link. They can sign up and an admin lets them in.'}</p></div>
        )}
      </div>
      <AnimatePresence>{momentSession && <Moment key="moment" session={momentSession} meId={me.id} onClose={closeMoment} />}</AnimatePresence>
    </>
  );
}

function Stakes({ timeline, me, byId }) {
  const { ratings, leader } = timeline;
  if (leader === me.id) {
    const chaser = Object.keys(ratings).filter((id) => id !== me.id && byId[id]?.status === 'approved').sort((a, b) => ratings[b] - ratings[a])[0];
    if (!chaser) return null;
    const { gap, option, anyWin } = whatItTakes(ratings, chaser, me.id);
    return (
      <section><h2>What {byId[chaser].name} needs</h2>
        <div className="card stack"><p>You lead by <b className="num">{gap}</b>. {anyWin ? 'Any win takes No. 1 off you.' : option ? 'This score or better takes it off you:' : 'One session can’t undo that, so you’re safe next time out.'}</p>
          {!anyWin && option && <Scoreboard sets={option.sets} top={byId[chaser]} bottom={me} />}</div>
      </section>
    );
  }
  const { gap, option, anyWin } = whatItTakes(ratings, me.id, leader);
  return (
    <section><h2>What you need for No. 1</h2>
      <div className="card stack"><p>You’re <b className="num">{gap}</b> behind. {anyWin ? `Beat ${byId[leader].name} by any score and it’s yours.` : option ? 'This score or better gets you there:' : 'It’ll take more than one session, so start climbing.'}</p>
        {!anyWin && option && <Scoreboard sets={option.sets} top={me} bottom={byId[leader]} />}</div>
    </section>
  );
}

function Answer({ match, onConfirmed }) {
  const { byId, answerSession } = useLeague();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const from = byId[match.player1Id];
  const sets = match.sets.map((s) => ({ ...s, p1Score: s.p2Score, p2Score: s.p1Score }));
  const worth = match.ratingChanges?.[match.player2Id] ?? -scoreSession(match.sets).p1Change;
  const answer = async (yes) => {
    setBusy(true); setError('');
    try { await answerSession(match.id, yes); if (yes) onConfirmed(); } catch (e) { setError(friendlyError(e)); setBusy(false); }
  };
  return (
    <section className="card stack" aria-label={`Score from ${from.name}`}>
      <div className="stack tight"><h2>{from.name} sent a score</h2><p className="small soft">{longDay(match.date)}</p></div>
      <Scoreboard sets={sets} top={byId[match.player2Id]} bottom={from} />
      {match.note && <p className="notice">“{match.note}”</p>}
      <p>Worth <b className={`num ${worth > 0 ? 'good' : worth < 0 ? 'bad' : ''}`}>{signed(worth)}</b> to you.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <HoldButton onDone={() => answer(true)} disabled={busy}>{busy ? 'Saving' : 'Hold to confirm'}</HoldButton>
      <Button look="danger" full disabled={busy} onClick={() => answer(false)}>That’s not the score</Button>
    </section>
  );
}

function Sent({ match }) {
  const { byId, withdrawSession } = useLeague();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const rival = byId[match.player2Id];
  const wrong = match.status === 'disputed';
  const nudge = async () => {
    const text = `${formatSets(match.sets)}. Confirm it on Ladder:`;
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.origin });
      else { await navigator.clipboard.writeText(`${text} ${window.location.origin}`); setNote('Copied. Paste it to them.'); }
    } catch (e) { if (e.name !== 'AbortError') setError('Couldn’t open sharing. Message them yourself.'); }
  };
  const withdraw = async (redo) => {
    try {
      await withdrawSession(match.id);
      if (redo) navigate('/record', { state: { redo: { opponentId: match.player2Id, sets: match.sets, date: match.date.getTime(), note: match.note || '', tournamentId: match.tournamentId || null } } });
    } catch (e) { setError(friendlyError(e)); }
  };
  return (
    <div className="card stack">
      <Scoreboard sets={match.sets} top={byId[match.player1Id]} bottom={rival} />
      <p className="small soft">{wrong ? `${rival.name} says this score from ${day(match.date)} is wrong. It doesn’t count until it’s fixed.` : `Played ${day(match.date)}. It counts once ${rival.name} confirms.`}</p>
      {(error || note) && <p className={`notice ${error ? 'error' : ''}`} role="status">{error || note}</p>}
      <div className="row">
        {wrong ? <Button look="slim" onClick={() => withdraw(true)}>Fix the score</Button> : <Button look="slim" onClick={nudge}><Send />Nudge {rival.name}</Button>}
        <Button look="quiet slim" onClick={() => withdraw(false)}>{wrong ? 'Remove it' : 'Withdraw'}</Button>
      </div>
    </div>
  );
}
