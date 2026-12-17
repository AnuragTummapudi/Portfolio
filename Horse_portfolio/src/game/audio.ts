import type { RaceFile } from "./assets";
import type { PerspectiveCamera, Vector3 } from "three";
import { finish, topSpeed, type Runner } from "./course";
import { clips } from "./audio-clips";

type Cue =
  | "takeoff"
  | "land"
  | "count"
  | "go"
  | "clear"
  | "hit"
  | "miss"
  | "finish"
  | "win"
  | "intro"
  | "skip"
  | "reset";
type Mix = {
  ready: Promise<void>;
  set(crowd: boolean, effects: boolean, paused: boolean): void;
  update(
    dt: number,
    field: Runner[],
    camera: PerspectiveCamera,
    excitement: number,
  ): void;
  hoof(lane: number, pos: Vector3, leg: number, speed: number): void;
  cue(type: Cue): void;
  dispose(): void;
};
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const vary = (spread: number) => 1 + (2 * Math.random() - 1) * spread;
const variant = (size: number) => Math.floor(Math.random() * size);
const silent: Mix = {
  ready: Promise.resolve(),
  set() {},
  update() {},
  hoof() {},
  cue() {},
  dispose() {},
};

/** A dedicated, gesture-unlocked context. No timers run independently of the race. */
export function raceAudio(ctx?: AudioContext, file?: RaceFile): Mix {
  try {
    if (!ctx) ctx = new AudioContext({ latencyHint: "interactive" });
    return createMix(ctx, file);
  } catch {
    void ctx?.close().catch(() => {});
    return silent;
  }
}

function createMix(ctx: AudioContext, file?: RaceFile): Mix {
  const cancel = new AbortController();
  const guard = ctx.createDynamicsCompressor();
  guard.threshold.value = -9;
  guard.knee.value = 6;
  guard.ratio.value = 8;
  guard.attack.value = 0.002;
  guard.release.value = 0.15;
  guard.connect(ctx.destination);
  function gain(to: AudioNode) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(to);
    return g;
  }
  const stands = gain(guard),
    arena = gain(guard);
  // A distant timber stand reflects some of the transient. Attenuate the
  // high end on this return and on the opposing horses, keeping the bay close.
  const reflection = ctx.createBiquadFilter();
  reflection.type = "lowpass";
  reflection.frequency.value = 2300;
  const bounce = ctx.createDelay(0.3);
  bounce.delayTime.value = 0.19;
  const wet = gain(guard);
  wet.gain.value = 0.115;
  arena.connect(reflection).connect(bounce).connect(wet);
  const distant = ctx.createBiquadFilter();
  distant.type = "lowpass";
  distant.frequency.value = 2800;
  distant.connect(arena);
  const beds = { low: gain(stands), high: gain(stands), wind: gain(stands) };
  const tracks = new Map<string, AudioBuffer>();
  const shots = new Set<AudioBufferSourceNode>();
  let effects = false,
    crowd = false,
    dead = false,
    previous = 0;
  let nextMix = 0,
    nextTack = 0,
    nextBreath = 0,
    nextRein = 0;
  let response = 0,
    hush = false,
    previousGate = 0;
  let camera: PerspectiveCamera | undefined;
  let player: Runner | undefined;
  const last = [0, 0, 0, 0, 0];
  const feet = new Float32Array(20).fill(-1);

  async function load(name: string) {
    const path = "audio/" + name + ".mp3";
    const buffer = file
      ? await file(path, cancel.signal)
      : await fetch("/race/" + path, { signal: cancel.signal }).then((res) =>
          res.arrayBuffer(),
        );
    const data = await ctx.decodeAudioData(buffer);
    if (dead) return;
    tracks.set(name, data);
    if (name === "stands") {
      for (const [key, bus] of Object.entries(beds)) {
        const [, start, length] = clips[key];
        const source = ctx.createBufferSource();
        source.buffer = data;
        source.loop = true;
        source.loopStart = start;
        source.loopEnd = start + length;
        source.connect(bus);
        source.start(0, start + Math.random() * length);
      }
    }
  }
  // A missing audio bank should never strand a visitor at the entry ticket.
  const ready = Promise.all(
    ["tack", "stands"].map((name) =>
      load(name).catch((e) => {
        if (!dead) console.warn("Race audio unavailable", e);
      }),
    ),
  ).then(() => {});

  function play(id: string, volume: number, pan = 0, rate = 1, delay = 0) {
    const [name, offset, length] = clips[id];
    const buffer = tracks.get(name);
    const audience = name === "stands";
    if (!buffer || dead || !(audience ? crowd : effects) || volume < 0.007)
      return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = gain(
      audience ? stands : delay && /^(drive|step)/.test(id) ? distant : arena,
    );
    level.gain.value = volume;
    const position = ctx.createStereoPanner();
    position.pan.value = clamp(pan, -0.95, 0.95);
    source.connect(position).connect(level);
    source.onended = () => {
      shots.delete(source);
      source.disconnect();
      position.disconnect();
      level.disconnect();
    };
    shots.add(source);
    source.start(ctx.currentTime + delay, offset, length);
  }

  function set(people: boolean, foley: boolean, paused: boolean) {
    if (dead) return;
    effects = !paused && foley;
    crowd = !paused && people;
    stands.gain.setTargetAtTime(crowd ? 0.8 : 0, ctx.currentTime, 0.025);
    arena.gain.setTargetAtTime(effects ? 0.92 : 0, ctx.currentTime, 0.018);
    // Freeze scheduled tack and animal cues on the same pause as the camera.
    if (paused) void ctx.suspend().catch(() => {});
    else if (ctx.state !== "running") void ctx.resume().catch(() => {});
  }

  function cue(type: Cue) {
    if (dead) return;
    switch (type) {
      case "skip":
      case "reset":
        for (const source of shots) source.stop();
        hush = false;
        response = 0;
        previous = 0;
        nextBreath = ctx.currentTime + 3;
        break;
      case "intro":
        play("cheer", 0.36, -0.15);
        play("snort", 0.29, 0.18, 0.92, 2.4);
        play("leather1", 0.19, -0.14, 0.85, 4.1);
        play("bit", 0.13, -0.07, 0.87, 4.34);
        nextBreath = ctx.currentTime + 9;
        break;
      case "count":
        hush = true;
        play("bell", 0.49, -0.12, 0.86 * vary(0.01));
        break;
      case "go":
        hush = false;
        response = 0.62;
        play("bell", 0.64, -0.12, 1.23);
        play("bell", 0.16, 0.25, 1.19, 0.13);
        play("cheer", 0.25, 0.09, 0.98, 0.2);
        break;
      case "takeoff":
        play("leather1", 0.35, 0, 0.75);
        play("breath", 0.4, 0, 0.68);
        break;
      case "land":
        play("drive4", 0.74, -0.08, 0.75);
        play("sand2", 0.58, 0.12, 0.79, 0.035);
        response = 0.83;
        break;
      case "clear":
        response = Math.max(0.37, response);
        play("bell", 0.22, 0, 1.48 * vary(0.03));
        break;
      case "hit":
        play("drum", 0.67, previousGate, 0.86 * vary(0.12));
        play("sand2", 0.34, previousGate, 0.65, 0.04);
        play("bit", 0.25, 0, 0.88, 0.08);
        break;
      case "miss":
        play("sand0", 0.41, 0, 0.56);
        play("sand1", 0.29, 0.1, 0.64, 0.11);
        play("breath", 0.24, 0, 0.9, 0.12);
        break;
      case "finish":
      case "win":
        response = 1;
        play("bell", 0.46, -0.13, 1.06);
        play("bell", 0.34, 0.14, 1.28, 0.19);
        play("cheer", 0.38, -0.12, 0.94);
        if (type === "win") play("ovation", 0.59, 0.09, 0.93, 0.12);
        play("snort", 0.37, -0.14, 0.91, 2.5);
        nextBreath = ctx.currentTime + 6;
        break;
    }
  }

  function update(
    dt: number,
    field: Runner[],
    view: PerspectiveCamera,
    excitement: number,
  ) {
    if (dead) return;
    camera = view;
    player = field[2];
    const { s, speed, x, lean, accel } = player;
    const t = ctx.currentTime;
    if (s < previous - 1) {
      for (const source of shots) source.stop();
      response = 0;
      hush = false;
      nextBreath = t + 2;
    }
    previous = s;
    previousGate = clamp(player.vx * 0.14, -0.7, 0.7);
    response *= Math.exp(-dt * 0.93);
    if (t < nextMix || (!effects && !crowd)) return;
    nextMix = t + 0.05;
    const proximity = Math.hypot(
      x - view.position.x,
      view.position.y - 1.4,
      view.position.z + s,
    );
    const close = 1 / (1 + proximity * 0.062);
    const rush = clamp(speed / topSpeed);
    const focus = player.featured ? 0.22 : 1;
    const terrace =
      Math.exp(-Math.abs(s - finish) / 42) + 0.46 * Math.exp(-s / 32);
    const settled = player.finish && !speed ? 0.22 : 1;
    const intensity = hush
      ? 0.04
      : settled * clamp(0.08 + excitement * 0.47 + response + terrace * 0.34);
    wet.gain.setTargetAtTime(0.042 + terrace * 0.102, t, 0.15);
    beds.low.gain.setTargetAtTime(
      0.23 + 0.09 * terrace - 0.1 * intensity,
      t,
      0.2,
    );
    beds.high.gain.setTargetAtTime(intensity * 0.48 * focus, t, 0.15);
    beds.wind.gain.setTargetAtTime(
      0.08 + rush * (0.15 + close * 0.16) * focus,
      t,
      0.18,
    );
    if (!nextBreath) nextBreath = t + 2;
    if (t > nextBreath) {
      play(
        speed < 1 && Math.random() > 0.5 ? "snort" : "breath",
        (0.13 + 0.12 * rush) * close,
        -0.06,
        vary(0.12),
      );
      nextBreath = t + (rush > 0.75 ? 2.8 : 7.2) * vary(0.24);
    }
    if (t > nextRein && speed > 0.7 && (Math.abs(lean) > 0.61 || accel < -3)) {
      play("bit", 0.13 * close, lean * 0.22, 0.85 * vary(0.1));
      nextRein = t + 0.84 * vary(0.28);
    }
  }

  // The rig calls this on support, never on a free-running metronome. Project
  // impacts onto the camera's right axis to retain spatial order through cuts.
  function hoof(lane: number, pos: Vector3, leg: number, speed: number) {
    if (dead || !effects || !camera || !player) return;
    const t = ctx.currentTime,
      index = lane * 4 + leg;
    if (t - feet[index] < 0.09) return;
    feet[index] = t;
    const own = lane === 2;
    const dx = pos.x - camera.position.x,
      dz = pos.z - camera.position.z;
    const d = Math.hypot(dx, camera.position.y - pos.y, dz);
    const axis = camera.matrixWorld.elements;
    const pan = (dx * axis[0] + dz * axis[2]) / (d + 1);
    const distance = Math.hypot(pos.x - player.x, pos.z + player.s);
    const weight = own
      ? 0.88 / (1 + d * 0.034)
      : 0.38 / (1 + distance * 0.066 + d * 0.042);
    const force = clamp(speed / 13);
    const emphasis = leg === 2 ? 1 : leg % 2 ? 0.79 : 0.93;
    const level = weight * (0.46 + 0.44 * force) * emphasis;
    const fast = speed > 5.7;
    const size = fast ? 8 : 5;
    last[lane] = (last[lane] + 1 + variant(size - 1)) % size;
    const rate = (0.9 + force * 0.09 + 0.035 * (lane - 2)) * vary(0.045);
    const delay = own ? 0 : Math.min(0.15, distance / 343);
    play(
      (fast ? "drive" : "step") + last[lane],
      level * vary(0.09),
      pan,
      rate,
      delay,
    );
    if (!own) return;
    const edge = clamp((Math.abs(pos.x) - 3.6) / 1.6);
    play(
      "sand" + variant(4),
      level * (0.15 + 0.18 * edge + 0.12 * player.impact),
      pan,
      0.83 * vary(0.14),
      0.022,
    );
    if (leg % 2 && t > nextTack) {
      play(
        "leather" + variant(4),
        weight * (0.14 + 0.1 * force),
        pan,
        0.87 * vary(0.14),
        0.036,
      );
      nextTack = t + (0.65 - 0.29 * force) * vary(0.15);
    }
  }

  function dispose() {
    if (dead) return;
    dead = true;
    cancel.abort();
    tracks.clear();
    shots.clear();
    stands.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    arena.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    window.setTimeout(() => void ctx.close().catch(() => {}), 48);
  }
  return { ready, set, cue, update, hoof, dispose };
}
