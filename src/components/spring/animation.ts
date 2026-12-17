import { wildlife } from "./fox";
import { falls, reflections, rings, splash } from "./water";

const width = 2172;
const height = 724;
const { sin, cos, min, max, PI } = Math;
type Brush = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type Effect = Point & {
  start: number;
  action: "leaves" | "flowers" | "pool" | "trail" | "spark";
};
export type Action =
  Exclude<Effect["action"], "trail" | "spark"> | "falls" | "fox" | "butterfly";

function glow(
  ctx: Brush,
  x: number,
  y: number,
  radius: number,
  night: boolean,
) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, night ? "#fff069" : "#ffffce");
  light.addColorStop(0.26, night ? "#ffaf2273" : "#ffdf5866");
  light.addColorStop(1, "#ffb12700");
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.fillStyle = "#ffffc9";
  ctx.fillRect(x - 3, y - 3, 6, 6);
}

function forestLight(
  ctx: Brush,
  time: number,
  darkness: number,
  greeting: number,
) {
  ctx.save();
  // A soft shaft continues into the matching reflection below.
  ctx.globalAlpha = (0.07 + 0.03 * sin(time * 1.34)) * (1 - 0.42 * darkness);
  ctx.fillStyle = darkness > 0.5 ? "#b6e3ff" : "#fff8ab";
  ctx.beginPath();
  const x = 1180 + 23 * cos(time * 0.8);
  ctx.moveTo(x, 0);
  ctx.lineTo(x + 85, 0);
  ctx.lineTo(x - 150, 524);
  ctx.lineTo(x - 360, 524);
  ctx.fill();
  for (let i = 0; i < 32; i++) {
    const phase = time * (0.82 + (i % 7) * 0.17) + i * 2.34;
    const strength = (0.5 + 0.5 * sin(phase)) ** 2;
    const approach = i < 7 && greeting < 4 ? sin((PI * greeting) / 4) ** 2 : 0;
    const baseX = 95 + ((i * 353) % 1988);
    const baseY = 93 + ((i * 173) % 405);
    const x = baseX + (1515 - baseX) * approach + sin(phase * 0.74) * 60;
    const y = baseY + (327 - baseY) * approach + cos(phase) * 44;
    ctx.globalAlpha = min(
      1,
      (0.22 + darkness * 0.77 + approach * 0.5) * strength,
    );
    glow(ctx, x, y, 12 + darkness * 15, true);
  }
  ctx.restore();
}

function scatter(ctx: Brush, e: Effect, age: number, night: boolean) {
  const petals = e.action === "flowers";
  const count = petals ? 24 : 16;
  for (let i = 0; i < count; i++) {
    const t = (age - (i % 7) * 0.038) / (1.95 + (i % 5) * 0.2);
    if (t < 0 || t > 1) continue;
    const drift = e.x > 1086 ? -1 : 1;
    const x =
      e.x +
      drift * (t * 292 + sin(i * 84) * 158 * t) +
      sin(12 * t + i) * 55 * t;
    const y =
      e.y +
      t * t * (petals ? 213 : 422) -
      t * (petals ? 527 : 160) * (0.46 + sin(i * 17) * 0.46) +
      27 * t * cos(t * 11 + i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i + t * 9);
    ctx.globalAlpha = min(1, (1 - t) * 4, t * 19);
    ctx.fillStyle = petals
      ? i % 3 === 0
        ? "#ffd867"
        : night
          ? "#cce2ff"
          : "#fffcf3"
      : night
        ? i % 2
          ? "#4b99ad"
          : "#87bfcf"
        : i % 2
          ? "#94b936"
          : "#d9e94b";
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      petals ? 10 : 14,
      2 + 4 * Math.abs(cos(t * 10)),
      0,
      0,
      PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
}

export function createSpring(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const moonlight = canvas.parentElement!.querySelector(".moonlight")!;
  const isNight = () => document.documentElement.dataset.theme === "dark";
  const now = () => performance.now() / 1000;
  const start = now();
  let switchTime = -Infinity;
  let greeted = -Infinity,
    flown = -Infinity,
    surged = -Infinity,
    lastTrail = -Infinity;
  let frame = 0,
    lastDraw = 0,
    reset = 0;
  let effects: Effect[] = [];

  function locate(point: Point) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((point.x - rect.left) * width) / rect.width,
      y: ((point.y - rect.top) * height) / rect.height,
    };
  }

  function draw() {
    const time = now();
    const still = motion.matches;
    const night = isNight();
    lastDraw = time;
    const dark =
      !still && time - switchTime < 1.25
        ? Number(getComputedStyle(moonlight).opacity)
        : Number(night);
    ctx.clearRect(0, 0, width, height);
    if (!still) {
      falls(ctx, time - start, dark > 0.5, time - surged);
      reflections(ctx, time - start, dark > 0.5);
      forestLight(ctx, time - start, dark, time - greeted);
      wildlife(ctx, time - start, dark, time - greeted, time - flown);
    } else {
      if (time - greeted < 1.7) wildlife(ctx, 2, dark, 0.3, 100);
      if (time - flown < 1.7) glow(ctx, 1495, 317, 88, night);
      if (time - surged < 1.7) falls(ctx, 2, night, 1.4);
    }

    effects = effects.filter((e) => time - e.start < (still ? 1.7 : 3.35));
    for (const e of effects) {
      const age = still ? 0.59 : time - e.start;
      if (e.action === "trail" || e.action === "pool") {
        rings(ctx, e.x, e.y, age, e.action === "pool", night);
        if (e.action === "pool") splash(ctx, e.x, e.y, age, night);
      } else if (e.action === "spark") {
        if (age > 0.77) continue;
        ctx.globalAlpha = 1 - age / 0.77;
        glow(ctx, e.x, e.y - 74 * age, 24, night);
        ctx.globalAlpha = 1;
      } else scatter(ctx, e, age, night);
    }
  }

  function loop() {
    const time = now();
    const active =
      time - max(greeted, flown, surged, lastTrail) < 4.6 || effects.length > 0;
    if (time - lastDraw >= 1 / (active ? 60 : 30) - 0.001) draw();
    frame = requestAnimationFrame(loop);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    window.clearTimeout(reset);
    draw();
    if (!motion.matches) frame = requestAnimationFrame(loop);
    else reset = window.setTimeout(draw, 1750);
  }

  function resize() {
    const scale = min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    draw();
  }
  function dusk() {
    if (!motion.matches) switchTime = greeted = flown = now();
    else refresh();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  motion.addEventListener("change", refresh);
  window.addEventListener("portfolio-theme", dusk);
  resize();
  refresh();

  return {
    activate(action: Action, point?: Point) {
      const t = now();
      if (action === "falls") surged = t;
      else if (action === "fox" || action === "butterfly") {
        flown = t;
        if (action === "fox") greeted = t;
      } else {
        const defaults = {
          pool: { x: 985, y: 610 },
          leaves: { x: 1208, y: 79 },
          flowers: { x: 1916, y: 576 },
        };
        const p = point ? locate(point) : defaults[action];
        // The smaller clusters along both banks sit outside the main flower bed.
        if (
          action === "leaves" &&
          ((p.x < 265 && p.y > 451) || (p.x > 1600 && p.y > 562))
        )
          action = "flowers";
        if (action === "pool") {
          p.x = max(315, min(1340, p.x));
          p.y = max(556, min(674, p.y));
        }
        effects.push({ ...p, action, start: t });
        effects = effects.slice(-20);
      }
      if (motion.matches) refresh();
      return action;
    },
    trail(x: number, y: number) {
      const t = now();
      if (motion.matches || t - lastTrail < 0.11) return;
      const p = locate({ x, y });
      const pool = p.x > 259 && p.x < 1380 && p.y > 546 && p.y < 680;
      if (!pool && !isNight()) return;
      lastTrail = t;
      effects.push({ ...p, start: t, action: pool ? "trail" : "spark" });
    },
    dispose() {
      observer.disconnect();
      motion.removeEventListener("change", refresh);
      window.removeEventListener("portfolio-theme", dusk);
      window.clearTimeout(reset);
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
