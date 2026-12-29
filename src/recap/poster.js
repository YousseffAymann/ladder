// Draws the 1080 x 1920 share poster. What you see on the last slide is the file.
import { signed } from '../lib/people.js';

const FAMILY = '"Archivo Variable", system-ui, sans-serif';
const W = 1080;
const H = 1920;
const PAD = 84;

function font(c, size, weight = 800, wide = true) {
  c.font = `${weight} ${size}px ${FAMILY}`;
  if (wide) c.font = `${weight} expanded ${size}px ${FAMILY}`; // ignored where unsupported
}
function fit(c, text, size, max, weight) {
  let s = size;
  font(c, s, weight);
  while (c.measureText(text).width > max && s > 24) { s -= 4; font(c, s, weight); }
  return s;
}
function ball(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, '#F6FFA0'); g.addColorStop(0.4, '#DDF247'); g.addColorStop(1, '#A9BE1E');
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = g; c.fill(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = r * 0.085;
  for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * r * 1.28, y, r * 1.02, 0, 7); c.stroke(); }
  c.restore();
}

const toBlob = (canvas) => new Promise((ok, no) => { canvas.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png'); });

// Two halves of one court, each in its owner's color.
function drawRivalry(c, { r, byId, meId }) {
  const rival = r.ids.find((id) => id !== meId);
  const half = (id, y, up) => {
    const p = byId[id];
    const s = r.stats[id];
    c.fillStyle = p.surface.court;
    c.fillRect(0, y, W, 810);
    c.strokeStyle = 'rgba(255,255,255,.2)';
    c.lineWidth = 10;
    c.strokeRect(36, up ? 36 : y - 40, W - 72, 810);
    c.beginPath(); c.moveTo(W - 230, y); c.lineTo(W - 230, y + 810); c.stroke();
    c.fillStyle = '#fff';
    const base = up ? 566 : y + 522;
    const n = String(s.won);
    fit(c, n, 520, W * 0.62, 860);
    c.fillText(n, PAD - 6, base);
    const wide = c.measureText(n).width;
    font(c, 84, 780);
    c.fillText(s.won === 1 ? 'win' : 'wins', PAD + wide + 14, base);
    fit(c, p.name, 96, W - PAD * 2, 800);
    c.fillText(p.name, PAD, up ? 136 : y + 104);
    const line = `${r.traits[id].name}, ${r.traits[id].value} ${r.traits[id].line}`;
    let size = 46;
    do { font(c, size, 600, false); size -= 2; } while (c.measureText(line).width > W - PAD * 2 && size > 24);
    c.fillText(line, PAD, base + 88);
  };
  half(rival, 0, true);
  half(meId, 1110, false);
  c.fillStyle = '#DDF247';
  c.fillRect(0, 700, W, 410);
  c.fillStyle = '#26300A';
  const a = r.stats[meId];
  fit(c, String(r.year), 250, 700, 860);
  c.fillText(String(r.year), PAD - 8, 912);
  font(c, 48, 680, false);
  c.fillText(`${r.sessions.length} sessions, ${a.drawn} drawn. Sets ${r.stats[rival].setsWon}–${a.setsWon}.`, PAD, 996);
  c.fillText(r.champion ? `${byId[r.champion].name} holds No. 1.` : 'Nobody holds No. 1.', PAD, 1060);
  ball(c, W - PAD - 80, 830, 80);
}

export async function posterBlob({ r, byId, meId, kind }) {
  await Promise.all([document.fonts?.load(`800 100px ${FAMILY}`), document.fonts?.load(`800 expanded 100px ${FAMILY}`)]).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (kind === 'both') { drawRivalry(c, { r, byId, meId }); return toBlob(canvas); }
  const me = byId[meId];
  const s = r.stats[meId];
  const trait = r.traits[meId];
  c.fillStyle = me.surface.court;
  c.fillRect(0, 0, W, H);

  c.strokeStyle = 'rgba(255,255,255,.2)';
  c.lineWidth = 10;
  c.beginPath();
  for (const [x1, y1, x2, y2] of [[-120, H, 300, 850], [1200, H, 780, 850], [170, H, 400, 850], [910, H, 680, 850], [60, 850, 1020, 850]]) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
  c.stroke();

  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  const year = String(r.year);
  const big = fit(c, year, 470, W - PAD * 2 + 20, 850);
  c.fillText(year, PAD - 14, 150 + big * 0.72);
  const under = 150 + big * 0.72;
  ball(c, W - PAD - 62, under + 106, 62);

  font(c, 60, 680, false);
  c.fillText(`${me.name} was`, PAD, under + 128);
  const size = fit(c, trait.name, 150, W - PAD * 2);
  c.fillText(trait.name, PAD, under + 176 + size * 0.86);
  font(c, 54, 640, false);
  c.fillText(`${trait.value} ${trait.line}`, PAD, under + 266 + size * 0.86);

  const rows = [
    ['Sessions', `${s.played}`],
    ['Won, drawn, lost', `${s.won}–${s.drawn}–${s.lost}`],
    ['Sets won', `${s.setsWon} of ${s.setsWon + s.setsLost}`],
    ['Longest run at No. 1', `${s.longestReign}`],
    ['Best session', s.bestSession ? signed(s.bestSession.change) : '0'],
    ['Peak rating', `${s.peak}`],
  ];
  const top = 920;
  c.fillStyle = me.surface.deep;
  c.beginPath();
  if (c.roundRect) c.roundRect(PAD - 24, top, W - (PAD - 24) * 2, rows.length * 116 + 36, 48); else c.rect(PAD - 24, top, W - (PAD - 24) * 2, rows.length * 116 + 36);
  c.fill();
  rows.forEach(([label, value], i) => {
    const y = top + 18 + i * 116 + 76;
    c.fillStyle = 'rgba(255,255,255,.88)';
    font(c, 44, 560, false);
    c.textAlign = 'left';
    c.fillText(label, PAD + 24, y);
    c.fillStyle = '#fff';
    font(c, 62, 780);
    c.textAlign = 'right';
    c.fillText(value, W - PAD - 24, y + 4);
  });
  c.textAlign = 'left';

  if (r.champion) {
    const line = `No. 1: ${byId[r.champion].name}${r.table.length > 1 ? `, ${r.table[0].rating} to ${r.table[1].rating}` : ''}`;
    c.fillStyle = '#DDF247';
    fit(c, line, 58, W - PAD * 2, 760);
    c.fillText(line, PAD, 1748);
  }
  c.fillStyle = '#fff';
  font(c, 46, 780);
  c.fillText('Ladder', PAD, 1836);
  return toBlob(canvas);
}
