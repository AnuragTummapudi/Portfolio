import * as T from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { locomotion } from "./stride";
type Motion = ReturnType<ReturnType<typeof locomotion>> & {
  time: number;
  lean: number;
};
type Gait = "idle" | "walk" | "trot" | "canter";
type Description<K extends string> = {
  url: string;
  sockets: Record<K, string>;
  clips: Record<Gait, string>;
};
type Horse = "seat" | "bitL" | "bitR" | "foreL" | "foreR" | "hindL" | "hindR";
type Rider = "pelvis" | "handL" | "handR" | "bootL" | "bootR" | "spine";
export interface MountedProfile {
  horse: Description<Horse>;
  rider: Description<Rider>;
  // Apply asset-specific local corrections after sampling both independent rigs.
  correct: (
    motion: Motion,
    horse: Record<Horse, T.Object3D>,
    rider: Record<Rider, T.Object3D>,
  ) => void;
}
// Assets are exported in metres, -X forward, in-place clips with aligned contact zero.
export function bindRig<K extends string>(
  asset: GLTF,
  profile: Description<K>,
) {
  const root = asset.scene,
    mixer = new T.AnimationMixer(root);
  const nodes = new Map<string, T.Object3D[]>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    if (!nodes.has(o.name)) nodes.set(o.name, []);
    nodes.get(o.name)!.push(o);
  });
  const sockets = {} as Record<K, T.Object3D>;
  for (const key of Object.keys(profile.sockets) as K[]) {
    const matches = nodes.get(profile.sockets[key]);
    if (matches?.length !== 1)
      throw new Error("Missing or ambiguous socket " + key);
    sockets[key] = matches[0];
  }
  const rest = Object.values<T.Object3D>(sockets).map((o) => ({
    o,
    p: o.position.clone(),
    q: o.quaternion.clone(),
    s: o.scale.clone(),
  }));
  const actions = (["idle", "walk", "trot", "canter"] as const).map((key) => {
    const clip = T.AnimationClip.findByName(
      asset.animations,
      profile.clips[key],
    );
    if (!clip || clip.duration <= 0) throw new Error("Missing clip " + key);
    return mixer.clipAction(clip).play();
  });
  if (new Set(actions).size !== actions.length)
    throw new Error("Expected separate clips");
  return {
    root,
    sockets,
    sample(m: Motion) {
      for (const { o, p, q, s } of rest) {
        o.position.copy(p);
        o.quaternion.copy(q);
        o.scale.copy(s);
      }
      const weights = [
        1 - m.amount,
        m.amount * (1 - m.trot),
        m.amount * (m.trot - m.canter),
        m.amount * m.canter,
      ];
      actions.forEach((a, i) => {
        const duration = a.getClip().duration;
        a.time = i
          ? duration * ((m.phase / (2 * Math.PI)) % 1)
          : m.time % duration;
        a.setEffectiveWeight(weights[i]);
      });
      mixer.update(0);
    },
  };
}
export async function loadPair(profile: MountedProfile) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [mount, person] = await Promise.all([
    loader.loadAsync(profile.horse.url),
    loader.loadAsync(profile.rider.url),
  ]);
  const horse = bindRig(mount, profile.horse),
    rider = bindRig(person, profile.rider);
  const root = new T.Group();
  root.add(horse.root);
  horse.sockets.seat.add(rider.root);
  return {
    root,
    sample(m: Motion) {
      horse.sample(m);
      rider.sample(m);
      profile.correct(m, horse.sockets, rider.sockets);
    },
  };
}
