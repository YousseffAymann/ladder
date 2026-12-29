import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Avatar } from './ui.jsx';
import { buzz, play } from '../lib/feel.js';

const TOP = 11;
const BOTTOM = 89;

function Climber({ player, side, y, rating, first, small }) {
  const still = useReducedMotion();
  const spring = useSpring(y, { stiffness: 260, damping: 21, mass: 0.9 });
  const top = useTransform(spring, (v) => `${v}%`);
  // The higher you are, the closer the rails: keep the token on its rail.
  const inward = useTransform(spring, (v) => `${(side === 'left' ? 1 : -1) * ((BOTTOM - v) / (BOTTOM - TOP)) * 9}px`);
  useEffect(() => { if (still) spring.jump(y); else spring.set(y); }, [y, spring, still]);
  return (
    <motion.div className={`climber ${side}`} style={{ top, zIndex: first ? 3 : 2 }}>
      <motion.div className="disc" style={{ x: inward }}>
        <Avatar player={player} size={small ? 40 : 56} />
        {first && <motion.span key={player.id} className="crown num" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>1</motion.span>}
      </motion.div>
      <div className="tag"><b className="num">{rating}</b><span>{player.name}</span></div>
    </motion.div>
  );
}

export function LadderView({ climbers, ratings, leader, reach }) {
  // Same-side neighbours are nudged apart so a third or fourth player stays readable.
  const spots = useMemo(() => {
    const out = {};
    for (const side of [0, 1]) {
      const group = climbers.filter((_, i) => i % 2 === side)
        .map((p) => ({ id: p.id, y: BOTTOM - (((ratings[p.id] - (1000 - reach)) / (2 * reach)) * (BOTTOM - TOP)) }))
        .sort((a, b) => a.y - b.y);
      group.forEach((g, i) => { if (i && g.y - group[i - 1].y < 17) g.y = group[i - 1].y + 17; });
      const spill = group.length ? Math.max(0, group.at(-1).y - BOTTOM) : 0;
      group.forEach((g) => { out[g.id] = g.y - spill; });
    }
    return out;
  }, [climbers, ratings, reach]);
  const rungs = Array.from({ length: 9 }, (_, i) => i);
  return (
    <div className={`ladder ${climbers.length > 2 ? 'crowd' : ''}`} role="img" aria-label={climbers.map((p) => `${p.name} ${ratings[p.id]}`).join(', ')}>
      <svg className="rungs" viewBox="0 0 360 330" aria-hidden="true">
        <defs>
          <linearGradient id="rail" x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#E3E9F1" /><stop offset="1" stopColor="#9FACBD" /></linearGradient>
          <linearGradient id="rung" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#AAB6C6" /></linearGradient>
        </defs>
        <path d="M128 326 245 326 330 340 200 344Z" fill="#000" opacity=".2" />
        {rungs.map((i) => { const t = i / 8; const y = 30 + t * 268; const half = 38 + t * 10.5; return <rect key={i} x={180 - half} y={y} width={half * 2} height="9" rx="4" fill="url(#rung)" />; })}
        <path d="M134.500 4h11L134 328h-14Z" fill="url(#rail)" /><path d="M214.500 4h11L240 328h-14Z" fill="url(#rail)" />
      </svg>
      {climbers.map((p, i) => <Climber key={p.id} player={p} side={i % 2 ? 'right' : 'left'} y={spots[p.id]} rating={ratings[p.id]} first={leader === p.id} small={climbers.length > 2} />)}
    </div>
  );
}

// Drag through every session. Bars show how far ahead or behind you were.
export function Dial({ sessions, at, onChange, meId, label }) {
  const box = useRef(null);
  const [dragging, setDragging] = useState(false);
  const n = sessions.length;
  const leads = useMemo(() => sessions.map((s) => {
    const others = Object.entries(s.after).filter(([id]) => id !== meId).map(([, r]) => r);
    return (s.after[meId] ?? 1000) - Math.max(...others, -Infinity);
  }), [sessions, meId]);
  const most = Math.max(20, ...leads.map(Math.abs));
  const go = (next) => {
    const v = Math.max(0, Math.min(n, next));
    if (v === at) return;
    buzz('tick');
    play.tick(v ? 0.5 + leads[v - 1] / most / 2 : 0.5);
    onChange(v);
  };
  const fromPointer = (e) => {
    const r = box.current.getBoundingClientRect();
    go(Math.round(((e.clientX - r.left - 15) / (r.width - 30)) * n));
  };
  const pos = (i) => 15 + (i / n) * 330;
  return (
    <div
      ref={box} className="dial" role="slider" tabIndex={0} aria-label="Replay the rivalry" aria-valuemin={0} aria-valuemax={n} aria-valuenow={at} aria-valuetext={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); fromPointer(e); }}
      onPointerMove={(e) => { if (dragging) fromPointer(e); }}
      onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: n }[e.key];
        if (to !== undefined) { e.preventDefault(); go(to); }
      }}
    >
      <svg viewBox="0 0 360 76" preserveAspectRatio="none" aria-hidden="true">
        <path d="M15 38H345" stroke="#fff" strokeOpacity=".55" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {leads.map((lead, i) => { const h = Math.max(3, (Math.abs(lead) / most) * 32); return <rect key={sessions[i].id} x={pos(i + 1) - 4} y={lead >= 0 ? 38 - h : 38} width="8" height={h} rx="2" fill="#fff" opacity={i < at ? 0.95 : 0.36} />; })}
      </svg>
      <motion.div className="knob" animate={{ left: `calc(15px + (100% - 30px) * ${at / n})`, rotate: at * 48 }} initial={false} transition={{ type: 'spring', stiffness: 700, damping: 40 }} />
    </div>
  );
}
