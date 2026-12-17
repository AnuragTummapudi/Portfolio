import { bindData } from "../scripts/bind";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { STATIONS, STOP_BEFORE } from "./stations";
import { fitSaddle } from "./rider";
import type { locomotion } from "./stride";

type Gait = ReturnType<ReturnType<typeof locomotion>>;
type RacePose = { prepare: number; collect: number; release: number };
const { sin, cos, min, max, sqrt, abs } = Math;
const { smoothstep, damp, clamp } = T.MathUtils;
const sides = ["L", "R"] as const;

// In the exported bind pose all bone bases are parallel. Work in metres,
// Y up, +Z down the trail. The saddle's rotation into horse space is applied once.
function chain(upper: T.Bone, lower: T.Bone, end: T.Bone) {
  const lengthA = lower.position.length(),
    lengthB = end.position.length();
  const a = lower.position.clone().normalize(),
    b = end.position.clone().normalize();
  const axis = new T.Vector3(),
    pole = new T.Vector3(),
    bend = new T.Vector3(),
    dir = new T.Vector3();
  const q1 = new T.Quaternion(),
    q2 = new T.Quaternion();
  return (
    origin: T.Vector3,
    parent: T.Quaternion,
    goal: T.Vector3,
    restBend: T.Vector3,
    tip: T.Quaternion,
  ) => {
    axis.subVectors(goal, origin);
    const d = clamp(
      axis.length(),
      abs(lengthA - lengthB) + 0.0001,
      lengthA + lengthB - 0.0001,
    );
    axis.normalize();
    const along = (d * d + lengthA * lengthA - lengthB * lengthB) / (2 * d);
    pole.subVectors(restBend, origin);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    bend
      .copy(origin)
      .addScaledVector(axis, along)
      .addScaledVector(pole, sqrt(max(0, lengthA * lengthA - along * along)));
    q1.setFromUnitVectors(a, dir.subVectors(bend, origin).normalize());
    q2.setFromUnitVectors(b, dir.subVectors(goal, bend).normalize());
    upper.quaternion.copy(parent).invert().multiply(q1);
    lower.quaternion.copy(q1).invert().multiply(q2);
    end.quaternion.copy(q2).invert().multiply(tip);
  };
}

function performanceRig(root: T.Group) {
  const joint: Record<string, T.Bone> = {},
    bind: Record<string, T.Vector3> = {};
  const face: number[][] = [],
    light: T.Mesh[] = [],
    details: T.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o instanceof T.Bone) {
      joint[o.name] = o;
      bind[o.name] = new T.Vector3().setFromMatrixPosition(o.matrixWorld);
    }
    if (!(o instanceof T.SkinnedMesh)) return;
    const m = o.material as T.MeshStandardMaterial;
    if (o.morphTargetInfluences) face.push(o.morphTargetInfluences);
    // Keep consistent daylight colour and a low, broad reflection off the hair.
    if (["Roots", "Waves", "Brows", "Lashes"].includes(m.name))
      m.envMapIntensity = 0.52;
    if (m.name === "Eyes") m.envMapIntensity = 1.14;
    if (m.name === "Waves") {
      m.alphaToCoverage = true;
      m.alphaTest = 0.32;
    }
    o.frustumCulled = false;
    o.castShadow = [
      "cotton",
      "twill",
      "boot",
      "Selvedge",
      "Roots",
      "skin",
    ].includes(m.name);
    o.receiveShadow = true;
    if (["Lashes", "Brows", "brass"].includes(m.name)) light.push(o);
    if (m.name === "Waves") details.push(o);
  });
  const hair = Array.from(
    { length: 18 },
    (_, i) => joint["Lock" + String(i + 1).padStart(2, "0")],
  );
  if (
    face.length !== 2 ||
    !joint.Head ||
    hair.some((h) => !h) ||
    !details.length
  )
    throw Error("Incomplete Selvedge rig");
  const { Hips, Loins, Chest, Throat, Head, Vent, Collar, Pleat, Return } =
    joint;
  const origin = new T.Vector3(),
    chest = new T.Vector3(),
    center = new T.Vector3(),
    bend = new T.Vector3(),
    target = new T.Vector3(),
    ring = new T.Vector3();
  const torso = new T.Quaternion(),
    parent = new T.Quaternion(),
    tip = new T.Quaternion(),
    still = new T.Quaternion();
  const wrist = new T.Euler();
  const limbs = sides.map((s, i) => ({
    s,
    d: i === 0 ? 1 : -1,
    arm: chain(joint["Upper" + s], joint["Fore" + s], joint["Hand" + s]),
    leg: chain(joint["Thigh" + s], joint["Shin" + s], joint["Foot" + s]),
  }));
  let focus = 0,
    bank = 0,
    wind = 0;
  // Non-uniform blink intervals. Shape values are absolute samples of the D3 blink.
  const beats = [2.79, 7.03, 10.17, 10.59, 16.04, 19.61, 25.89, 30.15, 34.02];
  return (
    t: number,
    dt: number,
    m: Pick<Gait, "turn" | "trot" | "canter" | "amount" | "beat" | "phase">,
    lean: number,
    x: number,
    neck: T.Group,
    seat: T.Group,
    bit: readonly number[],
    low: boolean,
    reduce: boolean,
    race?: RacePose,
    grazing = 0,
    braking = 0,
  ) => {
    const { beat, phase, amount, trot, canter } = m;
    const prepare = race?.prepare ?? 0;
    const collect = race?.collect ?? 0;
    const release = race?.release ?? 0;
    let nearby = 0;
    for (const station of STATIONS)
      nearby = max(
        nearby,
        1 - smoothstep(abs(x - (station.x - STOP_BEFORE)), 0.4, 5.8),
      );
    const breath = sin(t * 1.56 + 0.23 * sin(0.44 * t)),
      look = sin(0.59 * t) * Math.pow(max(0, sin(0.84 * t)), 5);
    bank = reduce ? 0 : damp(bank, m.turn, 7, dt);
    focus = reduce ? 0 : damp(focus, race ? 0 : nearby, 2.65, dt);
    wind = reduce ? 0 : damp(wind, amount * (0.45 + 0.55 * canter), 5, dt);
    // Let the stirrups carry the rider through the trot, then hinge the
    // pelvis and follow the rolling suspension of the canter.
    const riding = race || reduce ? 0 : amount;
    const drive = riding * canter * (1 - 0.78 * braking);
    const sweep = drive * sin(phase - 0.92);
    const roll = amount * sin(phase - 0.48),
      load = (lean - 0.066) * (race ? 1.09 : 1) + 0.067 * sweep;
    const absorb = beat * (0.013 + 0.027 * trot - 0.009 * canter);
    const rise =
      amount * trot * (1 - canter) * (0.5 - 0.5 * cos(phase * 2 - 0.98));
    const glance =
      focus * (0.19 + 0.07 * sin(0.74 * t)) +
      0.115 * look +
      (race ? 0.38 : 0.27) * bank +
      0.19 * prepare -
      0.32 * release +
      0.024 * sin(t * 0.91);
    Hips.position.copy(bind.Hips);
    Hips.position.y +=
      (race ? 0.007 : 0.052 - 0.046 * braking) * rise -
      0.0019 * beat +
      drive * (0.037 - 0.031 * sin(phase - 0.23));
    Hips.position.z += 0.016 * sweep + 0.02 * drive;
    Hips.position.x += 0.003 * roll + 0.0018 * sin(0.89 * t);
    Hips.rotation.set(
      load * 0.17 - absorb * 0.44,
      0.013 * roll,
      0.011 * roll - 0.016 * bank,
    );
    Loins.rotation.set(
      load * 0.47 - absorb * 0.92,
      0.009 * roll,
      -0.014 * roll - (race ? 0.085 : 0.032) * bank,
    );
    Chest.rotation.set(
      load * 0.36 + absorb * 0.35 - 0.012 * breath,
      0.21 * glance - 0.021 * roll,
      0.008 * breath + 0.006 * roll,
    );
    Throat.rotation.set(
      -0.3 * load + 0.36 * absorb,
      0.29 * glance,
      0.009 * look,
    );
    Head.rotation.set(
      -0.52 * load +
        0.32 * absorb +
        0.069 * focus -
        0.029 * sin(t * 0.81) +
        0.19 * prepare -
        0.09 * release +
        0.26 * grazing -
        0.036 * sweep,
      0.5 * glance,
      0.024 * look - 0.027 * bank,
    );
    Vent.rotation.set(
      -0.008 * breath - 0.039 * wind + 0.013 * sin(4.37 * t) * wind,
      0.018 * roll,
      0.012 * bank,
    );
    Pleat.rotation.set(
      0.018 * absorb - 0.015 * wind,
      0.019 * roll + 0.008 * sin(2.1 * t),
      0,
    );
    Collar.rotation.set(-0.012 * breath - 0.026 * wind, 0.023 * glance, 0);
    for (let i = 0; i < hair.length; i++) {
      const response = (i === 0 ? 1.55 : 1) * (0.017 + 0.038 * wind);
      hair[i].rotation.set(
        -0.05 * wind + response * sin(t * (3.41 + i * 0.16) + i * 1.83),
        -0.043 * bank + 0.012 * sin(t * 2.3 + i),
        response * 0.58 * cos(t * (2.8 + i * 0.11) + i),
      );
      if (reduce) hair[i].quaternion.identity();
    }
    for (const o of light) o.visible = !low;
    for (const o of details) o.visible = !low;
    const cycle = t % 37.8;
    let close = 0;
    for (const b of beats)
      if (cycle >= b && cycle < b + 0.29)
        close =
          smoothstep(cycle, b, b + 0.084) *
          (1 - smoothstep(cycle, b + 0.112, b + 0.29));
    for (const weights of face) {
      weights[0] = 2 * min(close, 1 - close);
      weights[1] = max(0, 2 * close - 1);
      weights[2] = 0.31 * focus * (1 - close);
      weights[3] = 0.4 * wind * (1 - close);
      weights[4] = 0.09 * max(0, look) * (1 - close);
    }
    torso.copy(Hips.quaternion);
    chest.copy(Loins.position).applyQuaternion(torso).add(Hips.position);
    torso.multiply(Loins.quaternion);
    chest.add(origin.copy(Chest.position).applyQuaternion(torso));
    torso.multiply(Chest.quaternion);
    neck.updateMatrix();
    center.set(0, 0, 0);
    for (const { s, d, arm, leg } of limbs) {
      joint["Eye" + s].rotation.set(
        0.05 * focus + 0.018 * sin(t * 1.57),
        0.39 * glance + 0.025 * sin(t * 1.17),
        0,
      );
      origin
        .copy(joint["Thigh" + s].position)
        .applyQuaternion(Hips.quaternion)
        .add(Hips.position);
      bend.copy(bind["Shin" + s]);
      bend.z += 0.006 * beat;
      bend.x += 0.0025 * roll;
      leg(origin, Hips.quaternion, bind["Foot" + s], bend, still);
      const shoulder = joint["Clavicle" + s];
      shoulder.rotation.set(
        0.02 * breath,
        d * (-load * 0.19 + 0.023 * roll),
        d * (0.014 * breath - 0.023 * beat),
      );
      parent.copy(torso).multiply(shoulder.quaternion);
      origin
        .copy(shoulder.position)
        .applyQuaternion(torso)
        .add(chest)
        .add(bend.copy(joint["Upper" + s].position).applyQuaternion(parent));
      bend.copy(bind["Fore" + s]);
      bend.z += 0.22 * load + 0.008 * roll;
      bend.y += (race ? 0.027 : 0.026) * beat - 0.035 * grazing;
      bend.x += 0.005 * bank;
      const adjust =
        d * 0.005 * sin(1.57 * t) * Math.pow(max(0, sin(0.73 * t)), 4);
      target.copy(bind["Hand" + s]);
      target.y +=
        0.004 * breath -
        0.011 * beat +
        adjust +
        (0.034 + 0.009 * d) * prepare +
        0.026 * collect;
      target.z +=
        (race ? 0.319 : 0.205) * load +
        (race ? 0.026 : 0.009) * roll +
        adjust -
        (0.043 + 0.011 * d) * prepare -
        0.033 * collect +
        0.023 * release;
      if (race) {
        target.x += d * 0.056 * wind;
        target.y += 0.076 * wind;
      } else {
        target.z +=
          0.13 * load + 0.038 * sweep + 0.092 * grazing - 0.028 * braking;
        target.y +=
          0.035 * drive - 0.019 * sweep - 0.113 * grazing + 0.018 * braking;
        target.x += d * (0.017 * drive + 0.038 * grazing) + 0.04 * grazing;
      }
      target.x += 0.013 * bank + 0.002 * sin(0.73 * t);
      tip.setFromEuler(
        wrist.set(
          -0.036 * beat + 0.019 * breath + 0.17 * grazing,
          0.048 * bank,
          0.018 * d * roll,
        ),
      );
      arm(origin, parent, target, bend, tip);
      // Skin the free strip to its ring and sag control. From the web up to the
      // thumb it shares the wrist transform. Both tails meet at one return.
      ring
        .set(bit[0], bit[1], bit[2] * d)
        .applyMatrix4(neck.matrix)
        .sub(seat.position);
      joint["Bit" + s].position.set(ring.z, ring.y, -ring.x);
      ring.copy(joint["Bit" + s].position).sub(bind["Bit" + s]);
      target.sub(bind["Hand" + s]);
      center.addScaledVector(target, 0.5);
      const slack = joint["Slack" + s].position.copy(bind["Slack" + s]);
      slack.addScaledVector(ring, 0.56).addScaledVector(target, 0.44);
      slack.y -= 0.007 * beat + 0.004 * sin(2.31 * t) + 0.142 * grazing;
      slack.x += d * 0.105 * grazing;
      slack.z -= 0.094 * grazing;
      slack.y += 0.027 * prepare + 0.022 * collect - 0.012 * release;
    }
    Return.position.copy(bind.Return).add(center);
    Return.position.y -= 0.009 * beat;
  };
}
export async function loadSelvedge(dress?: (scene: T.Group) => void) {
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await bindData("selvedge"), "/models/");
  const sample = performanceRig(scene);
  dress?.(scene);
  return (body: T.Group, neck: T.Group, bit: readonly number[]) => {
    const seat = fitSaddle(body);
    scene.rotation.y = -Math.PI / 2;
    seat.add(scene);
    return (
      time: number,
      dt: number,
      motion: Gait,
      lean: number,
      x: number,
      low: boolean,
      reduce: boolean,
      race?: RacePose,
      grazing = 0,
      braking = 0,
    ) =>
      sample(
        time,
        dt,
        motion,
        lean,
        x,
        neck,
        seat,
        bit,
        low,
        reduce,
        race,
        grazing,
        braking,
      );
  };
}
