import { routeFrame } from "./journey";
import * as THREE from "three";
import { rustle } from "./sound";
import { STATIONS, STOP_BEFORE } from "./stations";
import { terrainHeight } from "./terrain";
import { initSticker } from "./sticker";
import { initPencil } from "./pencil";
import { initCards } from "./cards";
import { initExperience } from "./experience";
import { initContact } from "./contact";
import type { World } from "./world";

// Each station's card is the paper notice from its trail post. As the horse arrives the paper leaves the board
// and lifts to reading size beside the post; as he rides on it goes back. Position comes from where the horse
// actually is (inertia included), so the card arrives with him, and every step reverses when scrolling back.
// Only About and Skills swing on their pins. Keep the other sheets level during arrival and interaction.
const smooth = THREE.MathUtils.smoothstep,
  mix = THREE.MathUtils.lerp,
  clamp = THREE.MathUtils.clamp;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const edge = new THREE.Vector3(),
  feet = new THREE.Vector3();
let shifted = 0,
  owner = ""; // px the portrait view is panned to make room under the horse, and which card did it
const unpan = (w: World) => {
  w.camera.clearViewOffset();
  shifted = 0;
  owner = "";
};

interface Card {
  el: HTMLElement;
  window: HTMLElement;
  width: number;
  height: number;
  limit: number;
  id: string;
  stopX: number;
  steady: boolean;
  angle: number;
  spin: number;
  open: number;
  shown: boolean;
  lifted: boolean;
}
const cards: Card[] = [];
// Measure paper and safe areas only on layout changes. Updating the camera
// and projecting the pin must not force layout on every render.
const controls = document.querySelector<HTMLElement>(".stage-controls")!;
let rem = 16,
  foot = 74;
function measure() {
  rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  foot = Math.max(
    4.6 * rem,
    innerHeight - controls.getBoundingClientRect().top + 12,
  );
}
measure();
addEventListener("resize", measure);
const sizes = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const card = cards.find((c) => c.el === target);
    if (card) {
      card.width = card.el.offsetWidth;
      card.height = card.el.offsetHeight;
    } else measure();
  }
});
sizes.observe(controls);
for (const s of STATIONS) {
  const el = document.querySelector<HTMLElement>(`[data-station="${s.id}"]`);
  if (!el) continue;
  const card: Card = {
    el,
    window: el.parentElement!,
    width: el.offsetWidth,
    height: el.offsetHeight,
    limit: 0,
    id: s.id,
    stopX: s.x - STOP_BEFORE,
    steady: el.classList.contains("stationery"),
    angle: -0.03,
    spin: 0,
    open: 0,
    shown: false,
    lifted: false,
  };
  cards.push(card);
  sizes.observe(el);
  // flick it: sideways pointer speed, applied below the pin, swings the card
  if (!card.steady) el.addEventListener("pointermove", (e) => {
    // only a real flick: not reading, selecting text or dragging the sticker
    if (
      reduced.matches ||
      e.buttons ||
      Math.abs(e.movementX) < 8 ||
      e.pointerType === "touch" ||
      (e.target as Element).closest("[data-sticker]")
    )
      return;
    const box = el.getBoundingClientRect();
    const lever = clamp((e.clientY - box.top) / box.height, 0, 1);
    card.spin += clamp(e.movementX, -40, 40) * 0.0016 * lever;
  });
  const spot = el.querySelector<HTMLElement>("[data-sticker-spot]");
  if (spot) initSticker(spot);
  const pencil = el.querySelector<HTMLElement>("[data-pencil]");
  if (pencil) initPencil(pencil);
  const stack = el.querySelector<HTMLElement>("[data-cards]");
  if (stack) initCards(stack);
  const employers = el.querySelector<HTMLElement>("[data-employers]");
  if (employers) initExperience(employers);
  const copy = el.querySelector<HTMLButtonElement>("[data-copy-email]");
  if (copy) initContact(copy);
}

// live local time where he is: a small sign that a person is on the other end
const clocks = [...document.querySelectorAll<HTMLElement>("[data-local-time]")];
function tick() {
  for (const c of clocks) {
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: c.dataset.tz,
    }).format(new Date());
    c.textContent = `${time} ${c.dataset.suffix}`;
  }
}
tick();
setInterval(tick, 20_000);

// the same slow, uneven gusts that move the grass
const gust = (t: number) =>
  Math.sin(t * 0.9) * 0.6 +
  Math.sin(t * 2.3 + 1.3) * 0.3 +
  Math.sin(t * 5.1 + 0.4) * 0.1;

export function stationFrame(
  world: World | null,
  horseX: number,
  time: number,
  dt: number,
  goal: number,
  speed: number,
  snap: boolean,
) {
  for (const card of cards) {
    const notice = world?.notices.get(card.id);
    if (!world || !notice) {
      if (card.shown) {
        card.el.classList.add("is-off");
        card.el.classList.remove("is-open");
        card.el.inert = true;
        card.shown = false;
        card.open = 0;
      }
      continue;
    }
    const { width, height } = card;
    if (!width || !height) continue;
    // the paper on the board takes the card's own proportions (they change with the screen), hanging from the same pin
    const tall = clamp((notice.width * height) / width, 0.2, 0.48);
    if (Math.abs(notice.paper.scale.y * notice.height - tall) > 0.002) {
      notice.paper.scale.y = tall / notice.height;
      notice.paper.position.y = notice.top - tall / 2;
    }
    // Latch the destination, not a passing notice. One reversible lift per
    // card allows departure during a lift and arrival during a return.
    const distance = Math.abs(horseX - card.stopX);
    const selected = Math.abs(goal - card.stopX) < 0.46;
    const lift = selected ? 1 - smooth(distance, 0.35, 2.55) : 0;
    const open =
      snap || reduced.matches
        ? lift
        : card.open + clamp(lift - card.open, -dt * 2.35, dt * 1.78);
    if (open >= 0.55 && !card.lifted && !snap) {
      card.lifted = true;
      rustle(0.8);
      if (!card.steady) card.spin += 0.29;
    }
    if (open < 0.32 && card.lifted) {
      card.lifted = false;
      if (!snap) rustle(0.45);
    }
    if (snap) card.lifted = open > 0.55;
    if (open === 0) {
      card.spin = 0;
      card.angle = -0.03;
    }
    card.open = open;
    notice.paper.visible = open < 0.03;
    const visible = open > 0.002;
    if (visible !== card.shown) {
      if (!visible && card.limit) card.window.scrollTop = 0;
      card.el.classList.toggle("is-off", !visible);
      card.shown = visible;
    }
    // a jump in the scroll can skip the closing frames, so a hidden card is always shut here
    if (!visible) {
      card.el.classList.remove("is-open");
      card.el.inert = true;
      if (owner === card.id) unpan(world);
      continue;
    }

    const W = innerWidth,
      H = innerHeight,
      margin = 20;
    const portrait = W / H < 0.9;
    const e = reduced.matches ? (open > 0.5 ? 1 : 0) : smooth(open, 0, 1);
    // Pan just enough to keep the hooves clear. On short screens cap the
    // reading window instead of reducing everything to miniature type.
    // Preserve a small margin around the paper and its focus ring.
    const trim =
      card.id === "contact" || card.id === "experience" ? 0.45 * rem : 0;
    const hooves = portrait
        ? world.toScreen(feet.set(horseX, terrainHeight(horseX, 0), 0)).y +
          shifted
        : 0,
      maxPan = H * 0.306;
    const ceiling = portrait
      ? Math.max(9 * rem, H * 0.34)
      : (H < 540 ? 3.7 : 6) * rem;
    const room = H - foot - ceiling;
    const available = portrait
      ? Math.min(room, H - foot - (hooves - maxPan + rem))
      : room;
    const limit = height * 0.88 > room ? Math.max(96, Math.floor(room)) : 0;
    if (card.limit !== limit) {
      card.limit = limit;
      card.window.toggleAttribute("data-lenis-prevent", !!limit);
      card.window.style.maxHeight = limit ? limit + "px" : "";
    }
    const fit = limit ? 1 : clamp(available / height, 0.88, 1),
      sw = width * fit,
      sh = limit || height * fit;
    const openYPortrait = Math.max(ceiling, H - sh - foot);
    if (portrait) {
      // Clear a path for the sheet before it grows to full size.
      const shift =
        clamp(hooves + rem + trim - openYPortrait, 0, maxPan + trim) *
        smooth(open, 0, 0.86);
      if (Math.abs(shift - shifted) > 0.25) {
        if (shift > 0.5) {
          world.camera.setViewOffset(W, H, 0, shift, W, H);
          shifted = shift;
          owner = card.id;
        } else unpan(world);
      }
    } else if (owner === card.id) unpan(world);

    // closed: the paper on the board (its pin, its projected width); open: beside the post at reading size
    const pin = world.toScreen(notice.pin);
    const right = world.toScreen(
      edge.copy(notice.pin).setX(notice.pin.x + notice.width),
    );
    // beside the post, never over it or the horse: to its right, or under the horse on a phone
    const openX = portrait
      ? W / 2
      : clamp(
          W * (card.id === "skills" ? 0.79 : 0.755),
          margin + sw / 2,
          W - margin - sw / 2,
        );
    const openY = portrait
      ? openYPortrait
      : clamp((H - sh) * 0.5, ceiling, Math.max(ceiling, H - sh - foot));
    const x = mix(pin.x, openX, e),
      y = mix(pin.y - 0.02 * width, openY, e);
    const scale = mix(Math.max(0.02, (right.x - pin.x) / width), fit, e);

    // the pendulum: gravity pulls it plumb, the air damps it, the wind and the hand push it
    if (!card.steady && !reduced.matches) {
      const steps = Math.ceil(dt / 0.008);
      for (let i = 0; i < steps; i++) {
        const h = dt / steps;
        const force =
          -26 * card.angle - 4.8 * card.spin + gust(time) * 0.055 * e;
        card.spin += force * h;
        card.angle += card.spin * h;
      }
    } else card.angle = 0;
    const angle = card.steady ? 0 : mix(-0.03, card.angle, e);
    // Snap the final position to whole pixels so the type stays crisp at rest.
    const precision = card.steady && e === 1 ? 0 : 1;
    card.window.style.transform = `translate(${(x - width / 2).toFixed(precision)}px, ${y.toFixed(precision)}px) scale(${scale.toFixed(4)}) rotate(${angle.toFixed(4)}rad)`;
    card.window.style.opacity = smooth(open, 0, 0.16).toFixed(3);
    const interactive =
      selected && distance < 0.55 && speed < 0.45 && open > 0.986;
    if (interactive !== card.el.classList.contains("is-open")) {
      card.el.classList.toggle("is-open", interactive);
      card.el.inert = !interactive;
    }
  }
  routeFrame(
    horseX,
    goal,
    cards.findIndex((c) => !c.el.inert),
  );
}
