import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import Scoreboard from './Scoreboard.jsx';
import { Button, CountUp } from './ui.jsx';
import { fromSide, headline, medalsFromSession } from '../lib/engine.js';
import { signed } from '../lib/people.js';
import { play } from '../lib/feel.js';
import { useLeague } from '../data/LeagueContext.jsx';

// The payoff after a score is confirmed. If No. 1 changed hands, the new
// leader's court floods over the old one.
export default function Moment({ session, meId, onClose }) {
  const { byId, timeline } = useLeague();
  const still = useReducedMotion();
  const mine = fromSide(session, meId);
  const name = (id) => byId[id]?.name || 'Player';
  const medals = medalsFromSession(timeline, meId, session.id);
  const from = byId[session.previousLeader || session.leader]?.surface.deep || '#183F96';
  const to = byId[session.leader]?.surface.court || '#2459C9';
  const good = mine.outcome === 'win' || (session.tookOver && session.leader === meId);

  useEffect(() => {
    const wait = setTimeout(() => {
      if (!good) { play.lose(); return; }
      play.win();
      if (still) return;
      const shot = { shapes: ['circle'], flat: true, colors: ['#DDF247', '#F6FFA0', '#FFFFFF'], scalar: 1.5, zIndex: 70, ticks: 160, gravity: 1.15 };
      confetti({ ...shot, particleCount: 36, angle: 62, spread: 48, startVelocity: 58, origin: { x: 0, y: 0.92 } });
      confetti({ ...shot, particleCount: 36, angle: 118, spread: 48, startVelocity: 58, origin: { x: 1, y: 0.92 } });
    }, 420);
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => { clearTimeout(wait); document.removeEventListener('keydown', key); };
  }, [good, still, onClose]);

  return createPortal(
    <motion.div className="moment" role="dialog" aria-modal="true" aria-label={headline(session, name)} style={{ '--from': from, '--to': to }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <motion.div className="flood" initial={{ clipPath: 'circle(0% at 50% 100%)' }} animate={{ clipPath: 'circle(150% at 50% 100%)' }} transition={{ delay: 0.3, duration: still ? 0 : 0.9, ease: [0.3, 0.7, 0.2, 1] }} />
      <div className="inside on-court">
        <h1 className="display">{headline(session, name)}</h1>
        <div>
          <div className="swing num"><CountUp from={0} value={mine.change} format={signed} delay={0.5} /></div>
          <p>You’re on <b className="num"><CountUp from={mine.before[meId]} value={mine.after[meId]} delay={0.5} /></b>{session.leader === meId ? ' and No. 1.' : `. ${name(session.leader)} is No. 1.`}</p>
        </div>
        <Scoreboard sets={mine.sets} top={byId[meId]} bottom={byId[mine.opponentId]} />
        {medals.length > 0 && (
          <p>{medals.length === 1 ? 'New medal: ' : 'New medals: '}<b>{medals.map((m) => m.name).join(', ')}</b></p>
        )}
        <Button look="white" full onClick={onClose} autoFocus>See the ladder</Button>
      </div>
    </motion.div>,
    document.body,
  );
}
