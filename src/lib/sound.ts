export type Scene = "spring" | "coast";
type Cue =
  | "day"
  | "night"
  | "tap"
  | "paper"
  | "copy"
  | "falls"
  | "pool"
  | "leaves"
  | "flowers"
  | "fox"
  | "butterfly"
  | "bloom"
  | "beacon"
  | "sail"
  | "ride";

const visible = new Set<Scene>();
let player: ReturnType<typeof createPlayer> | undefined;

// Listen only to activation. Hover, scrolling, and focus changes stay silent.
// The scenes and the three special controls supply their own sounds.
function buttonPress(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest("a[href],button,summary");
  if (
    !target ||
    target.closest(
      ".scene,.invitation,.sound-toggle,.theme-toggle,.contact-text button",
    )
  )
    return;
  playSound(target.closest(".memories,.keepsake") ? "paper" : "tap");
}

function createPlayer(ctx: AudioContext, confirm: boolean) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  function channel(pan = 0) {
    const bus = ctx.createGain();
    bus.gain.value = 0.36;
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    bus.connect(stereo).connect(ctx.destination);
    const voices = new Set<AudioScheduledSourceNode>();

    function envelope(
      source: AudioScheduledSourceNode,
      at: number,
      length: number,
      level: number,
      attack: number,
      filter?: BiquadFilterNode,
    ) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + attack);
      if (filter) {
        source.connect(filter).connect(gain);
        gain.gain.linearRampToValueAtTime(0, at + length);
      } else {
        source.connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.00004, at + length);
      }
      gain.connect(bus);
      voices.add(source);
      source.onended = () => voices.delete(source);
      if (source instanceof AudioBufferSourceNode)
        source.start(at, rand(0, Math.max(0, noise.duration - length)));
      else source.start(at);
      source.stop(at + length);
    }

    function tone(
      at: number,
      hz: number,
      duration: number,
      level: number,
      to = hz,
      attack = 0.01,
    ) {
      const voice = ctx.createOscillator();
      voice.frequency.setValueAtTime(hz, at);
      voice.frequency.exponentialRampToValueAtTime(to, at + duration * 0.8);
      envelope(voice, at, duration, level, attack);
    }
    function wash(
      at: number,
      hz: number,
      duration: number,
      level: number,
      to: number,
      attack: number,
    ) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.setValueAtTime(hz, at);
      band.frequency.exponentialRampToValueAtTime(to, at + duration);
      envelope(source, at, duration, level, attack, band);
    }

    // A quiet felt attack, a rounded fundamental and two shorter partials.
    function pluck(at: number, hz: number, level: number, length = 0.59) {
      tone(at, hz, length, level, hz * 0.998, 0.005);
      tone(at, hz * 2.012, length * 0.48, level * 0.34, hz * 2, 0.003);
      tone(at, hz * 3.92, length * 0.22, level * 0.11, hz * 3.9, 0.002);
      wash(at, 1800, 0.037, level * 0.43, 510, 0.003);
    }

    function stop(fade = 0.07) {
      const t = ctx.currentTime;
      if (document.hidden) fade = 0;
      bus.gain.setTargetAtTime(0, t, Math.max(0.003, fade / 5));
      for (const source of voices) source.stop(t + fade);
    }
    return { tone, wash, pluck, stop };
  }

  let effects = channel();
  let springEffects: ReturnType<typeof channel> | undefined;
  const nature = new Set<Cue>([
    "fox",
    "pool",
    "leaves",
    "flowers",
    "falls",
    "butterfly",
  ]);
  let lastUI = -1,
    lastEffect = -1;
  function play(cue: Cue) {
    const t = ctx.currentTime;
    if (document.hidden) return;
    if (cue === "tap" || cue === "paper") {
      if (t - lastUI < 0.048) return;
      lastUI = t;
    } else {
      if (t - lastEffect < 0.065 && cue !== "day" && cue !== "night") return;
      lastEffect = t;
    }
    const { tone, wash, pluck } = nature.has(cue)
      ? (springEffects ??= channel())
      : effects;
    switch (cue) {
      case "tap": {
        const key = rand(392, 417);
        tone(t, key, 0.074, 0.117, key * 0.57, 0.002);
        tone(t, key * 2.84, 0.053, 0.037, key * 1.8, 0.002);
        wash(t, 1490, 0.031, 0.115, 480, 0.002);
        break;
      }
      case "paper":
        wash(t, 640, 0.104, 0.125, 2950, 0.036);
        wash(t + 0.038, 2700, 0.086, 0.07, 805, 0.011);
        tone(t + 0.052, 302, 0.073, 0.065, 165, 0.003);
        break;
      case "copy":
        pluck(t, 659, 0.102, 0.23);
        pluck(t + 0.072, 988, 0.076, 0.32);
        break;
      case "day":
      case "night": {
        const dusk = cue === "night";
        pluck(t, dusk ? 659 : 392, 0.122, 0.74);
        pluck(t + 0.112, dusk ? 440 : 587, 0.092, 1.12);
        tone(t + 0.16, dusk ? 220 : 294, 1.31, 0.052, undefined, 0.131);
        wash(t, 710, 0.53, 0.065, dusk ? 270 : 1250, 0.135);
        break;
      }
      case "fox":
        wash(t, 620, 0.19, 0.09, 2160, 0.038);
        wash(t + 0.13, 2000, 0.26, 0.07, 970, 0.024);
        pluck(t + 0.085, 493.88, 0.084, 0.31);
        pluck(t + 0.186, 659, 0.059, 0.42);
        break;
      case "pool":
        wash(t, 760, 0.21, 0.126, 2700, 0.042);
        tone(t + 0.032, 355, 0.114, 0.152, 926, 0.009);
        tone(t + 0.116, 630, 0.123, 0.085, 1380, 0.008);
        wash(t + 1.05, 1740, 0.38, 0.156, 452, 0.036);
        tone(t + 1.075, 286, 0.174, 0.13, 800, 0.009);
        tone(t + 1.192, 559, 0.12, 0.061, 1110, 0.01);
        tone(t + 1.318, 744, 0.084, 0.038, 1225, 0.01);
        break;
      case "falls":
        wash(t, 401, 2.73, 0.29, 739, 1.09);
        wash(t + 0.18, 1120, 2.12, 0.12, 2960, 0.78);
        for (let i = 0; i < 8; i++)
          tone(
            t + rand(0.58, 2.35),
            rand(344, 590),
            0.16,
            0.038,
            rand(700, 985),
            0.012,
          );
        break;
      case "butterfly":
        pluck(t, 880, 0.083, 0.57);
        pluck(t + 0.145, 1318.5, 0.055, 0.79);
        tone(t + 0.24, 1760, 0.88, 0.021, 1756, 0.066);
        break;
      case "leaves":
      case "flowers":
      case "bloom":
        for (const gap of [0, 0.1, 0.34])
          wash(t + gap, 1650, 0.38, 0.085, rand(430, 3100), 0.05);
        if (cue !== "leaves") {
          pluck(t, 587, 0.087);
          pluck(t + 0.13, 739.99, 0.071);
          pluck(t + 0.27, 988, 0.051);
        }
        break;
      case "beacon":
        tone(t, 196, 1.45, 0.13, 195, 0.24);
        pluck(t + 0.07, 392, 0.094, 0.82);
        pluck(t + 0.23, 587, 0.067, 0.94);
        break;
      case "sail":
        wash(t, 480, 0.77, 0.39, 1500, 0.21);
        wash(t + 0.2, 2100, 0.84, 0.16, 450, 0.2);
        tone(t + 0.27, 572, 0.29, 0.11, 940);
        break;
      case "ride":
        for (const offset of [0, 0.09, 0.21, 0.42, 0.5, 0.61]) {
          tone(t + offset, 185, 0.14, 0.26, 76, 0.004);
          wash(t + offset, 950, 0.08, 0.34, 320, 0.004);
        }
        wash(t + 0.28, 300, 1.05, 0.28, 1800, 0.47);
        break;
    }
  }

  // Water occupies the left of the panorama. Two overlapping noise bands
  // continue through dusk, independent of the changing wildlife.
  let water: ReturnType<typeof channel> | undefined;
  let wildlife: ReturnType<typeof channel> | undefined;
  let place: Scene | undefined;
  let waterTimer: number | undefined;
  let callTimer: number | undefined;
  function swell() {
    if (!water) return;
    const t = ctx.currentTime;
    if (place === "spring") {
      water.wash(t, rand(276, 425), 6.8, 0.119, rand(380, 490), 2.15);
      water.wash(t, rand(1550, 1920), 6.8, 0.03, rand(2350, 2820), 2.35);
      for (let i = 0; i < 4; i++) {
        const pitch = rand(350, 720);
        water.tone(
          t + rand(0.08, 2.84),
          pitch,
          0.122,
          rand(0.005, 0.014),
          pitch * 1.75,
        );
      }
      waterTimer = window.setTimeout(swell, 3100);
    } else {
      water.wash(t, 225, 5.87, 0.103, 538, 1.86);
      water.wash(t, 370, 4.73, 0.194, 1550, 1.89);
      water.wash(t + 1.3, 1780, 2.75, 0.092, 660, 0.8);
      waterTimer = window.setTimeout(swell, 4900);
    }
  }

  function call() {
    if (!wildlife) return;
    const t = ctx.currentTime;
    const night = document.documentElement.dataset.theme === "dark";
    if (night) {
      const pitch = rand(2690, 3420);
      for (const gap of [0, rand(0.55, 0.81)]) {
        for (let i = 0; i < 4; i++) {
          wildlife.tone(
            t + gap + i * 0.069,
            pitch,
            0.057,
            0.009,
            pitch * 1.033,
            0.014,
          );
        }
      }
    } else if (place === "spring") {
      const pitch = rand(1520, 2010);
      wildlife.tone(t, pitch, 0.173, 0.021, pitch * 1.36, 0.048);
      wildlife.tone(t + 0.184, pitch * 1.28, 0.202, 0.019, pitch * 0.92, 0.039);
      if (Math.random() > 0.33)
        wildlife.tone(
          t + 0.47,
          pitch * 0.94,
          0.146,
          0.011,
          pitch * 1.41,
          0.035,
        );
    }
    callTimer = window.setTimeout(
      call,
      night ? rand(2800, 5700) : rand(4400, 9300),
    );
  }

  function clearScene() {
    springEffects?.stop(0.12);
    springEffects = undefined;
    window.clearTimeout(waterTimer);
    window.clearTimeout(callTimer);
    water?.stop(0.32);
    wildlife?.stop(0.34);
    place = water = wildlife = undefined;
  }
  function refresh() {
    const next = visible.has("coast")
      ? "coast"
      : visible.has("spring")
        ? "spring"
        : undefined;
    if (document.hidden || !next) {
      clearScene();
      return;
    }
    if (next !== place) {
      clearScene();
      place = next;
      water = channel(place === "spring" ? -0.26 : 0);
      swell();
    }
    window.clearTimeout(callTimer);
    wildlife?.stop(0.8);
    wildlife = channel(0.27);
    callTimer = window.setTimeout(call, rand(570, 1300));
  }
  function visibility() {
    if (document.hidden) {
      effects.stop();
      void ctx.suspend().catch(() => {});
    } else {
      effects = channel();
      void ctx.resume().catch(() => {});
    }
    refresh();
  }
  function dispose() {
    window.removeEventListener("portfolio-theme", refresh);
    document.removeEventListener("visibilitychange", visibility);
    document.removeEventListener("click", buttonPress);
    clearScene();
    effects.stop();
    window.setTimeout(() => void ctx.close().catch(() => {}), 110);
  }

  void ctx.resume().catch(() => {});
  window.addEventListener("portfolio-theme", refresh);
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("click", buttonPress);
  if (confirm) {
    effects.pluck(ctx.currentTime, 494, 0.09, 0.28);
    effects.pluck(ctx.currentTime + 0.07, 740, 0.061, 0.39);
  }
  refresh();
  return { play, refresh, dispose };
}
// Called inside a click to unlock Web Audio on touch devices.
export function enableSound(on: boolean, confirm = true): boolean {
  if (!on) {
    player?.dispose();
    player = undefined;
  } else if (!player && typeof AudioContext !== "undefined") {
    try {
      player = createPlayer(new AudioContext(), confirm);
    } catch {
      // Audio can be unavailable in restricted browser contexts.
    }
  }
  return Boolean(player);
}

export function playSound(cue: Cue): void {
  player?.play(cue);
}

export function playRide() {
  try {
    if (localStorage.getItem("at:ambience") === "off") return;
  } catch { /* Storage is optional. */ }
  playSound("ride");
}

export function setSceneVisible(scene: Scene, isVisible: boolean): void {
  if (visible.has(scene) === isVisible) return;
  if (isVisible) visible.add(scene);
  else visible.delete(scene);
  player?.refresh();
}
