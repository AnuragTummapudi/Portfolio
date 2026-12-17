import { crackle, flick } from './sound';

// The Contact flyer's tear-off tabs. Pull one with the mouse and it rips along the top, one corner first; let go early
// and it hangs there, crooked. A click, a tap or the "Take one" button rips one for you. Taking one copies the email.
// Torn tabs stay torn on later visits; someone had already taken one before you came.
const KEY = 'at:tabs-torn';
const ALREADY = '4';
const RIP = 56; // px of pull before it comes away
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// storage can throw when cookies are blocked; then the flyer is simply fresh each visit
const stored = () => { try { return localStorage.getItem(KEY) ?? ALREADY; } catch { return ALREADY; } };
const store = (torn: string[]) => { try { localStorage.setItem(KEY, torn.join()); } catch { /* not remembered */ } };

export function initTabs(strip: HTMLElement) {
  const station = strip.closest<HTMLElement>('[data-station]')!;
  const slots = [...strip.querySelectorAll<HTMLElement>('[data-tab]')];
  const says = station.querySelector<HTMLElement>('[data-tabs-says]')!;
  let torn = stored().split(',');
  if (slots.every((s) => torn.includes(s.dataset.tab!))) torn = [ALREADY]; // they took the lot last time: he has put up a fresh one
  const left = () => slots.filter((s) => !torn.includes(s.dataset.tab!));
  const tabOf = (slot: HTMLElement) => slot.querySelector<HTMLElement>('.fl-tab')!;
  for (const s of slots) s.classList.toggle('is-gone', torn.includes(s.dataset.tab!));

  const taken = (slot: HTMLElement) => torn.includes(slot.dataset.tab!);
  const fit = () => station.getBoundingClientRect().width / station.offsetWidth || 1; // a short window shows the flyer smaller

  function copy() {
    says.textContent = ''; // so a second copy is announced too
    const done = (how: 'copied' | 'last' | 'failed') => requestAnimationFrame(() => { says.textContent = says.dataset[how]!; });
    Promise.resolve(navigator.clipboard?.writeText(strip.dataset.email!) ?? Promise.reject())
      .then(() => done(left().length ? 'copied' : 'last'), () => done('failed'));
  }

  function claim(slot: HTMLElement) {
    torn.push(slot.dataset.tab!);
    store(torn);
  }

  /** It comes off the flyer: only the ragged stub stays, the card jerks, and the loose tab is its own piece of paper. */
  function rip(slot: HTMLElement, side: number) {
    for (let i = 0; i < 9; i++) setTimeout(() => crackle(1.2), i * 13);
    flick(0.5);
    const box = slot.getBoundingClientRect(), css = getComputedStyle(slot), loose = slot.cloneNode(true) as HTMLElement;
    loose.removeAttribute('data-tab');
    loose.classList.add('is-loose');
    loose.ariaHidden = 'true';
    Object.assign(loose.style, { left: `${box.left}px`, top: `${box.top}px`, width: css.width, height: css.height, scale: String(fit()), color: css.color });
    for (const v of ['--stock', '--ink']) loose.style.setProperty(v, css.getPropertyValue(v));
    document.body.append(loose);
    slot.className = slot.className.replace(/ ?is-(held|torn)/g, '');
    slot.classList.add('is-gone');
    station.dispatchEvent(new CustomEvent('station:nudge', { detail: -0.22 * side }));
    return loose;
  }

  /** Loose paper: it slides from side to side on its way down rather than dropping. */
  function fall(loose: HTMLElement, x: number, y: number, angle: number, side: number) {
    if (reduced.matches) { loose.remove(); return; }
    const tab = tabOf(loose), text = loose.querySelector<HTMLElement>('.fl-text')!, began = performance.now();
    const step = (now: number) => {
      const t = (now - began) / 1000, drop = y + 150 * t + 110 * t * t, turn = t * 170;
      const sway = Math.sin(t * 4.6) * 34 * Math.min(1, t * 2) * side;
      tab.style.transform = `translate(${x + sway + side * 30 * t}px, ${drop}px) rotate(${angle + Math.sin(t * 4.6 + 1.1) * 26 * side}deg) rotateY(${turn}deg)`;
      tab.style.opacity = String(Math.min(1, Math.max(0, 2.4 - t * 1.5)));
      text.style.visibility = turn > 90 ? 'hidden' : ''; // the back of a photocopy is blank
      if (t < 1.6) requestAnimationFrame(step); else loose.remove();
    };
    requestAnimationFrame(step);
  }

  /** Tear it for them: one corner goes, then the rest. */
  function take(slot: HTMLElement | undefined) {
    if (slot && !taken(slot)) claim(slot); else slot = undefined;
    copy();
    if (!slot) return;
    const it = slot, side = slots.indexOf(it) % 2 ? 1 : -1, tab = tabOf(it);
    if (reduced.matches) { fall(rip(it, side), 0, 0, 0, side); return; }
    it.classList.add('is-held');
    tab.style.transformOrigin = side > 0 ? '100% 0' : '0 0';
    const began = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 170);
      tab.style.transform = `translateY(${5 * k}px) rotate(${-side * 24 * k * k}deg)`;
      if (k < 1) requestAnimationFrame(step); else fall(rip(it, side), 0, 5, -side * 24, side);
    };
    requestAnimationFrame(step);
  }

  station.querySelector('[data-tabs-take]')!.addEventListener('click', () => take(left()[0]));

  // drag (mouse and pen only: on a phone a vertical drag is the page scroll, so a tap takes the tab instead)
  let held: { slot: HTMLElement; loose?: HTMLElement; x: number; y: number; side: number; angle: number; moved: number; next: number } | null = null;
  let dragged = false;
  strip.addEventListener('pointerdown', (e) => {
    dragged = false;
    const slot = (e.target as Element).closest<HTMLElement>('[data-tab]');
    if (!slot || e.pointerType === 'touch' || e.button !== 0 || taken(slot)) return;
    const box = slot.getBoundingClientRect();
    held = { slot, x: e.clientX, y: e.clientY, side: e.clientX < box.left + box.width / 2 ? -1 : 1, angle: 0, moved: 0, next: 6 };
    slot.classList.add('is-held');
    try { strip.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  strip.addEventListener('pointermove', (e) => {
    if (!held) return;
    const dx = (e.clientX - held.x) / fit(), dy = (e.clientY - held.y) / fit(), pull = Math.hypot(dx, dy);
    held.moved = Math.max(held.moved, pull);
    if (!held.loose) {
      if (pull > held.next) { crackle(0.8); held.next = pull + 4 + Math.random() * 6; } // fibres letting go
      // the corner it is pulled towards holds on longest, so the tab swings round it
      if (Math.abs(dx) > 6) held.side = Math.sign(dx);
      held.angle = -held.side * 24 * Math.min(1, pull / RIP);
      const tab = tabOf(held.slot);
      tab.style.transformOrigin = held.side > 0 ? '100% 0' : '0 0';
      tab.style.transform = `translateY(${Math.min(5, pull * 0.1)}px) rotate(${held.angle}deg)`;
      if (pull < RIP) return;
      claim(held.slot);
      held.loose = rip(held.slot, held.side);
    }
    tabOf(held.loose).style.transform = `translate(${dx}px, ${dy}px) rotate(${held.angle * 0.5}deg)`;
  });
  const end = (e: PointerEvent) => {
    if (!held) return;
    const { slot, loose, x, y, side, angle, moved } = held;
    held = null;
    dragged = moved > 4;
    if (loose) {
      if (e.type === 'pointerup') copy(); // letting go of it is the taking
      fall(loose, (e.clientX - x) / fit(), (e.clientY - y) / fit(), angle * 0.5, side);
      return;
    }
    slot.classList.remove('is-held');
    if (dragged) slot.classList.add('is-torn'); // half torn, it hangs crooked
    tabOf(slot).style.transform = dragged ? `rotate(${(angle * 0.3).toFixed(1)}deg)` : '';
  };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);
  strip.addEventListener('click', (e) => {
    // pointer capture sends the click to the strip, so look under the cursor for the tab
    if (dragged) return;
    const slot = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-tab]');
    if (slot && !taken(slot)) take(slot);
  });
}
