import { rideSound } from "./sound";
import { onForwardStride } from "./music";
import type { MountedProfile } from "./mounted-rig";
import * as THREE from "three";
import { createRider } from "./rider";
import { locomotion } from "./stride";
import { clouds } from "./clouds";
import { createHorse } from "./horse";
import { pathAt } from "./stations";
import { stationFrame } from "./stations-ui";
import { createWorld } from "./world";

export async function createActor(
  canvas: HTMLCanvasElement,
  quality: () => "high" | "low",
  profile?: MountedProfile,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft by default since r186
  const world = createWorld(renderer, quality());
  const requested = new URLSearchParams(location.search).get("rider");
  const useSelvedge = !profile && requested !== "legacy";
  const [bay, character] = await Promise.all([
    profile
      ? null
      : Promise.race([
          import("./bay")
            .then((m) => m.loadBay())
            .catch((e) => {
              console.warn("Mounted fallback", e);
              return null;
            }),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]),
    useSelvedge
      ? Promise.race([
          import("./selvedge")
            .then((m) => m.loadSelvedge())
            .catch((error) => {
              console.warn("Rider fallback", error);
              return null;
            }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
        ])
      : null,
    world.landscape,
  ]);
  const { body, neck, ears, tail, flex } = bay ?? createHorse();
  const selvedge = bay && character ? character(body, neck, bay.bit) : null;
  const rider = selvedge
    ? null
    : createRider(body, neck, bay?.portrait, bay?.bit);
  canvas.dataset.rider = selvedge ? "selvedge" : "legacy";

  world.carrier.add(body);
  if (bay) world.carrier.add(bay.scene);
  const gait = locomotion(world.carrier, body, !!bay);
  // Keep a complete local pair on any network, clip or socket failure.
  const local = [...world.carrier.children];
  let pair = profile
    ? await Promise.race([
        import("./mounted-rig")
          .then((m) => m.loadPair(profile))
          .catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ])
    : null;
  if (pair) {
    local.forEach((o) => (o.visible = false));
    world.carrier.add(pair.root);
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let mist: ReturnType<typeof clouds> | undefined;
  let previousX = 0;
  let flightTime = 0,
    snap = true,
    lean = 0.066;
  const { clamp } = THREE.MathUtils;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function layout() {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, quality() === "high" ? 1.65 : 1),
    );
    renderer.setSize(innerWidth, innerHeight, false);

    world.resize(innerWidth, innerHeight);
    world.setQuality(quality());
  }
  // Avoid recompiling the terrain with new environment lighting mid-shot.
  // A slow sky request can still finish after the first frame.
  await Promise.race([
    world.loaded,
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  layout();
  addEventListener("resize", layout);
  addEventListener("quality-change", layout);
  function render(
    time: number,
    deltaMs: number,
    altitude: number,
    rideProgress: number,
    beyond = false,
  ) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    const target = beyond ? 100 : pathAt(rideProgress);
    const { x, speed, accel, screenX } = world.update(
      target,
      dt,
      reduced.matches ? 0 : time,
      snap || reduced.matches,
      altitude,
    );
    // Use signed trail displacement, so grazing, camera motion, a restored
    // position and backing up never start the soundtrack.
    if (!snap && !beyond && altitude === 0 && x > previousX) onForwardStride();
    previousX = x;
    stationFrame(world, x, time, dt, target, speed, snap);
    const t = reduced.matches ? 0 : time;
    bay?.blink(t);
    rideSound(t, x, speed, screenX);
    const motion = gait(dt, t, speed, screenX, snap || reduced.matches);
    const { amount, beat, phase, turn } = motion;
    snap = false;
    const grazing =
      bay?.trail?.(
        t,
        dt,
        motion,
        speed,
        target,
        altitude,
        reduced.matches,
        world.muzzle,
      ) ?? 0;
    if (!bay) {
      neck.rotation.z =
        0.085 +
        0.017 * Math.sin(0.81 * t) +
        0.022 * Math.sin(0.32 * t) +
        amount * 0.044 * Math.sin(phase * 2 + 0.4);
      neck.rotation.y = 0.032 * Math.sin(0.52 * t) + turn * 0.13;
      tail.rotation.z = 0.05 + amount * 0.285 + 0.046 * Math.sin(t * 2.6);
      tail.rotation.x =
        0.06 * Math.sin(t * 2) +
        0.38 * Math.sin(t * 5) * Math.pow(Math.max(0, Math.cos(t * 0.91)), 12);
    }
    ears.forEach((ear, i) => {
      ear.rotation.x =
        (i ? 1 : -1) *
        (0.21 + 0.22 * Math.pow(Math.max(0, Math.sin(t * 1.8 + 3 * i)), 8));
      ear.rotation.z =
        0.18 +
        0.18 * Math.sin(0.9 * t + i) -
        0.35 * grazing +
        0.31 * Math.pow(Math.max(0, Math.sin(2.1 * t + i * 2.7)), 16);
    });
    const braking =
      THREE.MathUtils.smoothstep(-accel, 0.55, 5.1) *
      THREE.MathUtils.smoothstep(speed, 0.35, 1.6);
    const pitch =
      0.066 +
      0.222 * grazing +
      0.036 * Math.min(speed, 7) +
      0.128 * motion.canter +
      0.075 * THREE.MathUtils.smoothstep(speed, 6, 12) +
      clamp(accel * 0.024, -0.154, 0.106) -
      0.102 * braking;
    lean = reduced.matches
      ? 0.066
      : THREE.MathUtils.damp(lean, pitch, 6 + braking * 4, dt);
    if (pair) {
      try {
        pair.sample({ ...motion, time: t, lean });
      } catch {
        world.carrier.remove(pair.root);
        local.forEach((o) => (o.visible = true));
        pair = null;
      }
    }
    if (!pair) {
      flex(motion);
      if (selvedge)
        selvedge(
          t,
          dt,
          motion,
          lean,
          x,
          quality() === "low",
          reduced.matches,
          undefined,
          grazing,
          braking,
        );
      else rider?.(t, lean, beat, turn);
    }
    world.cull();
    renderer.render(world.scene, world.camera);
    if (altitude > 0.04) {
      mist ??= clouds(renderer);
      flightTime += Math.min(deltaMs, 100) / 1000;
      mist.draw(world.camera, flightTime, quality() === "low", deltaMs);
    } else if (mist) {
      mist.dispose();
      mist = undefined;
    }
  }
  return { render, renderer, scene: world.scene, layout };
}
