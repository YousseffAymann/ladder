import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { buzz, isIOS, play, feel } from '../lib/feel.js';
import { cover, leaveArt, reveal } from '../lib/opening.js';

// iOS only gives web pages a haptic when a finger lands on a native switch, so
// on iPhone an invisible one sits over the control and passes the tap along.
export function Tap({ children, full, className = '', kind = 'tap', quiet = false }) {
  const wrap = useRef(null);
  const native = isIOS && feel.haptics;
  const respond = () => { buzz(kind); if (!quiet) play.tick(0.5); };
  return (
    <span ref={wrap} className={`tap ${full ? 'full' : ''} ${className}`} onClickCapture={native ? undefined : respond}>
      {children}
      {native && (
        <input
          type="checkbox" tabIndex={-1} aria-hidden="true" ref={(el) => el?.setAttribute('switch', '')}
          onChange={() => {
            const target = wrap.current?.querySelector('button, a');
            if (!target || target.disabled) return;
            if (!quiet) play.tick(0.5);
            target.click();
          }}
        />
      )}
    </span>
  );
}

export function Button({ look = '', full, kind, quiet, className = '', children, type = 'button', ...rest }) {
  return <Tap full={full} kind={kind} quiet={quiet}><button type={type} className={`btn ${look} ${className}`} {...rest}>{children}</button></Tap>;
}

// Press and hold: builds, runs backwards if released early, then bursts.
export function HoldButton({ onDone, children, holding = 'Keep holding', disabled, ms = 850 }) {
  const el = useRef(null);
  const state = useRef({ p: 0, dir: 0, frame: 0, last: 0, swell: null, step: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    const s = state.current;
    return () => { cancelAnimationFrame(s.frame); s.swell?.stop(); };
  }, []);

  const loop = (now) => {
    const s = state.current;
    const dt = Math.min(40, now - s.last);
    s.last = now;
    s.p = Math.max(0, Math.min(1, s.p + (s.dir * dt) / (s.dir > 0 ? ms : ms / 2.2)));
    el.current?.style.setProperty('--p', s.p);
    if (el.current) el.current.dataset.on = s.p > 0.5 ? '1' : '0';
    s.swell?.set(s.p);
    const step = Math.floor(s.p * 7);
    if (s.dir > 0 && step !== s.step) buzz('tick');
    s.step = step;
    if (s.p >= 1) {
      s.dir = 0; s.p = 0; s.swell?.stop(); s.swell = null;
      setActive(false);
      buzz('success');
      onDone();
      setTimeout(() => el.current?.style.setProperty('--p', 0), 400);
      return;
    }
    if (s.p > 0 || s.dir > 0) s.frame = requestAnimationFrame(loop);
  };
  const press = () => {
    const s = state.current;
    if (disabled || s.dir > 0) return;
    s.dir = 1; s.last = performance.now(); s.swell = play.swell() || null;
    setActive(true);
    cancelAnimationFrame(s.frame);
    s.frame = requestAnimationFrame(loop);
  };
  const release = () => {
    const s = state.current;
    if (s.dir <= 0) return;
    s.dir = -1; s.swell?.stop(); s.swell = null;
    setActive(false);
  };
  const isKey = (e) => e.key === ' ' || e.key === 'Enter';
  return (
    <button
      type="button" ref={el} className="hold" disabled={disabled}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); press(); }}
      onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) press(); } }}
      onKeyUp={(e) => { if (isKey(e)) release(); }} onBlur={release}
    >
      <i /><span>{active ? holding : children}</span>
    </button>
  );
}

export function Sheet({ open, onClose, title, children }) {
  const drag = useDragControls();
  const id = useId();
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll('button:not(:disabled), input:not([tabindex="-1"]), textarea, select, a[href]')];
      const edge = e.shiftKey ? items[0] : items.at(-1);
      if (items.length && document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? items.at(-1) : items[0]).focus(); }
    };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; before?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && [
        <motion.div key="scrim" className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />,
        <motion.div
          key="sheet" ref={box} className="modal" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} style={{ outline: 'none' }}
          initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.06, bottom: 1 }}
          onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 550) onClose(); }}
        >
          <div className="grab" onPointerDown={(e) => drag.start(e)} />
          <h2 id={id} style={{ fontSize: '1.375rem' }}>{title}</h2>
          {children}
        </motion.div>,
      ]}
    </AnimatePresence>,
    document.body,
  );
}

export function Avatar({ player, size = 44 }) {
  return (
    <span className="avatar" aria-hidden="true" style={{ '--size': `${size}px`, '--own': player?.surface?.court }}>
      {player?.profileImage ? <img src={player.profileImage} alt="" referrerPolicy="no-referrer" /> : player?.initials || '?'}
    </span>
  );
}

export function CountUp({ value, from = value, format = (n) => n, delay = 0 }) {
  const [shown, setShown] = useState(from);
  const still = useReducedMotion();
  const last = useRef(from);
  useEffect(() => {
    const run = animate(last.current, value, {
      duration: still ? 0 : 0.9, delay: still ? 0 : delay, ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => { last.current = v; setShown(Math.round(v)); },
    });
    return () => run.stop();
  }, [value, delay, still]);
  return <>{format(shown)}</>;
}

export function Mark(props) {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...props}>
      <g stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M7 24 9 3M19 24 17 3" /><path d="M8.6 9h8.8M8 14.5h10M7.6 20h10.8" strokeWidth="2.2" /></g>
      <circle cx="13" cy="4.6" r="4.2" fill="#DDF247" />
    </svg>
  );
}

// index.html draws this same ladder for the opening, so keep the two alike.
export function Rungs() {
  const id = useId();
  return (
    <svg className="rungs" viewBox="0 0 360 330" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#E3E9F1" /><stop offset="1" stopColor="#9FACBD" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#AAB6C6" /></linearGradient>
      </defs>
      <path d="M128 326 245 326 330 340 200 344Z" opacity=".2" />
      {Array.from({ length: 9 }, (_, i) => { const half = 38 + i * 1.3125; return <rect key={i} x={180 - half} y={30 + i * 33.5} width={half * 2} height="9" rx="4" fill={`url(#${id}b)`} />; })}
      <path d="M134.500 4h11L134 328h-14ZM214.500 4h11L240 328h-14Z" fill={`url(#${id}a)`} />
    </svg>
  );
}

// The ladder with the ball on top. The opening lands on it, and leaves from it.
export function LadderArt() {
  const box = useRef(null);
  useLayoutEffect(() => { const el = box.current; return () => leaveArt(el); }, []);
  return <span className="art" ref={box} aria-hidden="true"><span><Rungs /><span className="tball"><i /></span></span></span>;
}

// The opening stays up while Loading is shown. Arrived sits beside a screen's
// content, so it only hands over once that content is really there.
export function Loading() { useLayoutEffect(cover, []); return <div className="gate" role="status"><span className="sr">Loading</span></div>; }
export function Arrived() { useEffect(() => { reveal(); }, []); return null; }

export function CourtLines() {
  return (
    <svg className="court-lines" viewBox="0 0 390 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeWidth="3.5"><path d="M-70 600 96 120h198l166 480M-10 600 122 120M400 600 268 120M57 330h276M195 330v-210" /><path d="M20 120h350" strokeWidth="6" /></g>
    </svg>
  );
}
