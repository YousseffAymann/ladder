import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Button, Tap } from '../components/ui.jsx';
import { buildRecap } from '../lib/engine.js';
import { buzz, feel, play, setFeel } from '../lib/feel.js';
import { buildDeck } from '../recap/deck.js';
import { startMusic } from '../recap/music.js';
import { Stage } from '../recap/stage.js';
import '../recap/recap.css';

export default function RecapPage() {
  const year = Number(useParams().year);
  const { timeline, byId, me } = useLeague();
  const navigate = useNavigate();
  // The show runs on the data it opened with, so a new score can't jolt it.
  const [deck] = useState(() => { const r = buildRecap(timeline, year); return r && buildDeck(r, byId, me); });
  const close = useCallback(() => navigate('/'), [navigate]);
  if (!deck) return <div className="sheet" style={{ margin: 0 }}><div className="card empty"><h2>No sessions in {year}</h2><Button onClick={close}>Go to the ladder</Button></div></div>;
  return <Show deck={deck} year={year} close={close} />;
}

function Show({ deck, year, close }) {
  const still = useReducedMotion();
  const [turn, setTurn] = useState({ at: 0, dir: 1, id: 0 });
  const [stopped, setStopped] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [open, setOpen] = useState({});
  const [sound, setSound] = useState(feel.sound);
  const music = useRef(null);
  const press = useRef({ timer: 0, held: false });
  const keys = useRef(false);
  const slide = deck[turn.at];
  const last = deck.length - 1;
  const paused = stopped || holding || hidden;
  const waiting = slide.gate && !open[turn.id];

  const move = useCallback((d) => setTurn((t) => {
    const at = Math.max(0, Math.min(last, t.at + d));
    return at === t.at ? t : { at, dir: d, id: t.id + 1 };
  }), [last]);
  const tap = (d, e) => {
    if (press.current.held) { press.current.held = false; return; }
    buzz('tap'); play.hit(0.45); setStopped(false); keys.current = e.detail === 0; move(d);
  };
  const stage = useMemo(() => ({ paused, still, release: () => setOpen((o) => ({ ...o, [turn.id]: true })) }), [paused, still, turn.id]);

  useEffect(() => {
    if (!sound) return undefined;
    music.current = startMusic();
    return () => { music.current.stop(); music.current = null; };
  }, [sound]);
  useEffect(() => { music.current?.energy(slide.energy); }, [slide, sound]);
  useEffect(() => { music.current?.duck(paused); }, [paused, sound]);
  useEffect(() => {
    const see = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', see);
    return () => document.removeEventListener('visibilitychange', see);
  }, []);
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const was = meta?.getAttribute('content');
    return () => { if (was) meta.setAttribute('content', was); };
  }, []);
  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', slide.color); }, [slide]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'Escape') close();
      if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); setStopped((v) => !v); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [move, close]);

  // Someone stepping through with the keyboard keeps their place.
  useEffect(() => { if (keys.current) { keys.current = false; document.querySelector(`[data-next="${turn.id}"]`)?.focus({ preventScroll: true }); } }, [turn.id]);

  const down = (e) => {
    if (!e.target.closest('.rc-zone')) return;
    press.current.held = false;
    clearTimeout(press.current.timer);
    press.current.timer = setTimeout(() => { press.current.held = true; setHolding(true); }, 240);
  };
  const up = () => { clearTimeout(press.current.timer); setHolding(false); };
  useEffect(() => { const p = press.current; return () => clearTimeout(p.timer); }, []);

  const { Slide } = slide;
  const from = turn.dir > 0 ? '100% 62%' : '0% 62%';
  return (
    <Stage.Provider value={stage}>
      <div className="recap" data-paused={paused || undefined} style={{ color: slide.ink, background: slide.color }} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={(e) => e.preventDefault()}>
        <AnimatePresence initial={false}>
          <motion.section
            key={turn.id} className={`rc-slide on-${slide.ink === '#fff' ? 'dark' : 'light'}`} aria-label={`Slide ${turn.at + 1} of ${deck.length}`} data-slide={slide.id} style={{ zIndex: turn.id, background: slide.color, color: slide.ink }}
            initial={still ? { opacity: 0 } : { clipPath: `circle(0% at ${from})` }} animate={still ? { opacity: 1 } : { clipPath: `circle(150% at ${from})` }}
            exit={{ opacity: 0.999, transition: { duration: still ? 0.2 : 0.6 } }} transition={{ duration: still ? 0.2 : 0.55, ease: [0.4, 0, 0.15, 1] }}
          >
            <div className="rc-zones">
              <Tap quiet className="rc-zone"><button aria-label="Previous slide" disabled={turn.at === 0} onClick={(e) => tap(-1, e)} /></Tap>
              <Tap quiet className="rc-zone"><button aria-label="Next slide" data-next={turn.id} disabled={turn.at === last} onClick={(e) => tap(1, e)} /></Tap>
            </div>
            <div className="rc-frame" aria-live="polite"><Slide {...slide.props} again={() => move(-last)} done={close} /></div>
          </motion.section>
        </AnimatePresence>
        <div className="rc-over">
          <div className="rc-bars" aria-hidden="true">{deck.map((d, i) => <i key={d.id}>{i < turn.at && <i className="full" />}{i === turn.at && (still || !d.ms ? <i className="full" /> : <i key={turn.id} className={waiting ? 'wait' : 'run'} style={{ animationDuration: `${d.ms}ms` }} onAnimationEnd={() => move(1)} />)}</i>)}</div>
          <div className="rc-top">
            <b className="num">{year}</b><span className="grow" />
            <Tap quiet><button className="round" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} onClick={() => { setFeel({ sound: !sound }); setSound(!sound); }}>{sound ? <Volume2 /> : <VolumeX />}</button></Tap>
            {!still && <Tap quiet><button className="round" aria-label={stopped ? 'Play' : 'Pause'} onClick={() => setStopped(!stopped)}>{stopped ? <Play /> : <Pause />}</button></Tap>}
            <Tap><button className="round" aria-label="Close" onClick={close}><X /></button></Tap>
          </div>
        </div>
      </div>
    </Stage.Provider>
  );
}
