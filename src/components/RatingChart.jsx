import { useState } from 'react';
import { day } from '../lib/people.js';

const W = 360; const H = 210; const L = 34; const R = 14; const T = 12; const B = 26;

export default function RatingChart({ sessions, a, b }) {
  const [at, setAt] = useState(null);
  const values = sessions.flatMap((s) => [s.after[a.id], s.after[b.id]]).concat(1000);
  const step = 50;
  const lo = Math.floor(Math.min(...values) / step) * step;
  const hi = Math.ceil(Math.max(...values) / step) * step;
  const x = (i) => L + (i / sessions.length) * (W - L - R);
  const y = (v) => T + ((hi - v) / (hi - lo || 1)) * (H - T - B);
  const path = (id) => `M${x(0)} ${y(1000)}${sessions.map((s, i) => `L${x(i + 1)} ${y(s.after[id])}`).join('')}`;
  const ticks = []; for (let v = lo; v <= hi; v += step) ticks.push(v);
  const shown = at ?? sessions.length;
  const s = sessions[shown - 1];
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setAt(Math.max(1, Math.min(sessions.length, Math.round(((px - L) / (W - L - R)) * sessions.length))));
  };
  return (
    <figure className="stack">
      <figcaption className="between small"><span className="legend">{[a, b].map((p) => <span key={p.id} style={{ '--own': `var(--mark-${p.surfaceKey})` }}>{p.name} <b className="num">{s.after[p.id]}</b></span>)}</span><span className="soft">{day(s.date)}</span></figcaption>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ratings over ${sessions.length} sessions. Now ${a.name} ${sessions.at(-1).after[a.id]}, ${b.name} ${sessions.at(-1).after[b.id]}.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
        {ticks.map((v) => <g key={v}><path d={`M${L} ${y(v)}H${W - R}`} stroke="var(--line)" strokeWidth={v === 1000 ? 2 : 1} /><text x={L - 7} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        <text x={x(1)} y={H - 6}>{day(sessions[0].date)}</text><text x={W - R} y={H - 6} textAnchor="end">{day(sessions.at(-1).date)}</text>
        <path d={`M${x(shown)} ${T}V${H - B}`} stroke="var(--soft)" strokeWidth="1" opacity={at ? 0.7 : 0} />
        {[b, a].map((p) => <g key={p.id}><path d={path(p.id)} fill="none" stroke={`var(--mark-${p.surfaceKey})`} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(shown)} cy={y(s.after[p.id])} r="5.5" fill={`var(--mark-${p.surfaceKey})`} stroke="var(--card)" strokeWidth="2" /></g>)}
      </svg>
    </figure>
  );
}
