import { flick, thud } from './sound';

// The Projects stack: index cards on two binder rings. Lift the front card with the mouse and it turns over the rings;
// let go past the top and it swings round to the back of the stack, let go early and it drops back. A click, a tap or
// the keyboard flips it for you. The first time each card reaches the front, it gets stamped.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const easeInOut = (k: number) => 0.5 - Math.cos(Math.PI * k) / 2;

export function initCards(stack: HTMLElement) {
  const station = stack.closest<HTMLElement>('[data-station]')!;
  const cards = [...stack.querySelectorAll<HTMLElement>('[data-card]')];
  const order = cards.map((_, i) => i); // order[0] is the front card
  const live = Object.assign(document.createElement('span'), { className: 'sr-only' });
  live.setAttribute('aria-live', 'polite');
  stack.append(live);
  let busy = false;

  const front = () => cards[order[0]];
  const setAngle = (card: HTMLElement, deg: number) => {
    card.style.setProperty('--flip', `${deg.toFixed(2)}deg`);
    // the back is in shadow while it faces the visitor (90°–270°), darkest when it lies flat at 180°
    card.style.setProperty('--shade', Math.max(0, -Math.cos((deg * Math.PI) / 180)).toFixed(3));
  };

  function layout() {
    cards.forEach((card, i) => {
      const pos = order.indexOf(i);
      card.style.setProperty('--pos', String(pos));
      card.classList.toggle('is-top', pos === 0);
      if (pos && card.contains(document.activeElement)) stack.focus({preventScroll:true});
      card.inert = pos !== 0;
      card.setAttribute('aria-hidden',String(pos!==0)); // only the front card's link can be reached
    });
  }

  function stamp() {
    const card = front();
    if (!station.classList.contains('is-open') || card.dataset.stamped) return;
    card.dataset.stamped = 'pending'; // the class changes several times as the card opens: stamp once
    setTimeout(() => { if(!station.classList.contains('is-open')||front()!==card){delete card.dataset.stamped;return;}
      card.dataset.stamped='1';card.classList.add('is-stamped'); thud(); }, reduced.matches ? 0 : 140);
  }

  function announce() {
    live.textContent = `${front().getAttribute('aria-label')}`;
  }

  /** Run the card's angle from `from` to `to`; `at` fires once as it passes `mark` degrees. */
  function swing(card: HTMLElement, from: number, to: number, ms: number, ease: (k: number) => number, mark: number, at: () => void, done: () => void) {
    busy = true;
    card.classList.add('is-flipping');
    let passed = false;
    const began = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / ms), angle = from + (to - from) * ease(k);
      setAngle(card, angle);
      if (!passed && (to > from ? angle >= mark : angle <= mark)) { passed = true; at(); }
      if (k < 1) return requestAnimationFrame(step);
      setAngle(card, to % 360);
      void card.offsetWidth; // land on 0 without the transition spinning it back
      card.classList.remove('is-flipping');
      busy = false;
      done();
    };
    requestAnimationFrame(step);
  }

  function next(from = 0) {
    if (busy) return;
    const card = front();
    flick(0.9);
    const finish = () => { flick(0.3); stamp(); announce(); };
    if (reduced.matches) { order.push(order.shift()!); layout(); finish(); return; }
    // over the rings and round behind the others: once it is past the top it belongs at the back
    swing(card, from, 360, Math.max(260, 620 * (360 - from) / 360), easeInOut, 190, () => { order.push(order.shift()!); layout(); }, finish);
  }

  function previous() {
    if (busy) return;
    const card = cards[order.at(-1)!];
    flick(0.9);
    const finish = () => { flick(0.3); stamp(); announce(); };
    if (reduced.matches) { order.unshift(order.pop()!); layout(); finish(); return; }
    card.classList.add('is-flipping');
    setAngle(card, 360);
    swing(card, 360, 0, 620, easeInOut, 170, () => { order.unshift(order.pop()!); layout(); }, finish);
  }

  function dropBack(from: number) {
    // gravity takes it back onto the stack, with the small slap of card on card
    swing(front(), from, 0, 120 + from * 2.2, (k) => k * k, -1, () => {}, () => flick(0.35));
  }

  // drag (mouse and pen only: on a phone a vertical drag is the page scroll, so a tap flips instead)
  let drag: { y: number; t: number; angle: number; lifted: boolean; height: number } | null = null, suppressClick = false;
  stack.addEventListener('pointerdown', (e) => {
    const card = (e.target as Element).closest<HTMLElement>('[data-card]');
    if (busy || e.pointerType === 'touch' || e.button !== 0 || card !== front() || (e.target as Element).closest('a')) return;
    drag = { y: e.clientY, t: performance.now(), angle: 0, lifted: false, height: card.offsetHeight };
    try { card.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  stack.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = drag.y - e.clientY;
    if (!drag.lifted && Math.abs(dy) < 4) return;
    if (!drag.lifted) { drag.lifted = true; front().classList.add('is-flipping'); }
    drag.angle = Math.min(175, Math.max(0, (dy / drag.height) * 190));
    setAngle(front(), drag.angle);
  });
  const end = (e: PointerEvent) => {
    if (!drag) return;
    const { lifted, angle, y, t } = drag;
    drag = null;
    if (!lifted) return;
    suppressClick = true;
    const speed = (y - e.clientY) / Math.max(1, performance.now() - t); // px per ms, upward positive
    if (angle > 80 || speed > 0.9) next(angle); else dropBack(angle);
  };
  stack.addEventListener('pointerup', end);
  stack.addEventListener('pointercancel', end);
  stack.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; return; }
    if ((e.target as Element).closest('a') || !(e.target as Element).closest('[data-card]')) return;
    next();
  });
  stack.addEventListener('keydown', (e) => {
    // Space, the up/down arrows and Page keys still scroll the ride: only Enter and left/right turn cards
    if ((e.target as Element).closest('a') && e.key === 'Enter') return; // a link keeps its own Enter
    if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); previous(); }
  });

  // the first card is stamped as the stack opens
  new MutationObserver(stamp).observe(station, { attributes: true, attributeFilter: ['class'] });
  layout();
}
