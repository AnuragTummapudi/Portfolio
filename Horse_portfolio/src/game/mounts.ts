import type { RaceFile } from "./assets";
import { bindData } from "../scripts/bind";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fitBay } from "../scripts/bay";
import { createRider } from "../scripts/rider";
import { loadSelvedge } from "../scripts/selvedge";
import { locomotion } from "../scripts/stride";
import { plait, ridingGloves } from "./groom";
import { topSpeed, type Runner } from "./course";

const { smoothstep, damp, clamp } = T.MathUtils;
const { sin, cos } = Math;
const teams = [
  // Sooty buckskin, iron grey, the trail bay, chestnut and seal brown.
  {
    coat: 0xb58551,
    mane: 0x211d19,
    streak: 0x483933,
    jacket: 0xe0d7be,
    trim: 0x274e53,
    breeches: 0x293a42,
    hat: 0x28565c,
    build: 0.95,
    height: 1.02,
    skin: 0x925e45,
  },
  {
    coat: 0xd3cec3,
    mane: 0x59534f,
    streak: 0xb7b2a9,
    jacket: 0x225279,
    trim: 0xe3d8bc,
    breeches: 0xb9af96,
    hat: 0x1c2836,
    build: 1.05,
    height: 0.97,
    skin: 0xdba079,
  },
  null,
  {
    coat: 0x9c4928,
    mane: 0x603222,
    streak: 0xc18b57,
    jacket: 0xdba136,
    trim: 0x402619,
    breeches: 0x353a32,
    hat: 0xd0b47e,
    build: 0.92,
    height: 0.95,
    skin: 0x7b4c34,
  },
  {
    coat: 0x352a27,
    mane: 0x151416,
    streak: 0x3f3c39,
    jacket: 0x216356,
    trim: 0xd9c899,
    breeches: 0x9c977f,
    hat: 0x182723,
    build: 1.03,
    height: 1.05,
    skin: 0xbd8259,
  },
];
type Team = NonNullable<(typeof teams)[number]>;
type Hoof = (
  lane: number,
  position: T.Vector3,
  leg: number,
  speed: number,
) => void;

// Press the original groom against the head before skinning, retaining the
// curls at the nape. Allow clearance for all 18 independently moving locks.
// Measurements are relative to the mounted Head joint, never to the trail.
function hatOn(scene: T.Group, cap: T.Group) {
  const head = scene.getObjectByName("Head")!;
  const center = head.getWorldPosition(new T.Vector3());
  const p = new T.Vector3();
  for (const name of ["Wear_Roots", "Wear_Waves"]) {
    const m = scene.getObjectByName(name) as T.SkinnedMesh;
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).sub(center);
      const dz = p.z - 0.017;
      const press = smoothstep(p.y, 0.012, 0.072);
      const radius = Math.hypot(
        p.x / 0.09,
        dz / 0.108,
        Math.max(0, p.y - 0.091) / 0.113,
      );
      const k = 1 - press * Math.max(0, 1 - 0.967 / radius);
      p.x *= k;
      p.z = 0.017 + dz * k;
      if (p.y > 0.091) p.y = 0.091 + (p.y - 0.091) * k;
      p.add(center);
      a.setXYZ(i, p.x, p.y, p.z);
    }
    a.needsUpdate = true;
  }
  head.add(cap);
}

// Meshopt stores positions in the normalised bind box. Sample the deformed
// rest mesh for leg markings. Share positions, normals, indices and weights.
function livery(bay: ReturnType<typeof fitBay>, team: Team, lane: number) {
  const mesh = bay.scene.getObjectByName("coat") as T.SkinnedMesh;
  const geometry = new T.BufferGeometry().copy(mesh.geometry);
  for (const [name, attribute] of Object.entries(mesh.geometry.attributes))
    if (name !== "color") geometry.setAttribute(name, attribute);
  geometry.setIndex(mesh.geometry.index);
  mesh.geometry = geometry;
  const base = new T.Color(team.coat);
  const point = new T.Color(team.mane);
  const mark = new T.Color(0xe1dacc);
  const vertex = new T.Color();
  const pos = new T.Vector3();
  const color = geometry.attributes.color;
  bay.scene.updateMatrixWorld(true);
  for (let i = 0; i < color.count; i++) {
    mesh.getVertexPosition(i, pos);
    const { x, y, z } = pos;
    const pigment = color.getX(i);
    const shadow =
      0.75 + 0.22 * smoothstep(y, 0.52, 1.55) + 0.07 * cos(9 * x + 2 * y);
    const dapple =
      lane === 1 ? 0.105 * sin(49 * x + 27 * z) * cos(51 * y + 21 * z) : 0;
    const white =
      lane === 3 || (lane === 4 && x < 0) || (lane === 0 && x > 0 && z < 0);
    const sock = white
      ? 1 - smoothstep(y + 0.013 * sin(95 * x), 0.28, 0.34)
      : 0;
    const blaze =
      (lane === 3 || lane === 4) && x < -1.19 && y < 1.89
        ? 1 - smoothstep(Math.abs(z), 0.018, 0.043)
        : 0;
    vertex
      .copy(point)
      .lerp(base, smoothstep(pigment, 0.013, 0.081))
      .lerp(mark, Math.max(sock, blaze))
      .multiplyScalar(shadow + dapple);
    color.setXYZ(i, vertex.r, vertex.g, vertex.b);
  }
  const face = bay.portrait.getObjectByName("portrait") as T.Mesh;
  const tint = (face.material as T.MeshStandardMaterial).color.setHex(
    team.skin,
  );
  const source = new T.Color(0xbb805e);
  tint.setRGB(tint.r / source.r, tint.g / source.g, tint.b / source.b);
}

// Batch each independently moving body section, excluding dynamic reins,
// helmet parts and skinned surfaces. Keep a conservative bound on the skin
// to let the renderer discard riders behind the chase camera.
function batch(mount: T.Group, silk: T.Material) {
  const sections: T.Object3D[] = [];
  mount.traverse((o) => {
    if (o instanceof T.Group) sections.push(o);
    if (o instanceof T.SkinnedMesh) {
      o.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.3);
      o.frustumCulled = true;
    }
  });
  for (const g of sections) {
    const parts = g.children.filter(
      (m): m is T.Mesh =>
        m instanceof T.Mesh &&
        !(m instanceof T.SkinnedMesh) &&
        !m.name &&
        !!m.geometry.attributes.color,
    );
    if (!parts.length) continue;
    const merged =
      parts.length === 1
        ? parts[0].geometry
        : mergeGeometries(parts.map((m) => m.geometry));
    g.remove(...parts);
    const mesh = new T.Mesh(merged, silk);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}

// Contact darkening stays under each sole independently of the large,
// moving sun frustum. The soft core shrinks as the foot leaves the dirt.
function contactShadows() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(28,13,4,.89)");
  gradient.addColorStop(0.36, "rgba(42,22,8,.71)");
  gradient.addColorStop(0.63, "rgba(54,34,14,.26)");
  gradient.addColorStop(1, "rgba(63,32,14,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
    teams.length * 4,
  );
  mesh.frustumCulled = false;
  const matrix = new T.Matrix4();
  return {
    mesh,
    stamp(lane: number, carrier: T.Group, soles: T.Vector3[]) {
      for (const [i, sole] of soles.entries()) {
        const k = carrier.visible ? 1 - smoothstep(sole.y, 0.001, 0.123) : 0;
        matrix
          .makeScale(0.39 * k, 1, 0.31 * k)
          .setPosition(sole.x - 0.006, 0.004, sole.z)
          .premultiply(carrier.matrix);
        mesh.setMatrixAt(lane * 4 + i, matrix);
      }
    },
  };
}

export async function mounts(root: T.Group, onHoof: Hoof, file?: RaceFile) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const helmet = (
    file
      ? file("helmet.glb").then((data) => loader.parseAsync(data, "/race/"))
      : loader.loadAsync("/race/helmet.glb")
  ).then((gltf) => gltf.scene);
  let playerCap: T.Group;
  const [bind, cap, dress] = await Promise.all([
    bindData("mounted").then((data) => loader.parseAsync(data, "/models/")),
    helmet,
    loadSelvedge((scene) => {
      playerCap = new T.Group();
      hatOn(scene, playerCap);
    }),
  ]);
  cap.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
  });
  playerCap!.add(cap);
  const silk = new T.MeshStandardMaterial({
    roughness: 0.76,
    vertexColors: true,
    side: T.DoubleSide,
  });
  // Sculpt materials are module singletons also used by the trail.
  // A single copy per source lets arena teardown release all its own GPU data.
  const local = new Map<T.Material, T.Material>();
  const shadows = contactShadows();
  // Head and helmet remain present for every exterior angle.
  const head = playerCap!.parent!;
  const headwear: T.Mesh[] = [];
  const inside = { value: 0 };
  const obscuresEye =
    /^Wear_(Selvedge|Lashes|Eyes|Waves|Brows|Roots|finishing|collar|cotton|jersey)$/;
  const eye = new T.Vector3();
  let stride = 0;
  const carriers: T.Group[] = [];
  const riders = teams.map((team, lane) => {
    const carrier = new T.Group();
    root.add(carrier);
    carriers.push(carrier);
    const scene = clone(bind.scene) as T.Group;
    const bay = fitBay(
      scene,
      team
        ? { coat: team.mane, glint: team.streak, seed: 714 + lane }
        : { coat: 0x201717, glint: 0x422e24, seed: 187, plait: true },
    );
    const { body, neck, bit, tail, ears } = bay;
    if (!team) plait(neck);
    carrier.add(body, scene);
    const player = !team ? dress(body, neck, bit) : null;
    let rival: ReturnType<typeof createRider> | undefined;
    if (team) {
      livery(bay, team, lane);
      const helmet = cap.clone();
      helmet.traverse((o) => {
        if (o instanceof T.Mesh && o.material.name === "Cap") {
          o.material = o.material.clone();
          o.material.color.setHex(team.hat);
        }
      });
      helmet.rotation.y = -Math.PI / 2;
      helmet.scale.set(1.16, 1.02, 1.14);
      helmet.position.set(0.019, 0.037, 0);
      rival = createRider(body, neck, bay.portrait, bit, { helmet, ...team });
      batch(carrier, silk);
    }
    if (!team) {
      playerCap!.traverse((o) => {
        if (o instanceof T.Mesh) headwear.push(o);
      });
      carrier.traverse((o) => {
        if (o instanceof T.Mesh && obscuresEye.test(o.name)) headwear.push(o);
      });
    }
    carrier.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        !o.material.vertexColors ||
        o.material === silk
      )
        return;
      const base = o.material as T.Material;
      if (!local.has(base)) {
        const copy = base.clone();
        copy.onBeforeCompile = base.onBeforeCompile;
        local.set(base, copy);
      }
      o.material = local.get(base)!;
    });
    if (!team) {
      const skin = carrier.getObjectByName("Wear_skin") as T.SkinnedMesh;
      ridingGloves(skin.material as T.MeshStandardMaterial, inside);
    }
    let airborne = false;
    const gait = locomotion(carrier, body, true, {
      phase: (lane * 0.39 + 0.16) % 1,
      contact: (position, leg, speed) => onHoof(lane, position, leg, speed),
    });
    let lean = 0.066;
    const action = { prepare: 0, collect: 0, release: 0 };
    return (
      time: number,
      dt: number,
      r: Runner,
      low: boolean,
      prep: number,
      reset: boolean,
    ) => {
      const t = time + lane * 1.72;
      bay.blink(reduced.matches ? 0 : t);
      carrier.position.set(r.x, 0, -r.s);
      carrier.rotation.y = -Math.PI / 2 - r.yaw;
      const air = Math.max(0, r.air);
      const arc = 4 * air * (1 - air);
      airborne = r.air >= 0;
      const motion = gait(dt, t, r.speed, 0, reset);
      // The gait solver stays in track coordinates throughout flight. Fold
      // the forefeet first, then trail the hocks and reach into the landing.
      if (airborne) {
        motion.soles.forEach((foot, i) => {
          const fore = i % 2 === 0;
          const tuck =
            smoothstep(air, fore ? 0 : 0.08, fore ? 0.28 : 0.43) *
            (1 - smoothstep(air, fore ? 0.55 : 0.69, fore ? 0.87 : 1));
          const reach = fore
            ? smoothstep(air, 0.52, 0.8) * (1 - smoothstep(air, 0.8, 1))
            : 0;
          foot.x =
            T.MathUtils.lerp(foot.x, fore ? -0.39 : 1.01, tuck) - 0.26 * reach;
          foot.y = T.MathUtils.lerp(foot.y, fore ? 0.48 : 0.29, tuck);
          motion.lifts[i] = T.MathUtils.lerp(
            motion.lifts[i],
            fore ? 1.35 : 0.83,
            tuck,
          );
          motion.angles[i] = T.MathUtils.lerp(
            motion.angles[i],
            fore ? 1.14 : 0.62,
            tuck,
          );
        });
      }
      shadows.stamp(lane, carrier, motion.soles);
      carrier.position.y = 0.57 * arc;
      carrier.updateMatrix();
      const { beat, phase, amount, canter } = motion;
      const gallop = smoothstep(r.speed, 7, topSpeed);
      const drive = clamp(r.accel / 4.7, -1, 1);
      const stumble = sin(Math.PI * r.impact) * r.impact;
      motion.turn = -r.lean;
      // Bank around the planted feet. Keep the saddle, withers and bit on
      // one articulated frame even through a hard half-halt.
      body.rotation.x -= 0.078 * r.lean * amount;
      body.rotation.z +=
        -0.164 * sin(2 * Math.PI * air) +
        0.064 * stumble -
        0.022 * drive * amount;
      body.position.y += gallop * 0.017 * beat - 0.036 * stumble;
      body.updateMatrix();
      action.prepare = prep;
      action.collect = Math.max(0, -drive) * amount;
      action.release = r.finish ? 1 - smoothstep(r.speed, 5, 13.5) : 0;
      neck.rotation.z =
        -0.036 +
        0.019 * sin(t) +
        0.023 * sin(0.42 * t) +
        amount *
          (0.031 * sin(2 * phase + 0.4) + 0.049 * canter * sin(phase + 0.4)) +
        0.05 * gallop +
        0.085 * arc -
        0.06 * action.collect +
        0.04 * prep +
        0.075 * stumble;
      neck.rotation.y = 0.025 * sin(0.5 * t) - 0.112 * r.lean;
      tail.rotation.z =
        0.07 + amount * 0.27 + 0.42 * gallop + 0.061 * sin(t * 2.6);
      tail.rotation.x =
        0.108 * sin(t * 2) +
        0.16 * r.lean +
        0.39 * sin(t * 5) * Math.pow(Math.max(0, cos(t * 0.91)), 12);
      ears.forEach((ear, i) => {
        ear.rotation.x =
          (i ? 1 : -1) *
          (0.21 + 0.22 * Math.pow(Math.max(0, sin(t * 1.8 + 3 * i)), 8));
        ear.rotation.z = 0.17 + 0.18 * sin(0.9 * t + i) - 0.31 * gallop;
      });
      bay.flex(motion);
      const pitch =
        0.066 +
        0.208 * canter +
        0.405 * gallop +
        0.18 * arc +
        0.066 * drive * amount +
        0.058 * prep -
        0.102 * stumble -
        0.056 * action.release;
      lean = reset ? pitch : damp(lean, pitch, 7, dt);
      if (player) {
        player(t, dt, motion, lean, -100, low, false, action);
        head.localToWorld(eye.set(0, 0.061, 0.09));
        stride = beat;
      } else rival?.(t, lean, beat, motion.turn);
    };
  });
  root.add(shadows.mesh);
  let snap = true;
  return {
    eye,
    get stride() {
      return stride;
    },
    interior(value: boolean) {
      inside.value = Number(value);
      for (const mesh of headwear) mesh.layers.set(value ? 1 : 0);
    },
    update(
      time: number,
      dt: number,
      field: Runner[],
      low: boolean,
      preparation: number,
      feature = false,
    ) {
      // The isolated tracking camera shoots across the pack. Exclude its
      // foreground lanes from this shot only. Every runner still simulates.
      carriers[3].visible = carriers[4].visible = !feature;
      for (let i = 0; i < riders.length; i++)
        riders[i](time, dt, field[i], low, preparation, snap);
      shadows.mesh.instanceMatrix.needsUpdate = true;
      snap = false;
    },
    reset() {
      snap = true;
    },
  };
}
