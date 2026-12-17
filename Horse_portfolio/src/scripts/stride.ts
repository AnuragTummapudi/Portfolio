import * as T from "three";
import { terrainHeight, trailCenter } from "./terrain";
import { bay, sculpt } from "./sculpt";
const { sin, cos, PI, abs, min, max, floor } = Math,
  { smoothstep, clamp, lerp } = T.MathUtils;
// Continuous leg skin with cross sections attached to shoulder, elbow, carpus,
// fetlock and coronet (hip, stifle and hock on the hind pair).
function limb(root: T.Group, front: boolean, side: number) {
  const foot = new T.Group();
  root.add(foot);
  const horn = sculpt(foot);
  horn.skin(0x46342b, [
    [0, 0.108, 0.048, 0.049],
    [-0.009, 0.082, 0.06, 0.061],
    [-0.024, 0.019, 0.083, 0.068],
    [-0.026, 0.006, 0.083, 0.068],
    [-0.026, 0.002, 0.008, 0.009],
  ]);
  horn.skin(0x211e1b, [
    [-0.024, 0.024, 0.083, 0.069],
    [-0.026, 0.003, 0.085, 0.07],
  ]);
  horn.finish();
  const n = 16,
    rows = front
      ? [
          [0, 0.055, 0.046],
          [0.26, 0.16, 0.114],
          [0.58, 0.164, 0.132],
          [0.87, 0.113, 0.086],
          [1, 0.091, 0.071],
          [1.34, 0.081, 0.067],
          [1.8, 0.049, 0.045],
          [2, 0.057, 0.052],
          [2.2, 0.042, 0.039],
          [2.6, 0.035, 0.032],
          [2.89, 0.039, 0.033],
          [3, 0.051, 0.046],
          [3.23, 0.042, 0.034],
          [4, 0.052, 0.05],
        ]
      : [
          [0, 0.05, 0.04],
          [0.24, 0.184, 0.118],
          [0.54, 0.219, 0.153],
          [0.78, 0.167, 0.118],
          [1, 0.116, 0.092],
          [1.4, 0.115, 0.083],
          [1.81, 0.074, 0.052],
          [2, 0.062, 0.055],
          [2.22, 0.048, 0.04],
          [2.6, 0.038, 0.032],
          [2.9, 0.04, 0.038],
          [3, 0.052, 0.045],
          [3.24, 0.041, 0.036],
          [4, 0.054, 0.049],
        ];
  const geometry = new T.BufferGeometry(),
    indices: number[] = [],
    rgb: number[] = [];
  const pos = new T.BufferAttribute(new Float32Array(n * rows.length * 3), 3);
  rows.forEach(([u], i) => {
    const color = new T.Color(bay).lerp(
      new T.Color(0x281a18),
      smoothstep(u, 1.27, 2.38),
    );
    for (let j = 0; j < n; j++) {
      const k = i * n + j,
        l = i * n + ((j + 1) % n),
        s = 0.78 + 0.16 * cos((j * 4 * PI) / n + u);
      rgb.push(color.r * s, color.g * s, color.b * s);
      if (i) indices.push(k - n, l - n, k, l - n, l, k);
    }
  });
  geometry.setAttribute("position", pos);
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(indices);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      side: T.DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const joints = Array.from({ length: 5 }, () => new T.Vector3());
  return (hoof: T.Vector3, lift: number, body: T.Group, slope: number) => {
    foot.position.copy(hoof);
    foot.rotation.z = slope + 0.64 * lift;
    const [hip, elbow, knee, ankle, toe] = joints;
    hip
      .set(front ? -0.512 : 0.622, front ? 1.49 : 1.51, 0.17 * side)
      .applyMatrix4(body.matrix);
    toe.set(0.014, 0.083, 0).applyQuaternion(foot.quaternion).add(hoof);
    ankle.copy(toe);
    ankle.x += 0.054 + 0.072 * lift;
    ankle.y += 0.123;
    const dx = ankle.x - hip.x;
    elbow.lerpVectors(hip, ankle, 0.377);
    elbow.x += (front ? 0.087 : -0.146) + dx * 0.06 - lift * 0.092;
    knee.lerpVectors(elbow, ankle, 0.53);
    knee.x += front ? -0.059 - lift * 0.185 : 0.144 + lift * 0.024;
    knee.y += lift * 0.081;
    rows.forEach(([u, r, w], i) => {
      const a = min(3, floor(u)),
        b = joints[a],
        c = joints[a + 1],
        f = u - a;
      const tilt = Math.atan2(c.x - b.x, b.y - c.y) * 0.57;
      for (let j = 0; j < n; j++) {
        const h = (j * PI * 2) / n;
        pos.setXYZ(
          i * n + j,
          lerp(b.x, c.x, f) + r * cos(h) * cos(tilt),
          lerp(b.y, c.y, f) + r * cos(h) * sin(tilt),
          lerp(b.z, c.z, f) + w * sin(h),
        );
      }
    });
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}
type ArenaFooting = {
  phase: number;
  contact: (position: T.Vector3, leg: number, speed: number) => void;
};
export function locomotion(root: T.Group, body: T.Group, skinned = false, arena?: ArenaFooting) {
  let cycles = 0,
    lastX = NaN,
    lastZ = NaN,
    yaw = PI;
  const feet = [-1, 1].flatMap((d) =>
    [true, false].map((front) => ({
      front,
      d,
      plant: new T.Vector3(),
      target: new T.Vector3(),
      swing: false,
      origin: new T.Vector3(),
      delay: front ? 0.25 + (d > 0 ? 0.5 : 0) : d > 0 ? 0.5 : 0,
      draw: skinned ? null : limb(root, front, d),
      lift: 0,
      angle: 0,
    })),
  );
  const inverse = new T.Matrix4();
  const soles = feet.map((f) => f.target);
  const angles = feet.map((f) => f.angle),
    lifts = feet.map((f) => f.lift);
  return (
    dt: number,
    t: number,
    speed: number,
    screenX: number,
    snap: boolean,
  ) => {
    root.updateMatrix();
    inverse.copy(root.matrix).invert();
    const { x, z } = root.position;
    const travel = arena ? Math.hypot(x - lastX, z - lastZ) : abs(lastX - x);
    const reset = snap || !Number.isFinite(lastX) || travel > (arena ? 2 : 1);
    // On the trail a pivot takes short steps. On the course the feet stay
    // locked in both ground axes as the body describes a continuous arc.
    const turn = arena || reset ? 0 : root.rotation.y - yaw;
    const distance = reset ? 0 : travel + abs(turn) * 0.63;
    const sign = !arena && (x - lastX) * cos(root.rotation.y) > 0 ? -1 : 1;
    lastX = x;
    lastZ = z;
    yaw = root.rotation.y;
    const velocity = arena ? speed : dt ? distance / dt : 0;
    const trot = smoothstep(speed, 1.45, 2.75),
      canter = smoothstep(speed, 4.2, 5.85);
    const amount = smoothstep(velocity, 0, 0.66);
    const gallop = smoothstep(speed, 6, 12.5);
    const stride = turn
      ? 1.16
      : min(1.36, max(0.3, velocity * 1.18)) +
        1.23 * trot +
        canter * 1.04 +
        gallop * (arena ? 2.35 : 1.72);
    const support = turn
      ? 0.43
      : 0.64 - 0.22 * trot - 0.124 * canter - (arena ? 0.105 : 0.095) * gallop;
    const duty = arena ? min(support, 1.075 / stride) : support;
    const advance = distance / stride;
    if (reset && arena) cycles = arena.phase;
    cycles += advance;
    const phase = cycles * 2 * PI;
    // The centre of mass is highest in suspension after the leading
    // forefoot breaks over. Dip the forehand as it bears the load.
    const canterBeat = arena ? cos(phase + 0.5) : sin(phase - 0.48);
    const pitch = arena ? lerp(sin(phase + 0.5), -sin(phase - 0.64), canter)
      : sin(phase + 0.5);
    const beat = amount * lerp(-cos(2 * phase - 0.78), canterBeat, canter);
    body.position.set(
      0,
      beat * (0.016 + 0.024 * trot) + 0.004 * sin(t * 1.56),
      0.021 * sin(phase) * amount + 0.009 * sin(t * 0.72),
    );
    body.rotation.set(
      0.016 * sin(phase) * amount +
        0.04 * clamp(turn / max(dt, 0.001) / 3, -1, 1),
      0,
      amount * (0.015 + 0.024 * canter) * pitch +
        0.005 * sin(t * 0.78),
    );
    body.updateMatrix();
    for (const [index, leg] of feet.entries()) {
      const { front, d, plant, target } = leg;
      const offset = front ? lerp(0.25, 0.5, trot) : 0;
      const canterDelay = front ? (d > 0 ? 0.61 : 0.34) : d > 0 ? 0.34 : 0;
      // The diagonal pair separates at gallop, leaving a suspension
      // interval after the leading fore. Each change follows the stride.
      const gallopDelay = front ? (d > 0 ? 0.65 : 0.45) : d > 0 ? 0.2 : 0;
      const delay = lerp(
        offset + (d > 0 ? 0.5 : 0),
        arena ? lerp(canterDelay, gallopDelay, gallop) : canterDelay,
        canter,
      );
      if (reset && arena) leg.delay = delay;
      // Limit phase drift so gait changes never play a footfall backwards.
      leg.delay += clamp(delay - leg.delay, -advance * 0.38,
        arena && !leg.swing ? 0 : advance * 0.38);
      let u = (cycles - leg.delay + 2) % 1;
      // A grazing horse stands with one forefoot forward. Keep these two
      // world anchors until each hoof actually breaks contact on departure.
      const stagger = !arena && skinned && front && x < .1 && yaw > 3.1 ? .135*d : 0;
      const home = stagger + (arena ? (front ? -0.614 : 0.668) : (front ? -0.526 : 0.639)) + 0.047 * d;
      const foot = target.copy(plant).applyMatrix4(inverse);
      // Collection can lengthen the duty fraction within one stride.
      // Release overextended support early instead of dragging the foot.
      if (arena && !reset && !leg.swing && u <= duty && foot.x > home + .555) {
        leg.delay -= duty + .014 - u;
        u = duty + .014;
      }
      const swing = u > duty && amount > 0.01;
      const f = clamp((u - duty) / (1 - duty), 0, 1);
      const lift = swing ? sin(PI * f) * amount : 0;
      // Lock the sole in world space during support, even on a pitched carrier.
      // Blend toward the next predicted landing during flight.
      // The hind feet pass to the outside of the folded forelegs.
      const restZ = (0.189 + (arena ? gallop * (front ? -.032 : .043) : 0)) * d;
      const reach = turn ? 0 : sign * stride * duty * 0.5;
      if (reset) foot.set(home, 0, restZ);
      else if (swing) {
        if (!leg.swing) leg.origin.copy(foot);
        const blend = smoothstep(f, 0, 1);
        foot.x = lerp(leg.origin.x, home - reach, blend);
        foot.z = lerp(leg.origin.z, restZ, blend);
      } else if (leg.swing && u < duty)
        foot.set(home - reach + sign * stride * u, 0, restZ);
      // Race horses stop with the stagger of their final stride. Sliding
      // all four back to a squared stance would break ground contact.
      else if (!arena && velocity < 0.18) {
        const settle = 1 - Math.exp(-dt * 14 * (1 - amount));
        foot.x = lerp(foot.x, home, settle);
        foot.z = lerp(foot.z, restZ, settle);
      }
      // A planted leg cannot keep stretching through a sudden pace change.
      const limit = turn ? 0.26 : 0.609;
      if (
        reset ||
        swing ||
        leg.swing ||
        velocity < 0.18 ||
        abs(foot.x - home) > limit ||
        abs(foot.z - restZ) > 0.28
      ) {
        foot.set(
          clamp(foot.x, home - limit, home + limit),
          0,
          clamp(foot.z, restZ - 0.28, restZ + 0.28),
        );
        plant.copy(foot).applyMatrix4(root.matrix);
        plant.y = arena ? -0.004 : terrainHeight(plant.x, plant.z) - 0.006;
      }
      if (!reset && leg.swing && !swing && amount > 0.1) {
        if (arena) arena.contact(plant, index, velocity);
        else dispatchEvent(
          new CustomEvent("hoof-contact", {
            detail: {
              leg: index,
              x: screenX,
              speed: velocity,
              verge: smoothstep(
                abs(plant.z - trailCenter(plant.x)),
                0.31,
                0.58,
              ),
            },
          }),
        );
      }
      leg.swing = swing;
      target.copy(plant).applyMatrix4(inverse);
      target.y += lift * (0.106 + 0.102 * trot + (arena ? 0.065 * gallop : 0));
      const slope = arena ? 0 :
        Math.atan2(
          terrainHeight(plant.x + 0.06, plant.z) -
            terrainHeight(plant.x - 0.06, plant.z),
          0.12,
        ) *
          cos(yaw) -
        root.rotation.z;
      lifts[index] = leg.lift = lift;
      angles[index] = leg.angle = slope + 0.64 * lift;
      leg.draw?.(target, lift, body, slope);
    }
    return {
      beat,
      amount,
      phase,
      trot,
      canter,
      angles,
      lifts,
      soles,
      turn: clamp(turn / max(dt, 0.001) / 3, -1, 1),
    };
  };
}
