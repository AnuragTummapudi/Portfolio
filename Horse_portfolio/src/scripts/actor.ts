import { rideSound } from "./sound";
import { onForwardStride } from "./music";
import type { MountedProfile } from "./mounted-rig";
import * as THREE from "three";
import { createRider } from "./rider";
import { locomotion } from "./stride";
import { clouds } from "./clouds";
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
  // Keep the cloud cover until both rigs have been downloaded and decoded.
  // Only the explicit comparison URL can select the older rider.
  const [bay, character, customPair] = await Promise.all([
    import("./bay").then((m) => m.loadBay()),
    requested === "legacy"
      ? null
      : import("./selvedge").then((m) => m.loadSelvedge()),
    profile ? import("./mounted-rig").then((m) => m.loadPair(profile)) : null,
    world.landscape,
  ]);
  const { body, neck, ears, flex } = bay;
  const selvedge = character?.(body, neck, bay.bit);
  const rider = selvedge
    ? null
    : createRider(body, neck, bay.portrait, bay.bit);
  canvas.dataset.rider = selvedge ? "selvedge" : "legacy";

  world.carrier.add(body);
  world.carrier.add(bay.scene);
  const gait = locomotion(world.carrier, body, true);
  const local = [...world.carrier.children];
  let pair = customPair;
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
    bay.blink(t);
    rideSound(t, x, speed, screenX);
    const motion = gait(dt, t, speed, screenX, snap || reduced.matches);
    const { beat, turn } = motion;
    snap = false;
    const grazing =
      bay.trail?.(
        t,
        dt,
        motion,
        speed,
        target,
        altitude,
        reduced.matches,
        world.muzzle,
      ) ?? 0;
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
