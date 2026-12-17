import styles from "./game.css?inline";
import { files } from "./assets";
import { Mesh, MeshStandardMaterial, Vector3 } from "three";
import {
  coastingLine,
  approach,
  hurdles,
  jump,
  topSpeed,
  finish,
  gates,
  rank,
  startField,
  step,
  type Mark,
} from "./course";
import { lens, duration } from "./lens";
import { theatre, footing } from "./field";
import { mounts } from "./mounts";
import { optics } from "./optics";
import { venue } from "./venue";
import { raceAudio } from "./audio";
import type { Stage } from "../scripts/race-entry";
import type { Portfolio } from "../content/schema";

type Phase = "film" | "ready" | "count" | "running" | "finish" | "results";
type Copy = Portfolio["race"];
const bestKey = `at:five-lines-best:${finish}`;
const format = (s: number) => s.toFixed(2);
export type Game = Awaited<ReturnType<typeof prepare>>;
export async function prepare(
  stage: Stage,
  dialog: HTMLDialogElement,
  c: Copy,
  signal: AbortSignal,
  sound: boolean,
  context: AudioContext | undefined,
  leave: () => void,
  warming: (bytes?: number) => void,
) {
  const measure =
    ["127.0.0.1", "localhost"].includes(location.hostname) &&
    new URLSearchParams(location.search).has("measure");
  const { renderer } = stage;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  let low = document.documentElement.dataset.quality === "low";
  const set = theatre(stage.scene, low),
    rig = lens(),
    dust = footing(set.root);
  let preparing = false;
  const file = files(signal, (bytes) => {
    if (!preparing) warming(bytes);
  });
  const audio = raceAudio(context, file);
  const abort = () => audio.dispose();
  signal.addEventListener("abort", abort, { once: true });
  const lineup = mounts(
    set.root,
    (i, pos, leg, speed) => {
      audio.hoof(i, pos, leg, speed);
      if (!reduced.matches && (i === 2 || !low)) dust.strike(pos, speed, low);
    },
    file,
  );
  const trailGround = stage.scene.getObjectByName("Trail ground") as Mesh;
  const grass = (trailGround.material as MeshStandardMaterial).map;
  const stands = venue(set.root, low, c, grass ?? undefined, file);
  const loaded = Promise.allSettled([lineup, stands]);
  try {
    // A slow recording should never prevent the visitor from riding.
    const grace = new Promise<void>((resolve) => setTimeout(resolve, 1200));
    await Promise.all([
      lineup,
      stands,
      sound ? Promise.race([audio.ready, grace]) : null,
    ]);
    signal.throwIfAborted();
    preparing = true;
    warming();
    await renderer.compileAsync(set.scene, rig.camera);
    signal.throwIfAborted();
  } catch (e) {
    signal.removeEventListener("abort", abort);
    if (!signal.aborted) audio.dispose();
    void loaded.then(() => set.dispose());
    throw e;
  }
  signal.removeEventListener("abort", abort);
  const glass = optics(renderer);
  const horses = await lineup,
    ground = await stands;
  const life = new AbortController(),
    events = { signal: life.signal };
  const $ = <E extends HTMLElement = HTMLElement>(sel: string) =>
    dialog.querySelector<E>(sel)!;
  const rules = document.createElement("style");
  rules.textContent = styles;
  document.head.append(rules);
  const panel = $("[data-arena]"),
    pit = $("[data-pit]"),
    results = $("[data-results]");
  const count = $(".race-count"),
    call = $(".race-call"),
    marker = $(".pointer"),
    bearing = $(".bearing");
  const number = $("[data-position-race]"),
    timer = $("time"),
    speed = $("[data-speed]"),
    needle = $("[data-needle]"),
    distanceLine = $("[data-distance]"),
    gate = $("[data-gate]");
  const railNotice = $("[data-rail-notice]"),
    railCue = $("[data-rail-cue]"),
    railText = $("[data-rail-text]"),
    jumpButton = $("[data-leap]");
  const ticks = [...dialog.querySelectorAll<HTMLElement>(".sequence i")];
  const music = document.querySelector<HTMLButtonElement>(
    "[data-music-toggle]",
  );
  const track = document.querySelector<HTMLElement>("[data-music]");
  const held = new Set<string>(),
    touches = new Map<number, string>();
  const keys: Record<string, string> = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    KeyW: "up",
    KeyS: "down",
    KeyA: "left",
    KeyD: "right",
  };
  const paddles = [
    ...dialog.querySelectorAll<HTMLButtonElement>("[data-paddle]"),
  ];
  const options = [...pit.querySelectorAll<HTMLButtonElement>("[data-option]")];
  let field = startField(),
    phase: Phase = "film",
    paused = false,
    elapsed = 0,
    clock = 0,
    sim = 0,
    carry = 0;
  let excitement = 0.14,
    place = 1,
    announcement = 0,
    scale = 1,
    late = 0,
    disposed = false;
  let crowd = sound,
    effects = sound,
    redraw = true;
  const touch =
    matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  const startCue = $(".start-cue"),
    gap = $("[data-gap]");
  const aim = new Vector3(),
    edge = new Vector3();
  const lesson = touch ? $("[data-lessons] h3") : $("[data-begin]");
  const enabled = (k: string) =>
    held.has(k) || [...touches.values()].includes(k);
  const say = (text: string, seconds = 1.18) => {
    call.textContent = text;
    announcement = seconds;
  };
  function release() {
    held.clear();
    touches.clear();
    for (const b of paddles) b.classList.remove("pushed");
  }
  function sync() {
    const song = ["playing", "pending"].includes(track?.dataset.state || "");
    for (const b of options) {
      const k = b.dataset.option;
      const value =
        k === "effects"
          ? effects
          : k === "crowd"
            ? crowd
            : k === "music"
              ? song
              : !low;
      b.querySelector("b")!.textContent =
        k === "detail" ? (value ? c.high : c.low) : value ? c.on : c.off;
      b.setAttribute("aria-pressed", String(value));
      b.hidden = k === "music" && (!music || track?.hidden === true);
    }
    audio.set(crowd, effects, paused || document.hidden);
  }
  function resize() {
    redraw = true;
    const budget = (low ? 820000 : 1750000) / (innerWidth * innerHeight);
    renderer.setPixelRatio(
      Math.min(low ? 1 : 1.45, devicePixelRatio, Math.sqrt(budget)) * scale,
    );
    renderer.setSize(innerWidth, innerHeight, false);
  }
  const margin = $("[data-margin]");
  function showMargin() {
    const rival = Math.min(
      ...field.filter((r, i) => i !== 2 && r.finish).map((r) => r.finish),
    );
    if (Number.isFinite(rival)) {
      margin.textContent =
        (place === 1 ? c.winMargin : c.lossMargin) +
        "  " +
        format(Math.abs(field[2].finish - rival)) +
        c.seconds;
      margin.style.visibility = "visible";
    }
  }
  function change(next: Phase) {
    phase = next;
    elapsed = 0;
    panel.dataset.phase = next;
    results.hidden = next !== "results";
    count.textContent = "";
    call.textContent = "";
    if (next === "film") {
      audio.cue("intro");
      $("[data-skip-race]").focus();
    }
    if (next === "ready") lesson.focus({ preventScroll: true });
    startCue.textContent =
      next === "count" ? (touch ? c.goTouch : c.ready) : "";
    if (next === "count") {
      count.textContent = "3";
      audio.cue("count");
      panel.focus({ preventScroll: true });
    }
    if (next === "running") {
      audio.cue("go");
      say(c.go, 0.72);
    }
    if (next === "finish") {
      release();
      excitement = 1;
      place = rank(field);
      audio.cue(place === 1 ? "win" : "finish");
    }
    if (next === "results") {
      const p = field[2];
      let record = p.finish;
      try {
        const prev = Number(localStorage.getItem(bestKey));
        if (prev > 0) record = Math.min(prev, record);
        localStorage.setItem(bestKey, String(record));
      } catch {}
      $("[data-timed]").textContent = p.timed + " / " + hurdles.length;
      $("[data-time]").textContent = format(p.finish) + c.seconds;
      margin.style.visibility = "hidden";
      showMargin();
      $("[data-best]").textContent = format(record) + c.seconds;
      $("[data-clears]").textContent =
        p.marks.filter((m) => m === "clear").length + " / " + gates.length;
      const heading = $("[data-results] h3");
      heading.textContent = [c.victory, c.second, c.third, c.fourth, c.fifth][
        place - 1
      ];
      heading.focus({ preventScroll: true });
    }
  }
  function pause(value = true) {
    if (phase === "results" || value === paused) return;
    paused = value;
    pit.hidden = !value;
    panel.classList.toggle("paused", paused);
    release();
    sync();
    (paused ? $("[data-resume]") : phase === "ready" ? lesson : panel).focus({
      preventScroll: true,
    });
  }
  function escape() {
    if (phase === "results") leave();
    else pause(!paused);
  }
  function restart() {
    if (paused) pause(false);
    place = 1;
    clock = sim = carry = 0;
    panel.classList.remove("jump-film");
    railNotice.textContent = "";
    railCue.hidden = true;
    jumpButton.classList.remove("armed");
    excitement = 0.14;
    field = startField();
    audio.cue("reset");
    horses.reset();
    ground.reset();
    rig.reset();
    dust.reset();
    release();
    for (const tick of ticks) tick.className = "";
    change("ready");
  }
  function angle() {
    if (paused || phase === "film" || phase === "results" || phase === "finish")
      return;
    say(c[rig.cycle()]);
  }
  function begin() {
    if (!paused && phase === "ready") change("count");
  }
  function skip() {
    if (phase === "film") {
      audio.cue("skip");
      rig.reset();
      change("ready");
    }
  }
  function askJump() {
    if (phase !== "running" || paused) return;
    const player = field[2];
    if (player.air >= 0) return;
    jump(player);
    if (player.air === 0) audio.cue("takeoff");
  }
  jumpButton.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      askJump();
    },
    events,
  );
  jumpButton.addEventListener(
    "click",
    (e) => {
      if (!e.detail) askJump();
    },
    events,
  );
  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) escape();
      return;
    }
    if (paused || phase === "results" || phase === "finish") return;
    if (phase === "film") {
      if (["Space", "Enter"].includes(e.code)) {
        e.preventDefault();
        skip();
      }
      return;
    }
    if (e.code === "Space" && phase === "running") {
      e.preventDefault();
      if (!e.repeat) askJump();
      return;
    }
    if (e.code === "KeyC") {
      if (!e.repeat) angle();
      return;
    }
    if (keys[e.code]) {
      e.preventDefault();
      if (e.repeat) return;
      held.add(keys[e.code]);
      begin();
    }
  }
  addEventListener("keydown", onKey, { capture: true, ...events });
  addEventListener("keyup", (e) => held.delete(keys[e.code]), events);
  addEventListener("blur", () => pause(), events);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) pause();
      sync();
    },
    events,
  );
  reduced.addEventListener(
    "change",
    () => {
      if (reduced.matches) skip();
    },
    events,
  );
  addEventListener("resize", resize, events);
  $("[data-skip-race]").addEventListener("click", skip, events);
  $("[data-begin]").addEventListener("click", begin, events);
  $("[data-pause]").addEventListener("click", () => pause(), events);
  $("[data-resume]").addEventListener("click", () => pause(false), events);
  $("[data-angle]").addEventListener("click", angle, events);
  dialog
    .querySelectorAll("[data-reset]")
    .forEach((b) => b.addEventListener("click", restart, events));
  dialog
    .querySelectorAll("[data-leave]")
    .forEach((b) => b.addEventListener("click", leave, events));
  for (const b of options)
    b.addEventListener(
      "click",
      () => {
        switch (b.dataset.option) {
          case "crowd":
            crowd = !crowd;
            break;
          case "effects":
            effects = !effects;
            break;
          case "music":
            music?.click();
            break;
          case "detail":
            low = !low;
            scale = 1;
            resize();
            break;
        }
        sync();
      },
      events,
    );
  const observe = new MutationObserver(sync);
  if (track)
    observe.observe(track, {
      attributes: true,
      attributeFilter: ["data-state"],
    });
  for (const b of paddles) {
    b.addEventListener(
      "pointerdown",
      (e) => {
        if (paused) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        touches.set(e.pointerId, b.dataset.paddle!);
        b.classList.add("pushed");
        begin();
      },
      events,
    );
    const lift = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      b.classList.toggle("pushed", enabled(b.dataset.paddle!));
    };
    b.addEventListener("pointerup", lift, events);
    b.addEventListener("pointercancel", lift, events);
    b.addEventListener("lostpointercapture", lift, events);
  }
  function passage(i: number, k: number, result: Mark, side: number) {
    if (result === "hit") ground.hit(i, k, side);
    if (i !== 2) return;
    ticks[k].className = result;
    audio.cue(result);
    excitement = result === "clear" ? 0.63 : 0.46;
    say(
      result === "clear"
        ? c.passed + "  " + (k + 1)
        : result === "hit"
          ? c.clipped
          : c.miss,
      0.87,
    );
  }
  function advance(dt: number) {
    const input = {
      drive: enabled("up"),
      brake: enabled("down"),
      steer: +enabled("right") - Number(enabled("left")),
    };
    const h = 1 / 120;
    carry += dt;
    while (carry >= h) {
      const before = field[2].air;
      step(field, input, sim, h, passage);
      const p = field[2];
      if (before < 0 && p.air >= 0) audio.cue("takeoff");
      if (before >= 0 && p.air < 0) audio.cue("land");
      sim += h;
      carry -= h;
    }
    if (phase !== "running") return;
    if (field[2].finish) {
      change("finish");
      return;
    }
    const newPlace = rank(field);
    if (newPlace < place) excitement = 0.8;
    place = newPlace;
  }
  function hud() {
    const p = field[2],
      g = gates[p.next];
    const toRail = hurdles[p.rail] - p.s;
    const approaching = toRail > 0 && toRail <= approach && p.air < 0;
    if (railCue.hidden === approaching)
      railNotice.textContent = approaching
        ? [c.rail, touch ? c.jump : c.jumpKey].join(". ")
        : "";
    railCue.hidden = !approaching;
    jumpButton.classList.toggle("armed", approaching);
    if (approaching) {
      railCue.classList.toggle("queued", p.queued);
      railText.textContent = p.queued
        ? c.jumpReady
        : c.jump + "  ·  " + Math.ceil(toRail) + " " + c.metres;
    }
    number.textContent = String(place);
    const ahead =
      Math.max(...field.filter((_, i) => i !== 2).map((r) => r.s)) - p.s;
    gap.textContent =
      sim < 0.6
        ? ""
        : Math.abs(ahead).toFixed(1) +
          " " +
          c.metres +
          " " +
          (ahead > 0 ? c.behind : c.gap);
    const prompt =
      p.speed < 0.26 && !enabled("up") ? (touch ? c.goTouch : c.ready) : "";
    if (startCue.textContent !== prompt) startCue.textContent = prompt;
    timer.textContent = format(sim) + c.seconds;
    const km = String(Math.round(3.6 * p.speed));
    if (speed.textContent !== km) speed.textContent = km;
    needle.style.strokeDasharray =
      ((p.speed / topSpeed) * 100).toFixed(1) + " 100";
    distanceLine.style.transform = "scaleX(" + (p.s / finish).toFixed(4) + ")";
    gate.textContent = g
      ? c.gate + " " + (p.next + 1) + " / " + gates.length
      : c.stretch;
    marker.hidden = !g;
    const next = gates[p.next + 1];
    const distance = (g?.s ?? finish) - p.s;
    const dir = (v: number) => (Math.abs(v) < 0.65 ? "↑" : v < 0 ? "←" : "→");
    bearing.textContent = g
      ? dir(g.x - coastingLine(p, distance)) +
        " " +
        Math.ceil(distance) +
        " " +
        c.metres +
        (distance < 19
          ? "   ·   " + c.then + " " + (next ? dir(next.x - g.x) : c.finish)
          : "")
      : Math.ceil(distance) + " " + c.metres;
    if (!g) return;
    const project = (v: Vector3, x: number) =>
      v.set(x, 3.62, -g.s).project(rig.camera);
    project(aim, g.x);
    project(edge, g.x + g.half);
    marker.hidden = aim.z > 1 || aim.z < 0 || distance < 4 || aim.y > 0.56;
    if (!marker.hidden) {
      const w = Math.min(
        innerWidth * 0.42,
        Math.max(33, Math.abs(edge.x - aim.x) * innerWidth),
      );
      const screen = (aim.x + 1) * innerWidth * 0.5;
      const outside = screen < w * 0.5 || screen > innerWidth - w * 0.5;
      marker.classList.toggle("edge", outside);
      marker.classList.toggle("west", screen < innerWidth * 0.5);
      marker.style.width = outside ? "18px" : w + "px";
      marker.style.left =
        Math.max(22, Math.min(innerWidth - 22, screen)) + "px";
      marker.style.top = Math.max(12, Math.min(85, (1 - aim.y) * 50)) + "%";
    }
    if (
      p.next === 5 &&
      distance < 21 &&
      distance > 4 &&
      p.speed > 12 &&
      !call.textContent
    )
      say(c.collect, 0.85);
  }
  function tick(ms: number) {
    if (disposed || (paused && !redraw)) return;
    redraw = false;
    const real = Math.min(0.09, ms * 0.001);
    if (!paused) {
      // All five riders share continuous slow motion from takeoff to landing.
      const slow = field[2].featured && !reduced.matches;
      const dt = slow ? real * 0.4 : real;
      clock += dt;
      elapsed += dt;
      if (announcement > 0 && (announcement -= dt) <= 0) call.textContent = "";
      if (phase === "film" && elapsed >= duration) change("ready");
      if (phase === "count") {
        const value = 3 - Math.floor(elapsed / 0.78);
        if (value <= 0) {
          if (enabled("up")) change("running");
          else count.textContent = "";
        } else if (count.textContent !== String(value)) {
          count.textContent = String(value);
          audio.cue("count");
        }
      }
      if (phase === "running" || phase === "finish" || phase === "results")
        advance(dt);
      if (phase === "finish" && elapsed > (reduced.matches ? 0.6 : 3.3))
        change("results");
      const p = field[2];
      const feature = p.featured && !reduced.matches;
      const shot = feature ? p.air : -1;
      panel.classList.toggle("jump-film", feature);
      const film = phase === "film" ? elapsed : -1;
      const runout =
        phase === "finish" ? elapsed : phase === "results" ? 5 : -1;
      excitement +=
        (Math.max(0.09, (p.s - finish + 80) / 100, film > 0 ? 0.28 : 0) -
          excitement) *
        (1 - Math.exp(-dt * 1.8));
      const prep =
        film >= 3.6 && film <= 5.68
          ? Math.sin((Math.PI * (film - 3.6)) / 2.08)
          : 0;
      set.follow(p.s);
      horses.update(clock, dt, field, low, prep, feature);
      rig.update(
        p,
        dt,
        film,
        runout,
        reduced.matches,
        false,
        horses.eye,
        horses.stride,
        shot,
      );
      horses.interior(rig.interior);
      ground.update(clock, dt, p.s, p.next, excitement, low);
      dust.update(dt, rig.camera);
      audio.update(dt, field, rig.camera, excitement);
      if (phase === "running") hud();
      if (phase === "results" && margin.style.visibility === "hidden")
        showMargin();
      late = ms > 23 ? late + 1 : Math.max(0, late - 1);
      if (late > 35 && scale > 0.7) {
        scale -= 0.12;
        late = 0;
        resize();
      }
    }
    renderer.render(set.scene, rig.camera);
    if (!low)
      glass.draw(reduced.matches || !rig.following ? 0 : field[2].speed);
    if (measure) {
      Object.assign(window, {
        fiveLines: { field, phase, sim, paused, scale, info: renderer.info },
      });
    }
  }
  return {
    start() {
      panel.tabIndex = -1;
      panel.classList.toggle("use-touch", touch);
      resize();
      sync();
      change(reduced.matches ? "ready" : "film");
      if (document.hidden) pause();
    },
    escape,
    tick,
    dispose() {
      disposed = true;
      if (measure) Reflect.deleteProperty(window, "fiveLines");
      rules.remove();
      life.abort();
      glass.dispose();
      observe.disconnect();
      release();
      audio.dispose();
      set.dispose();
      panel.classList.remove("paused", "jump-film");
      railCue.hidden = true;
      jumpButton.classList.remove("armed");
      pit.hidden = results.hidden = true;
      panel.removeAttribute("data-phase");
      ticks.forEach((t) => (t.className = ""));
    },
  };
}
