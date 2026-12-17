import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { STATIONS, STOP_BEFORE } from "./stations";
import { terrainHeight } from "./terrain";
const { abs, min, max, sign, cos, sin, PI, sqrt } = Math;
const { smoothstep, damp, clamp, lerp } = MathUtils;

// One integrator for both wheel and touch. Only restored positions and
// reduced motion seek directly. Never reverse a canter to chase a new goal.
export function travel() {
  const state = { x: 0, v: 0, accel: 0, yaw: PI };
  let facing = 1,
    pace = 6;
  return (goal: number, dt: number, snap: boolean) => {
    if (snap) {
      facing = 1;
      pace = 6;
      state.x = goal;
      state.v = state.accel = 0;
      state.yaw = PI;
      return state;
    }
    // Short integration steps keep the stopping envelope stable at 20–120 Hz.
    const steps = Math.ceil(dt * 120),
      h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const gap = goal - state.x,
        d = abs(gap),
        prev = state.v;
      if (d > 1.1 && abs(prev) < 0.045) facing = sign(gap);
      const angle = (facing > 0 ? PI : 0) - state.yaw;
      const rate = min(
        2.75,
        sqrt(23 * abs(angle)),
        0.75 + 10 * min(state.yaw, PI - state.yaw),
      );
      state.yaw += clamp(angle, -rate * h, rate * h);
      const backing = facing * gap < 0;
      // Hold the longer stride until braking starts, even as the gap closes.
      if (abs(prev) < 0.08) pace = 6;
      pace = max(pace, 6 + 6.5 * smoothstep(d, 20, 51));
      const stop = 6.8 + (pace - 6) * 0.7;
      const cruise = backing ? (d > 1.1 ? 0 : 1.1) : pace;
      const desired =
        abs(angle) > 0.06
          ? 0
          : sign(gap) * min(cruise, sqrt(2 * 0.82 * stop * d), d * 6);
      const braking = desired * prev < 0 || abs(desired) < abs(prev);
      const limit = braking ? stop : 4.3 + (pace - 6) * 0.62;
      // The envelope already decelerates. A second velocity filter here
      // would carry us beyond the post and trigger a false turn.
      const a = clamp((desired - prev) / h, -limit, limit);
      state.v += a * h;
      state.x += state.v * h;
      state.accel = damp(state.accel, a * facing, 9, h);
      if (d < 0.004 && abs(state.v) < 0.04) {
        state.x = goal;
        state.v = 0;
      }
    }
    return state;
  };
}

// Angle measured from broadside, lens distance, camera height, gaze ahead.
// Quiet tangents at each post allow a stop or a through ride on the same rail.
const stops = STATIONS.map((s) => s.x - STOP_BEFORE);
const rail = [
  [0, -0.68, 10.7, 2.55, 1.04],
  [stops[0], -0.14, 12.5, 2.56, 1.64],
  [stops[1], 0.2, 11.6, 2.28, 1.68],
  [stops[2], -0.085, 13.8, 3.26, 1.93],
  [stops[3], 0.11, 12.2, 2.48, 1.72],
  [stops[4], -0.21, 14.5, 2.9, 1.95],
];
export function director(camera: PerspectiveCamera) {
  const aim = new Vector3();
  let azimuth = 0,
    ground = 0,
    lead = 0,
    clearance = 0,
    lens = 30,
    lag = 0;
  return (x: number, v: number, dt: number, snap: boolean, alt: number) => {
    let k = 1;
    while (k < rail.length - 1 && x > rail[k][0]) k++;
    const a = rail[k - 1],
      b = rail[k],
      u = smoothstep(x, a[0], b[0]);
    const portrait = camera.aspect < 0.9;
    const moving = smoothstep(abs(v), 0, 6);
    const fast = smoothstep(abs(v), 6, 12);
    const direction = clamp(v / 4, -1, 1);
    // Track in the carrier frame. Filter the offset and the aim separately,
    // leaving hoof impulses and rider sway out of the camera transform.
    const follow = (from: number, to: number, rate: number) =>
      snap ? to : damp(from, to, rate, dt);
    const invitation = smoothstep(x, stops[4] + 0.15, 99.8);
    const angle =
      lerp(a[1], b[1], u) + 0.41 * invitation - direction * 0.22 * (1 - fast);
    azimuth = follow(azimuth, angle, 3.65);
    lag = follow(lag, v * 0.098, 5.4);
    ground = follow(ground, terrainHeight(x, 0), 7);
    const room = portrait ? 0.33 : Math.min(1, camera.aspect / 1.38);
    const focus = lerp(lerp(a[4], b[4], u), direction * 1.7, moving);
    // Limit the sweep when looking back from a reverse approach.
    const nextLead = follow(lead, room * focus, 4.8);
    lead = snap ? nextLead : lead + clamp(nextLead - lead, -4 * dt, 4 * dt);
    lens = follow(lens, (portrait ? 46 : 31) + moving * 1.8 + fast * 2, 4);
    // Open the lens through the break in the cloud bank to see across
    // the valley, then return to the tracking lens at trail level.
    const bridge = smoothstep(alt, 0, 0.51);
    const fov = lens + (portrait ? 10 : 20) * bridge;
    if (abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // Give the long sheets space beneath the hooves in portrait.
    const radius =
      lerp(a[2], b[2], u) *
        (portrait ? 0.94 + 0.23 * smoothstep(x, 0, stops[0]) : 1) +
      fast * 3;
    const cx = x + sin(azimuth) * radius - lag - 4 * alt,
      cz = cos(azimuth) * radius + 21 * alt;
    const base = ground + lerp(a[3], b[3], u) + fast * 1.1 + 22 * alt - 0.32;
    // Look along the foreground corridor, reserving clearance for the
    // meadow's low rocks. The fir stands are all behind the trail.
    let lift = 0;
    for (let j = 2; j <= 8; j++) {
      const f = j / 8;
      const floor = terrainHeight(lerp(x, cx, f), cz * f) + 1.05;
      lift = max(lift, (floor - lerp(ground + 1.22, base, f)) / f);
    }
    clearance = follow(clearance, lift, lift > clearance ? 10 : 4);
    camera.position.set(cx, base + clearance, cz);
    // The invitation lives beyond the last post. Keep the horse above
    // the menu on portrait screens without changing Contact's framing.
    aim.set(
      x + lead + alt * 1.5 + (portrait ? -0.56 : 0.62) * invitation,
      ground +
        1.55 +
        alt * 5.1 +
        bridge * 3.45 -
        (portrait ? 1.96 : 0) * invitation,
      0,
    );
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  };
}
