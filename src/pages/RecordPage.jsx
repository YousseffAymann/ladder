import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Undo2, X } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CourtLines, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { isValidCompletedSet, scoreSession, winningGames } from '../lib/score.js';
import { buildTimeline } from '../lib/engine.js';
import { friendlyError, signed } from '../lib/people.js';
import { loadDraft, saveDraft, saveLive } from '../lib/store.js';
import { buzz, play } from '../lib/feel.js';
import { useCourt } from '../lib/useCourt.js';

const localInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const isFuture = (d) => d.getTime() > Date.now() + 60000;

export default function RecordPage() {
  const { players, me, byId, timeline, cups, submitSession } = useLeague();
  const navigate = useNavigate();
  const { state } = useLocation();
  const rivals = players.filter((p) => p.id !== me?.id);
  const [draft, setDraft] = useState(() => {
    const base = { opponentId: rivals[0]?.id || '', sets: [], date: null, note: '', tournamentId: null };
    const found = state?.redo || state?.live || state?.cup || loadDraft();
    const merged = { ...base, ...found };
    return rivals.some((r) => r.id === merged.opponentId) ? merged : { ...merged, opponentId: base.opponentId };
  });
  const [winner, setWinner] = useState(null);
  const [loose, setLoose] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  useCourt(byId[timeline.leader]);
  useEffect(() => { if (!sent) saveDraft(draft.sets.length ? draft : null); }, [draft, sent]);

  const patch = (p) => setDraft((d) => ({ ...d, ...p }));
  const rival = byId[draft.opponentId];
  const cup = cups.find((c) => c.id === draft.tournamentId && c.status === 'active');
  if (!me || !rival) return <div className="sheet" style={{ margin: 0 }}><div className="card empty"><h2>No one to play yet</h2><p>Once a friend joins and is let in, you can record sessions here.</p><Button onClick={() => navigate('/')}>Go to the ladder</Button></div></div>;

  const add = (p1Score, p2Score) => {
    patch({ sets: [...draft.sets, { p1Score, p2Score }] });
    setWinner(null); setLoose(null);
    buzz('hit'); play.hit(Math.abs(p1Score - p2Score) / 6);
  };
  const removeLast = () => { patch({ sets: draft.sets.slice(0, -1) }); play.undo(); };

  const result = scoreSession(draft.sets, !!cup);
  const date = draft.date ? new Date(draft.date) : new Date();
  const preview = draft.sets.length ? buildTimeline([
    ...timeline.sessions.map((s) => ({ id: s.id, date: s.date, player1Id: s.p1, player2Id: s.p2, sets: s.sets, sessionWinner: s.winnerId, ratingChanges: s.changes, status: 'confirmed' })),
    { id: 'preview', date, player1Id: me.id, player2Id: rival.id, sets: result.sets, ratingChanges: { [me.id]: result.p1Change, [rival.id]: result.p2Change }, status: 'confirmed' },
  ], timeline.playerIds) : null;
  const cupNeedsWinner = cup && draft.sets.length > 0 && !result.sessionWinner;

  const submit = async () => {
    if (isFuture(date)) { setError('That time hasn’t happened yet. Pick when you actually played.'); return; }
    setBusy(true); setError('');
    try {
      await submitSession({ opponentId: rival.id, sets: draft.sets, date, tournamentId: cup?.id || null, note: draft.note });
      setSent(true); saveDraft(null); saveLive(null); buzz('success'); play.hit(1);
      navigate('/', { replace: true });
    } catch (e) { setError(friendlyError(e)); setBusy(false); }
  };

  return (
    <>
      <header className="court on-court">
        <CourtLines />
        <div className="bar"><Tap><button className="round" style={{ marginLeft: -12 }} aria-label="Close" onClick={() => navigate(-1)}><X /></button></Tap>{cup && <b>{cup.name}</b>}</div>
        <h1 className="display page-title">{draft.sets.length ? 'So far' : `You against ${rival.name}`}</h1>
        {draft.sets.length > 0 && <Scoreboard sets={draft.sets} top={me} bottom={rival} />}
        {preview && (
          <p style={{ marginTop: 14 }} aria-live="polite"><b className="num">{signed(result.p1Change)}</b> for you.{' '}
            {preview.leader === timeline.leader ? `${preview.leader === me.id ? 'You stay' : `${byId[preview.leader]?.name || 'Nobody'} stays`} No. 1.` : preview.leader ? `${preview.leader === me.id ? 'You take' : `${byId[preview.leader].name} takes`} No. 1.` : ''}
          </p>
        )}
      </header>
      <div className="sheet">
        {rivals.length > 1 && !cup && draft.sets.length === 0 && (
          <section><h2>Who did you play?</h2>
            <div className="row" style={{ flexWrap: 'wrap' }}>{rivals.map((r) => <Button key={r.id} look={`slim ${r.id === rival.id ? '' : 'quiet'}`} aria-pressed={r.id === rival.id} onClick={() => patch({ opponentId: r.id })}><Avatar player={r} size={26} />{r.name}</Button>)}</div>
          </section>
        )}
        <section>
          <div className="between"><h2>{winner ? `${winner === 'me' ? 'You' : rival.name} won set ${draft.sets.length + 1}. What was it?` : loose ? 'How far did you get?' : `Who won set ${draft.sets.length + 1}?`}</h2>
            {(winner || loose) && <Button look="plain slim" onClick={() => { setWinner(null); setLoose(null); }}>Back</Button>}
          </div>
          {!winner && !loose && (
            <>
              <div className="pick">{[['me', me, 'You'], ['them', rival, rival.name]].map(([k, p, l]) => <Tap key={k} full><button style={{ '--own': p.surface.court }} onClick={() => setWinner(k)}>{l}</button></Tap>)}</div>
              <div className="between">
                <Button look="plain slim" onClick={() => setLoose([0, 0])}>We didn’t finish it</Button>
                {draft.sets.length > 0 && <Button look="plain slim" quiet onClick={removeLast}><Undo2 />Remove set {draft.sets.length}</Button>}
              </div>
            </>
          )}
          {winner && (
            <div className="scores" style={{ '--own': (winner === 'me' ? me : rival).surface.court }}>
              {[0, 1, 2, 3, 4, 5, 6].map((l) => { const w = winningGames(l); return <Tap key={l} full quiet><button className="num" onClick={() => (winner === 'me' ? add(w, l) : add(l, w))} aria-label={`${w} ${l}`}>{w}–{l}</button></Tap>; })}
            </div>
          )}
          {loose && (
            <div className="card stack">
              {[me, rival].map((p, i) => (
                <div key={p.id} className="between"><b>{i ? rival.name : 'You'}</b><span className="stepper">
                  <Tap><button aria-label={`One fewer for ${p.name}`} onClick={() => setLoose((v) => v.map((x, j) => (j === i ? Math.max(0, x - 1) : x)))}>−</button></Tap><b className="num">{loose[i]}</b>
                  <Tap><button aria-label={`One more for ${p.name}`} onClick={() => setLoose((v) => v.map((x, j) => (j === i ? Math.min(6, x + 1) : x)))}>+</button></Tap></span></div>
              ))}
              <p className="small soft">{isValidCompletedSet(...loose) ? 'That’s a finished set, so it will count for points.' : 'Unfinished sets are kept in the history but don’t change ratings.'}</p>
              <Button full disabled={loose[0] + loose[1] === 0} onClick={() => add(...loose)}>Add it</Button>
            </div>
          )}
        </section>
        {draft.sets.length > 0 && !winner && !loose && (
          <section>
            <label className="field">When<input type="datetime-local" value={localInput(date)} max={localInput(new Date())} onChange={(e) => e.target.value && patch({ date: new Date(e.target.value).getTime() })} /></label>
            <label className="field">Say something about it<textarea rows={2} maxLength={140} placeholder="Optional. They’ll see it when they confirm." value={draft.note} onChange={(e) => patch({ note: e.target.value })} /></label>
            {cupNeedsWinner && <p className="notice">A cup needs a winner. Add a deciding set.</p>}
            {error && <p className="notice error" role="alert">{error}</p>}
            <Button full disabled={busy || cupNeedsWinner} onClick={submit}><Check />{busy ? 'Sending' : `Send to ${rival.name}`}</Button>
          </section>
        )}
      </div>
    </>
  );
}
