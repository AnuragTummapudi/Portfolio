import { crackle } from './sound';

// A peelable vinyl sticker. Grab it anywhere: the nearest point of its edge lifts and follows the pointer.
// The fold is the perpendicular bisector between where the edge started (S) and where it is now (P):
// the face is clipped to the side still stuck down, and the backing is drawn on the lifted side,
// reflected across the fold. Let go early and it lays back down; pull far enough and it comes away.
type V = { x: number; y: number };
const KEY = 'at:sticker-peeled';
const TILT = (-9 * Math.PI) / 180; // matches the CSS rotate(-9deg)
const REST = { x: 0.85, y: 0.85 }; // the corner that never quite stuck down: lifted a hair at rest, so it reads as peelable
// shortcut: storage can throw when cookies are blocked; then the peel just isn't remembered
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const store = () => { try { localStorage.setItem(KEY, '1'); } catch { /* not remembered */ } };

export function initSticker(spot: HTMLElement) {
  const sticker = spot.querySelector<HTMLButtonElement>('[data-sticker]')!;
  const face = spot.querySelector<HTMLElement>('[data-sticker-face]')!;
  const flap = spot.querySelector<HTMLElement>('[data-sticker-flap]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const note = spot.querySelector<HTMLElement>('.st-note');
  if (stored()) { sticker.hidden = true; spot.classList.add('is-peeled'); return; }

  let size = 0, start: V | null = null, grab: V = { x: 0, y: 0 }, tip: V = { x: 0, y: 0 }, travelled = 0, nextTick = 8;
  let tap = false, peeling = false;
  let dir: V = { x: 0.7, y: 0.7 };
  let last = { x: 0, y: 0, t: 0 }, velocity = { x: 0, y: 0 };

  /** Screen point → the sticker's own unrotated coordinates (0..size). */
  function local(clientX: number, clientY: number): V {
    const box = sticker.getBoundingClientRect();
    const dx = clientX - (box.left + box.width / 2), dy = clientY - (box.top + box.height / 2);
    const c = Math.cos(-TILT), s = Math.sin(-TILT);
    return { x: dx * c - dy * s + size / 2, y: dx * s + dy * c + size / 2 };
  }

  function render(S: V, P: V) {
    const dx = P.x - S.x, dy = P.y - S.y, d = Math.hypot(dx, dy);
    if (d < 0.5) { face.style.clipPath = ''; flap.style.display = ''; return; }
    const n = { x: dx / d, y: dy / d }, t = { x: -n.y, y: n.x }, M = { x: (S.x + P.x) / 2, y: (S.y + P.y) / 2 }, far = size * 4;
    const pt = (a: number, b: number) => `${(M.x + t.x * a + n.x * b).toFixed(2)}px ${(M.y + t.y * a + n.y * b).toFixed(2)}px`;
    face.style.clipPath = `polygon(${pt(far, 0)}, ${pt(-far, 0)}, ${pt(-far, far)}, ${pt(far, far)})`; // still stuck
    flap.style.clipPath = `polygon(${pt(far, 0)}, ${pt(-far, 0)}, ${pt(-far, -far)}, ${pt(far, -far)})`; // lifted
    const k = 2 * (M.x * n.x + M.y * n.y); // reflection across the fold: X' = X − 2((X−M)·n)n
    flap.style.transform = `matrix(${1 - 2 * n.x * n.x}, ${-2 * n.x * n.y}, ${-2 * n.x * n.y}, ${1 - 2 * n.y * n.y}, ${k * n.x}, ${k * n.y})`;
    flap.style.setProperty('--fold', `${(Math.atan2(n.y, n.x) * 180) / Math.PI + 90}deg`);
    flap.style.display = 'block';
  }

  function rest(ease = 0) {
    size = sticker.offsetWidth;
    if (!size) return;
    const S = { x: size * REST.x, y: size * REST.y }, began = performance.now();
    const step = (now: number) => {
      if (start || peeling) return; // grabbed again meanwhile
      const k = ease ? Math.min(1, (now - began) / ease) : 1, lift = size * 0.05 * (1 - Math.pow(1 - k, 2));
      render(S, { x: S.x - lift, y: S.y - lift });
      if (k < 1) requestAnimationFrame(step);
    };
    step(began);
  }
  rest();
  new ResizeObserver(() => { if (!start && !peeling) rest(); }).observe(sticker);

  function settle() {
    // lay the lifted edge back down with a quick, slightly springy return
    const from = { ...tip }, S = start!, began = performance.now();
    start = null;
    const step = (now: number) => {
      if (start || peeling) return;
      const k = Math.min(1, (now - began) / 260), e = 1 - Math.pow(1 - k, 3);
      render(S, { x: from.x + (S.x - from.x) * e, y: from.y + (S.y - from.y) * e });
      if (k < 1) requestAnimationFrame(step); else rest(180);
    };
    requestAnimationFrame(step);
  }

  function release() {
    start = null;
    peeling = true;
    // it comes away and tumbles off the card with the pointer's throw, then the note underneath is there
    store();
    spot.classList.add('is-peeled');
    sticker.classList.add('is-free');
    face.style.clipPath = ''; flap.style.display = '';
    for (let i = 0; i < 5; i++) setTimeout(() => crackle(1.2), i * 14);
    const gone = () => {
      if (document.activeElement === sticker) note?.focus({ preventScroll: true });
      sticker.hidden = true;
    }; // keyboard users land on what it revealed
    if (reduced.matches) { gone(); return; }
    let x = 0, y = 0, vx = velocity.x * 0.6 + 120, vy = Math.min(velocity.y * 0.6, -260), spin = -9, vs = vx * 0.35, prev = performance.now();
    const fly = (now: number) => {
      const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
      vy += 2600 * dt; x += vx * dt; y += vy * dt; spin += vs * dt;
      sticker.style.transform = `translate(${x}px, ${y}px) rotate(${spin}deg) scale(${Math.max(0.85, 1 - y / 3000)})`;
      sticker.style.opacity = String(Math.max(0, 1 - y / 700));
      if (y < 800) requestAnimationFrame(fly); else gone();
    };
    requestAnimationFrame(fly);
  }

  sticker.addEventListener('pointerdown', (e) => {
    if (peeling || !e.isPrimary || e.button !== 0) return;
    tap = false;
    e.stopPropagation(); // the card's flick-to-swing should not see this drag
    size = sticker.offsetWidth;
    const p = local(e.clientX, e.clientY), c = size / 2;
    const away = Math.hypot(p.x - c, p.y - c) || 1;
    dir = away < 2 ? { x: 0.7, y: 0.7 } : { x: (p.x - c) / away, y: (p.y - c) / away };
    start = { x: c + dir.x * c, y: c + dir.y * c }; // the edge nearest the finger lifts
    grab = p; tip = { ...start }; travelled = 0; nextTick = 6;
    last = { x: e.clientX, y: e.clientY, t: performance.now() };
    sticker.setPointerCapture(e.pointerId);
  });
  sticker.addEventListener('pointermove', (e) => {
    if (peeling || !e.isPrimary) return;
    const box = sticker.getBoundingClientRect();
    sticker.style.setProperty('--sx', `${((e.clientX - box.left) / box.width) * 100}%`);
    sticker.style.setProperty('--sy', `${((e.clientY - box.top) / box.height) * 100}%`);
    if (!start) return;
    const p = local(e.clientX, e.clientY);
    // pulling outward still peels: the outward part of the pull is turned back over the sticker, so the fold always rolls across it
    let vx = p.x - grab.x, vy = p.y - grab.y;
    const out = vx * dir.x + vy * dir.y;
    if (out > 0) { vx -= 2 * out * dir.x; vy -= 2 * out * dir.y; }
    const next = { x: start.x + vx, y: start.y + vy };
    travelled += Math.hypot(next.x - tip.x, next.y - tip.y);
    tip = next;
    const now = performance.now(), dt = Math.max(1, now - last.t);
    velocity = { x: ((e.clientX - last.x) / dt) * 1000, y: ((e.clientY - last.y) / dt) * 1000 };
    last = { x: e.clientX, y: e.clientY, t: now };
    // adhesive lets go in little ticks, faster when pulled faster
    if (travelled > nextTick) { crackle(Math.min(1.3, 0.5 + Math.hypot(velocity.x, velocity.y) / 1500)); nextTick = travelled + 5 + Math.random() * 9; }
    render(start, tip);
  });
  const end = (e: PointerEvent) => {
    if (!start || !e.isPrimary) return;
    if (e.type === 'pointercancel') { settle(); return; }
    // A short press uses the same full peel as Enter. Partial drags still lay back down.
    tap = travelled < 6;
    if (tap) { start = null; return; }
    if (Math.hypot(tip.x - start.x, tip.y - start.y) > size * 0.95) release(); else settle();
  };
  sticker.addEventListener('pointerup', end);
  sticker.addEventListener('pointercancel', end);
  sticker.addEventListener('click', (e) => {
    if (peeling || start || (e.detail !== 0 && !tap)) return;
    peeling = true;
    size = sticker.offsetWidth;
    if (reduced.matches) { velocity = { x: 0, y: 0 }; release(); return; }
    const corner = { x: size * REST.x, y: size * REST.y };
    const began = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 650);
      render(corner, { x: corner.x - size * 1.1 * k, y: corner.y - size * 1.1 * k });
      if (Math.random() < 0.5) crackle(0.8);
      if (k < 1) requestAnimationFrame(step); else { velocity = { x: -200, y: -400 }; release(); }
    };
    requestAnimationFrame(step);
  });
}
