// Metres, seconds. Positive x is camera right. Progress s is world -z.
export const finish = 510;
export const topSpeed = 62 / 3.6;
export const hurdles = [144, 275, 433];
export const approach = 34;
const flight = 0.68;
// Six drums make five shared openings. Allow for the rolled rim and the
// half-width of the rider's boot on either side of the swept centreline.
export const pitch = 3.04;
const clearance = 0.267 + 0.37;
export const gates = [
  [46, 1.58],
  [99, -1.94],
  [189, -1.32],
  [235, 1.98],
  [316, -1.92],
  [359, 1.72],
  [396, -1.58],
  [470, 1.95],
].map(([s, x]) => ({ s, x, half: pitch / 2 - clearance }));

export type Runner = {
  s: number;
  x: number;
  speed: number;
  yaw: number;
  lean: number;
  accel: number;
  impact: number;
  next: number;
  finish: number;
  vx: number;
  marks: Mark[];
  reaction: number;
  errors: number[];
  rail: number;
  air: number;
  timed: number;
  queued: boolean;
  featured: boolean;
  assisted: boolean;
};
export type Mark = "clear" | "hit" | "miss";
export type Input = { drive: boolean; brake: boolean; steer: number };
export type Passage = (
  lane: number,
  gate: number,
  result: Mark,
  side: number,
) => void;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mid = (i: number) => (i - 2) * pitch;
const profiles = [
  // reaction, cruise, corner speed, line variance, restart pace
  [0.15, 16.96, 14.1, 1.02, 1],
  [0.04, 17.17, 14.42, 0.55, 1],
  [0, topSpeed, topSpeed, 0, 1],
  [0.036, topSpeed, 15.21, 0.65, 1],
  [0.095, 16.99, 14.18, 1.04, 1],
];
export function startField(random = Math.random): Runner[] {
  return profiles.map(([delay, , , variance], lane) => ({
    x: (lane - 2) * 1.96,
    s: 0,
    speed: 0,
    yaw: 0,
    lean: 0,
    accel: 0,
    impact: 0,
    next: 0,
    finish: 0,
    vx: 0,
    marks: [],
    rail: 0,
    air: -1,
    timed: 0,
    queued: false,
    featured: false,
    assisted: false,
    reaction: lane === 2 ? 0 : delay + random() * 0.16,
    errors: gates.map(() => variance * (2 * random() - 1)),
  }));
}
export function rank(field: Runner[]) {
  const p = field[2];
  return (
    1 +
    field.filter((r) =>
      p.finish ? r.finish && r.finish < p.finish : r.s > p.s,
    ).length
  );
}

// Aim slightly inside the flag and look through the gate as it passes the shoulder.
// Adjacent riders can prompt a riskier, later collection but never a speed bonus.
function pilot(field: Runner[], i: number) {
  const r = field[i],
    [, cruise, collected, , drive] = profiles[i];
  const g = gates[r.next];
  const near = field.some(
    (a, n) => Math.abs(i - n) === 1 && Math.abs(a.s - r.s) < 2,
  );
  const closing = i === 3 && r.s > 155 && r.s < 315;
  const cap = cruise - (closing ? 0.27 : 0);
  const tight = r.s > 335 + (near ? 5 : 0) && r.s < 386;
  const pace = tight ? collected + (near ? 0.42 : 0) : cap;
  // Break from a compact grid. Fan out approaching the flags, tuck back
  // into the pack between them. Each jockey chooses a different line.
  const side = Math.sign(i - 2);
  const before = r.next ? gates[r.next - 1].s : 0;
  const entry = g ? clamp((g.s - r.s - 6) / 16, 0, 1) : 1;
  const depart = r.next ? clamp((r.s - before - 2) / 12, 0, 1) : 1;
  const tuck = entry * depart * (g ? 0.79 : 1.1);
  const line = mid(i) + (g ? g.x + r.errors[r.next] : 0) - (i - 2) * tuck;
  const inner = field[i - side];
  const alongside = clamp((6.2 - Math.abs(inner.s - r.s)) / 3.2, 0, 1);
  const avoid = (inner.x + inner.vx * 0.34) * side + 1.86;
  const dx = line + side * Math.max(0, avoid - line * side) * alongside - r.x;
  const left = g ? (g.s - r.s) / Math.max(5, r.speed) : 2;
  const steer = clamp(
    ((dx * (2.5 + i * 0.13)) / Math.max(0.86, left) - r.vx) * 0.97,
    -1,
    1,
  );
  return {
    steer,
    drive: clamp((pace - r.speed) * 4, 0, drive),
    brake: clamp((r.speed - pace) * 1.6, 0, 0.72),
  };
}

const order = [2, 1, 3, 0, 4];
const lateralLimit = (speed: number) =>
  5.9 - 1.65 * clamp((speed - 10) / 4, 0, 1);

// Estimate where released reins would carry the bay at the gate. First
// decelerate at the grip limit, then follow the same spring as step().
export function coastingLine(p: Runner, distance: number) {
  const time = distance / Math.max(1, p.speed * Math.cos(p.yaw));
  const lateral = lateralLimit(p.speed);
  const speed = Math.abs(p.vx);
  const hard = clamp(speed / lateral - 1 / 4.3, 0, time);
  const slow = speed - lateral * hard;
  const drift =
    hard * (speed + slow) * 0.5 +
    (slow / 4.3) * (1 - Math.exp(-4.3 * (time - hard)));
  return p.x + Math.sign(p.vx) * drift;
}

// Space far from a rail is a free jump. Inside the approach the rider
// commits to takeoff and the horse finds the correct stride at its pace.
export function jump(r: Runner) {
  if (r.air >= 0 || r.finish || r.queued || r.speed < 1) return;
  const distance = hurdles[r.rail] - r.s;
  if (distance > 0 && distance <= approach) r.queued = true;
  else if (r.s < finish - 13) r.air = 0;
}

function flightStep(r: Runner, player: boolean, h: number) {
  const distance = hurdles[r.rail] - r.s;
  if (r.air < 0 && r.speed > 0 && distance <= (r.speed * flight) / 2) {
    r.assisted = player && !r.queued;
    if (r.queued) r.timed++;
    r.featured = r.queued && r.timed === 1;
    r.queued = false;
    r.air = 0;
  }
  if (distance <= 0) r.rail++;
  if (r.air < 0) return;
  r.air += h / flight;
  if (r.air >= 1) {
    r.air = -1;
    if (r.assisted) {
      r.speed *= 0.84;
      r.vx *= 0.84;
    }
    r.featured = r.assisted = false;
  }
}

export function step(
  field: Runner[],
  input: Input,
  t: number,
  h: number,
  notify: Passage,
) {
  // The inside horse claims its line first. A runner giving room yields
  // laterally without changing the player's steering or race clock.
  for (const i of order) {
    const r = field[i];
    if (t < r.reaction) continue;
    const u = r.finish
      ? {
          drive: 0,
          brake: 0.68,
          steer: clamp((mid(i) - r.x) * 0.25 - r.vx * 0.72, -0.5, 0.5),
        }
      : i === 2
        ? { steer: input.steer, drive: +input.drive, brake: +input.brake }
        : pilot(field, i);
    const off = r.x - mid(i);
    const rein = clamp((Math.abs(off) - 3.15) * 1.6, 0, 1);
    const steer = clamp(u.steer * (1 - rein) - Math.sign(off) * rein, -1, 1);
    const v = r.speed;
    // A loaded forehand resists sudden lateral changes. Releasing the rein
    // straightens the horse, without steering it towards a checkpoint.
    const lateral = lateralLimit(v);
    const target = steer * Math.min(v * 0.67, 3.35);
    const dv = clamp((target - r.vx) * 4.3, -lateral, lateral);
    // Heavier bay takes an extra fraction of a stride to reach canter.
    // The quick starters sacrifice pace later. All share one top speed.
    const launch =
      1 - (i === 2 ? 0.183 : i === 3 ? 0.029 : 0) * clamp((10 - v) / 4, 0, 1);
    const drive = u.drive * launch * (5.75 - 0.219 * v);
    const drag = rein * 1.85 + Math.abs(dv) * v * 0.012;
    const accel = (u.brake ? -7.5 * u.brake : drive || -1.42) - drag;
    r.accel += (accel - r.accel) * (1 - Math.exp(-h * 9));
    r.speed = r.air >= 0 ? v : clamp(v + h * r.accel, 0, topSpeed);
    r.vx = clamp(r.vx + h * dv, -r.speed * 0.71, r.speed * 0.71);
    r.lean += (dv / lateral - r.lean) * (1 - Math.exp(-h * 6));
    r.yaw +=
      (Math.asin(r.vx / Math.max(1.7, r.speed)) - r.yaw) *
      (1 - Math.exp(-h * 11));
    const old = r.s,
      x = r.x;
    r.s += Math.sqrt(Math.max(0, r.speed * r.speed - r.vx * r.vx)) * h;
    r.x = mid(i) + clamp(off + r.vx * h, -4.12, 4.12);
    if (Math.abs(r.x - mid(i)) >= 4.119 && off * r.vx > 0) r.vx = 0;
    if (i !== 2 && r.speed > 0) {
      const side = Math.sign(i - 2);
      // A trailing rider can cross behind another line. Bring it back
      // gradually as the gap closes, including when passing a slower
      // middle rider. A hard cut at a fixed distance causes lateral pops.
      for (const j of order) {
        if (j === i) break;
        const inner = field[j];
        const gap = Math.abs(inner.s - r.s);
        const separation = 1.68 - Math.max(0, gap - 3) * 0.26;
        if (side * (r.x - inner.x) < separation) {
          r.x = inner.x + side * separation;
          if (side * r.vx < side * inner.vx) r.vx = inner.vx;
        }
      }
    }
    flightStep(r, i === 2, h);
    r.impact = Math.max(0, r.impact - h * 2.2);
    const g = gates[r.next];
    if (g && r.s >= g.s) {
      const cross = x + ((r.x - x) * (g.s - old)) / (r.s - old) - mid(i) - g.x;
      const margin = Math.abs(cross) - g.half;
      const mark =
        margin <= 0 ? "clear" : margin <= 2 * clearance ? "hit" : "miss";
      if (mark !== "clear") {
        const loss = mark === "hit" ? 0.305 : 0.42;
        r.speed *= 1 - loss;
        r.vx *= 1 - loss;
        r.accel = -2;
        r.impact = mark === "hit" ? 1 : 0.56;
      }
      r.marks.push(mark);
      notify(i, r.next++, mark, Math.sign(cross));
    }
    if (!r.finish && r.s >= finish)
      r.finish = t + (h * (finish - old)) / (r.s - old);
  }
}
