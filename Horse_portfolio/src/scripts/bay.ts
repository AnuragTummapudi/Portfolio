import { bindData } from "../scripts/bind";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { sculpt, hide, brass, ebony, group, satin } from "./sculpt";
import { trailHorse } from "./trail-horse";
import { fitEyes } from "./horse-eyes";
import { seeded } from "./terrain";
import type { locomotion } from "./stride";

export async function loadBay() {
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await bindData("mounted"), "/models/");
  return fitBay(scene);
}

// Race entries share one decoded bind, with an independent skeleton per horse.
export function fitBay(
  scene: T.Group,
  mane?: { coat: number; glint: number; seed: number; plait?: boolean },
) {
  const portrait = new T.Group();
  for (const key of ["portrait", "eyes", "coat", "hoof"]) {
    const mesh = scene.getObjectByName(key);
    if (!(mesh instanceof T.Mesh)) throw Error("Missing mounted mesh " + key);
    mesh.castShadow = mesh.receiveShadow = true;
    if (key === "portrait" || key === "eyes") {
      mesh.material = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: key === "eyes" ? 0.27 : 0.79,
      });
      portrait.add(mesh);
    } else {
      mesh.material = satin;
      mesh.frustumCulled = false;
    }
  }
  const bone = (name: string) => {
    const b = scene.getObjectByName(name);
    if (!(b instanceof T.Bone)) throw Error("Missing joint " + name);
    return b;
  };
  const back = bone("back"),
    poll = bone("poll"),
    dock = bone("dock");
  const legs = ["nearFore", "nearHind", "farFore", "farHind"].map((key) =>
    ["Upper", "Joint", "Cannon", "Pastern", "Sole"].map((s) => bone(key + s)),
  );
  const body = new T.Group(),
    neck = group(body, -0.51, 1.34),
    tail = group(body, 0.739, 1.414);
  const neckRest = neck.position.clone();
  const blink = fitEyes(neck);
  const ears = [
    group(neck, -0.68, 0.57, -0.084),
    group(neck, -0.68, 0.57, 0.084),
  ];
  const earBones = [bone("nearEar"), bone("farEar")];
  const rand = seeded(mane?.seed ?? 187),
    bridle = sculpt(neck),
    locks = sculpt(tail);
  const bit = [-0.795, 0.138, 0.098] as const;
  for (const d of [-1, 1]) {
    bridle.line(
      hide,
      0.011,
      [-0.552, 0.567, 0.085 * d],
      [-0.615, 0.421, 0.145 * d],
      [-0.716, 0.26, 0.128 * d],
      [bit[0], bit[1], bit[2] * d],
    );
    bridle.line(
      hide,
      0.014,
      [-0.704, 0.17, 0],
      [-0.77, 0.203, 0.11 * d],
      [-0.857, 0.24, 0.072 * d],
      [-0.893, 0.25, 0],
    );
    bridle.line(
      hide,
      0.012,
      [-0.548, 0.541, 0.08 * d],
      [-0.65, 0.514, 0.124 * d],
      [-0.728, 0.486, 0.096 * d],
      [-0.796, 0.474, 0],
    );
    bridle.oval(brass, [-0.616, 0.422, 0.148 * d], [0.012, 0.014, 0.005]);
    bridle.line(
      brass,
      0.004,
      [-0.795, 0.166, 0.098 * d],
      [-0.824, 0.138, 0.098 * d],
      [-0.795, 0.109, 0.098 * d],
      [-0.766, 0.138, 0.098 * d],
      [-0.795, 0.166, 0.098 * d],
    );
    if (!mane) {
      // Nostril and short velvet hairs around the grazing lip.
      bridle.oval(
        0x251917,
        [-0.879, 0.14, d * 0.067],
        [0.018, 0.028, 0.006],
        -0.39,
      );
      bridle.line(
        0x473029,
        0.004,
        [-0.891, 0.122, d * 0.071],
        [-0.895, 0.149, d * 0.068],
        [-0.882, 0.165, d * 0.068],
        [-0.866, 0.158, d * 0.075],
      );
      for (let k = 0; k < 7; k++) {
        const y = 0.051 + 0.004 * k,
          z = d * (0.045 + 0.002 * k);
        bridle.line(
          0x80664d,
          0.0008,
          [-0.857, y + 0.03, z],
          [-0.88, y, z * 1.29],
          [-0.91 + 0.003 * k, y - 0.022, z * 1.57],
        );
      }
    }
  }
  const crest = new T.Group();
  const fringe = mane ? bridle : sculpt(crest);
  const count = mane?.plait ? 0 : mane ? 34 : 100;
  for (let i = 0; i < count; i++) {
    const u = i / count,
      x = -0.576 + 0.72 * u,
      y = 0.619 - 0.266 * u - 0.11 * u * u,
      d = i % 3 ? -1 : 1;
    const length = 0.102 + rand() * 0.092;
    const w = 0.089 + 0.117 * u;
    fringe.skin(i % 5 ? (mane?.coat ?? 0x191414) : (mane?.glint ?? 0x382421), [
      [x, y, 0.009, 0.008],
      [x + 0.024, y - 0.029, 0.029, 0.037, d * w * 0.42],
      [x + 0.045, y - 0.08, 0.027, 0.024, d * w],
      [x + 0.065, y - length * 0.82, 0.017, 0.015, d * (w + 0.013)],
      [x + 0.063 + rand() * 0.055, y - length, 0.001, 0.002, d * (w + 0.034)],
    ]);
  }
  const hairs = mane?.plait ? 0 : mane ? 18 : 62;
  for (let i = 0; i < hairs; i++) {
    const t = i / hairs,
      x = -0.585 + 0.535 * t,
      y = 0.613 - 0.286 * t - 0.034 * t * t,
      z = -0.072 - 0.077 * t;
    fringe.line(
      i % 5 ? (mane?.coat ?? 0x251c19) : (mane?.glint ?? 0x453129),
      0.002 + rand() * 0.003,
      [x, y, 0],
      [x + 0.02, y - 0.024, z * 0.7],
      [x + 0.058, y - 0.087, z - 0.022],
      [x + 0.074 + rand() * 0.046, y - 0.106 - rand() * 0.105, z - 0.04],
    );
  }
  const sinus = (i: number) => 0.022 * Math.sin(i * 1.83);
  for (let i = 0; i < (mane && !mane.plait ? 26 : 44); i++) {
    const z = (rand() - 0.5) * 0.134,
      x = rand() * 0.092;
    if (mane) {
      const bend = 0.026 * Math.sin(i * 3.76),
        wind = rand() * 0.076;
      locks.skin(i % 7 ? mane.coat : mane.glint, [
        [-0.056 + x * 0.32, 0.105, 0.023, 0.016, z * 0.43],
        [0.064 + x * 0.46, -0.025, 0.055, 0.023, z * 0.74],
        [0.086 + x * 0.61, -0.245, 0.046, 0.021, z + bend],
        [0.125 + x, -0.46, 0.042, 0.019, z * 1.14 + bend],
        [
          0.18 + x + wind,
          -0.725 + 0.05 * rand(),
          0.026,
          0.017,
          z * 1.22 - bend,
        ],
        [
          0.235 + x * 1.4 + wind,
          -0.947 - 0.22 * rand(),
          0.001,
          0.001,
          z * 1.52 - bend,
        ],
      ]);
      continue;
    }
    locks.skin([ebony, 0x2a1e1c, 0x422c21, 0x171314, 0x251919][i % 5], [
      [-0.046 + x * 0.27, 0.105, 0.026, 0.017, z * 0.47],
      [0.045 + x * 0.54, -0.058, 0.052, 0.025, z * 0.87],
      [0.042 + x, -0.35, 0.043, 0.018, z + sinus(i)],
      [0.109 + x, -0.68, 0.026, 0.014, 1.35 * z + sinus(i + 0.6)],
      [
        0.16 + x * 1.48,
        -0.91 - rand() * 0.24,
        0.002,
        0.002,
        1.78 * z + sinus(i + 0.9),
      ],
    ]);
  }
  if (!mane) {
    // Break up the silhouette without transparent cards or extra draw calls.
    for (let i = 0; i < 78; i++) {
      const z = (rand() - 0.5) * 0.179,
        x = rand() * 0.125;
      const bend = (rand() - 0.5) * 0.091;
      locks.line(
        i % 6 ? 0x251b18 : 0x543c2c,
        0.001 + 0.0028 * rand(),
        [0.01, 0.063, z * 0.4],
        [0.065 + x * 0.39, -0.09, z],
        [0.039 + x, -0.374, z * 1.22 + bend],
        [0.083 + x + bend, -0.686, z * 1.38 + bend],
        [0.164 + x * 1.55 + bend, -0.89 - 0.24 * rand(), z * 1.65 - bend],
      );
    }
  }
  bridle.finish();
  locks.finish();
  if (!mane) fringe.finish();
  const trail = mane ? null : trailHorse(scene, body, neck, tail, crest);
  const pivot = new T.Vector3(),
    delta = new T.Vector3(),
    rest = new T.Vector3();
  function hinge(j: T.Bone, node: T.Group, bind = node.position) {
    j.quaternion.copy(body.quaternion).multiply(node.quaternion);
    j.position
      .copy(node.position)
      .applyMatrix4(body.matrix)
      .sub(pivot.copy(bind).applyQuaternion(j.quaternion));
  }
  // Rest pivots are measured in the reoriented bind mesh. Sole targets are
  // already in the carrier frame and include the sampled ground height.
  function flex(m: ReturnType<ReturnType<typeof locomotion>>) {
    back.position.copy(body.position);
    back.quaternion.copy(body.quaternion);
    hinge(poll, neck, neckRest);
    hinge(dock, tail);
    ears.forEach((ear, i) => {
      const b = earBones[i],
        base = rest.copy(ear.position).add(neckRest);
      b.quaternion.copy(poll.quaternion).multiply(ear.quaternion);
      b.position
        .copy(base)
        .applyQuaternion(poll.quaternion)
        .add(poll.position)
        .sub(pivot.copy(base).applyQuaternion(b.quaternion));
    });
    legs.forEach(([upper, joint, cannon, pastern, sole], i) => {
      const front = i % 2 === 0,
        d = i < 2 ? -1 : 1;
      rest.set(front ? -0.613 : 0.633, 0, d * (front ? 0.166 : 0.144));
      const target = m.soles[i];
      delta.subVectors(target, rest);
      const lift = m.lifts[i],
        angle = m.angles[i];
      sole.rotation.z = angle;
      sole.position
        .copy(target)
        .sub(pivot.copy(rest).applyQuaternion(sole.quaternion));
      // Couple the pastern to the hoof and rotate the cannon around the
      // fetlock. A blended rotation preserves the width of the lower leg.
      pastern.quaternion.copy(sole.quaternion);
      pastern.position.copy(sole.position);
      const ankle = front ? -0.537 : 0.682;
      const bend = front ? -0.172 : 0.045;
      const ax = ankle - rest.x,
        ay = 0.198;
      const dx = target.x + Math.cos(angle) * ax - Math.sin(angle) * ay;
      const dy = target.y + Math.sin(angle) * ax + Math.cos(angle) * ay;
      const kneeX = ankle + delta.x * 0.62 + bend * lift;
      const kneeY = 0.55 + delta.y * 0.65 + 0.074 * lift;
      cannon.rotation.z = Math.atan2(dx - kneeX, kneeY - dy);
      cannon.position
        .set(dx, dy, target.z)
        .sub(pivot.set(ankle, ay, rest.z).applyQuaternion(cannon.quaternion));
      const mid = pivot
        .set(ankle, 0.55, rest.z)
        .applyQuaternion(cannon.quaternion)
        .add(cannon.position);
      const jx = mid.x,
        jy = mid.y;
      joint.rotation.z = Math.atan2(
        jx - ankle - delta.x * 0.19,
        Math.max(0.19, 0.96 - jy + body.position.y),
      );
      joint.position
        .set(jx, jy, target.z)
        .sub(pivot.set(ankle, 0.55, rest.z).applyQuaternion(joint.quaternion));
      upper.position.copy(body.position);
      upper.position.x += 0.19 * delta.x;
    });
  }
  return { body, neck, tail, ears, flex, portrait, scene, bit, trail, blink };
}
