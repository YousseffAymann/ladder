// The opening is drawn by index.html before the app has loaded. This hands it
// over: the ladder and the ball fly to where they live on the first screen.
import { useSyncExternalStore } from 'react';

const page = document.documentElement;
const splash = document.getElementById('splash');
const part = (name) => splash.querySelector(name);
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

let turn = 0; // goes up each time the plan changes, so an older hand-over stops
let up = true;
let opened = false;
let flights = [];
let lastArt = null;
const watchers = new Set();
const setOpened = (v) => { if (opened !== v) { opened = v; watchers.forEach((f) => f()); } };

export const useOpened = () => useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => opened);
export function whenOpened(run) {
  if (opened) { run(); return; }
  const check = () => { if (opened) { watchers.delete(check); run(); } };
  watchers.add(check);
}

const fly = (el, frames, ms, easing = 'cubic-bezier(.3,.85,.25,1)', delay = 0) => {
  const a = el.animate(frames, { duration: ms, easing, delay, fill: 'both' });
  flights.push(a);
  return a;
};
const now = (el) => { const t = getComputedStyle(el).transform; return t === 'none' ? 'translateY(0)' : t; };

// Where the ladder and ball sit on a login or message screen, kept for the moment that screen goes away.
const readArt = (el) => ({ ladder: el.querySelector('svg').getBoundingClientRect(), ball: el.querySelector('.tball').getBoundingClientRect(), at: performance.now() });
export const leaveArt = (el) => { lastArt = readArt(el); };

function toLadder(rect) {
  const home = part('.rig');
  return `translate(${rect.left - home.offsetLeft}px, ${rect.top - home.offsetTop}px) scale(${rect.width / home.offsetWidth})`;
}
function toBall(rect) {
  const box = part('.fly');
  const c = middle(rect);
  // The drop starts one ball above the ladder's box, scaled around its own middle.
  return `translate(${c.x - box.offsetLeft - box.offsetWidth / 2}px, ${c.y - box.offsetTop + 35}px) scale(${rect.width / 70})`;
}

async function finish(mine) {
  if (mine !== turn) return;
  splash.hidden = true;
  setOpened(true);
  flights.forEach((a) => a.cancel());
  flights = [];
  page.classList.remove('leaving', 'stood');
  page.classList.add('landed');
  await wait(900);
  if (mine === turn) page.classList.remove('landed');
}

// The first screen is on the page: let the climb end, then hand over.
export async function reveal() {
  if (!up || page.classList.contains('dead')) return;
  up = false;
  turn += 1;
  const mine = turn;
  const climb = part('.drop').getAnimations().find((a) => a.animationName === 'climb');
  const arriving = flights.map((a) => a.finished);
  await Promise.race([Promise.all([climb?.finished, ...arriving]).catch(() => {}), wait(1300)]);
  await Promise.race([document.fonts.load('800 1em "Archivo Variable"').catch(() => {}), wait(1200)]);
  if (mine !== turn) return;
  try { sessionStorage.setItem('ladder.opened', '1'); sessionStorage.removeItem('ladder.tries'); } catch { /* private mode */ }

  const ladder = document.querySelector('.hero .rungs');
  const button = document.querySelector('.nav .ball');
  const art = document.querySelector('.art');
  const still = calm();
  const [drop, squash, seams, rig] = ['.drop', '.squash', '.tball i', '.rig'].map(part);
  const from = now(drop);
  const flat = now(squash);
  const turned = new DOMMatrix(getComputedStyle(seams).transform);
  const angle = (Math.atan2(turned.b, turned.a) * 180) / Math.PI;

  page.classList.remove('up');
  page.classList.add('leaving');
  if (still) {
    setOpened(true);
    await Promise.race([fly(splash, [{ opacity: 1 }, { opacity: 0 }], 160, 'linear').finished, wait(400)]).catch(() => {});
    finish(mine);
    return;
  }

  fly(part('.note'), [{ opacity: 1 }, { opacity: 0 }], 120, 'linear');
  fly(part('.back'), [{ opacity: 1 }, { opacity: 0 }], art ? 380 : 460, 'ease-in-out', 60);
  rig.querySelectorAll('b').forEach((b) => fly(b, [{ opacity: getComputedStyle(b).opacity }, { opacity: 0 }], 160, 'linear'));
  let length = 420;
  if (art) {
    const spot = readArt(art);
    length = 620;
    fly(rig, [{ transform: 'none' }, { transform: toLadder(spot.ladder) }], length);
    fly(rig.querySelector('path'), [{ opacity: 0.2 }, { opacity: 0 }], 200, 'linear');
    fly(drop, [{ transform: from }, { transform: toBall(spot.ball) }], length);
    fly(squash, [{ transform: flat }, { transform: 'none' }], 200);
    fly(seams, [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(340deg)' }], length);
  } else {
    // The ladder stands first, so the players climb on in front of it.
    if (ladder) {
      fly(rig, [{ transform: 'none' }, { transform: toLadder(ladder.getBoundingClientRect()) }], 440).finished.then(() => {
        if (mine !== turn) return;
        page.classList.add('stood');
        fly(rig, [{ opacity: 0 }, { opacity: 0 }], 1);
        setOpened(true);
      }).catch(() => {});
    } else fly(rig, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px)', opacity: 0 }], 280, 'ease-in');
    if (button) {
      // One last leap, then down into the button that adds a score.
      length = 640;
      fly(drop, [
        { transform: from, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: `translateY(-46px) ${from}`, offset: 0.34, easing: 'cubic-bezier(.55,0,.85,.45)' },
        { transform: toBall(button.getBoundingClientRect()) },
      ], length, 'linear');
      fly(squash, [{ transform: flat }, { transform: 'scale(.94, 1.07)', offset: 0.2 }, { transform: 'none', offset: 0.4 }, { transform: 'scale(.93, 1.08)' }], length, 'linear');
      fly(seams, [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(360deg)' }], length, 'ease-out');
    } else {
      fly(drop, [{ transform: from, opacity: 1 }, { transform: `translateY(-90px) ${from}`, opacity: 0 }], 380, 'ease-out');
    }
  }
  await Promise.race([Promise.all(flights.map((a) => a.finished)).catch(() => {}), wait(length + 500)]);
  finish(mine);
}

// Something still has to load (right after signing in): bring the ladder back.
export function cover() {
  if (up) return;
  up = true;
  turn += 1;
  flights.forEach((a) => a.cancel());
  flights = [];
  page.classList.remove('leaving', 'stood', 'landed');
  page.classList.add('up', 'again');
  splash.hidden = false;
  setOpened(false);
  if (calm()) return;
  if (lastArt && performance.now() - lastArt.at < 400) {
    fly(part('.rig'), [{ transform: toLadder(lastArt.ladder) }, { transform: 'none' }], 520);
    // The ball keeps bouncing while its whole box travels.
    const box = part('.fly');
    const size = lastArt.ball.width / 70;
    const c = middle(lastArt.ball);
    const x = c.x - box.offsetLeft - (size * box.offsetWidth) / 2;
    const y = c.y - box.offsetTop - size * ((box.offsetWidth / 360) * 30 - 35);
    fly(box, [{ transform: `translate(${x}px, ${y}px) scale(${size})` }, { transform: 'none' }], 520);
  } else {
    fly(splash, [{ opacity: 0 }, { opacity: 1 }], 200, 'linear');
  }
}
