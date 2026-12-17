import { outputGraph, scoreActive, duckAmbience } from "./sound";

let widget: HTMLElement | undefined;
let autoStart: (() => void) | undefined;
let raceMode: ((active: boolean) => void) | undefined;
let stopForExit: ((immediate: boolean) => void) | undefined;

export function leaveRide(immediate: boolean) {
  autoStart = undefined;
  stopForExit?.(immediate);
}

export function setRaceMode(active: boolean) {
  raceMode?.(active);
}

export function startRide() {
  if (widget) widget.hidden = false;
}

export function onForwardStride() {
  if (widget?.hidden || !autoStart) return;
  autoStart();
  autoStart = undefined;
}

export function initMusic(el: HTMLElement) {
  if (!window.AudioContext) return;
  widget = el;
  const toggle = el.querySelector<HTMLButtonElement>("[data-music-toggle]")!;
  const status = el.querySelector<HTMLElement>("[data-track-status]")!;
  const track = el.querySelector<HTMLElement>("#music-track")!;
  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  let gain: GainNode | undefined;
  let wanted = false,
    attempt = 0,
    timer = 0;
  function state(next: "pending" | "playing" | "paused" | "error") {
    const live = next === "playing" || next === "pending";
    el.dataset.state = next;
    toggle.setAttribute(
      "aria-label",
      (live
        ? toggle.dataset.pause
        : next === "error"
          ? toggle.dataset.error
          : toggle.dataset.play)!,
    );
    status.textContent =
      next === "error"
        ? toggle.dataset.error!
        : next === "pending"
          ? status.dataset.busy!
          : next === "playing"
            ? track.innerText.replace(/\n/g, ", ")
            : "";
    duckAmbience(next === "playing" ? 1 : 0);
  }
  function stop(error = false, immediate = false) {
    ++attempt;
    clearTimeout(timer);
    if (error) wanted = false;
    state(error ? "error" : "paused");
    if (gain) gain.gain.setTargetAtTime(0, gain.context.currentTime, 0.05);
    const pause = () => {
      audio.pause();
      scoreActive(false);
    };
    if (immediate || error || document.hidden) pause();
    else timer = window.setTimeout(pause, 220);
  }
  function sync() {
    if (!wanted || document.hidden) {
      stop();
      return;
    }
    const n = ++attempt;
    clearTimeout(timer);
    try {
      const { context, guard } = outputGraph();
      if (!gain) {
        gain = context.createGain();
        gain.gain.value = 0;
        context.createMediaElementSource(audio).connect(gain).connect(guard);
      }
      if (!audio.src || audio.error) audio.src = el.dataset.src!;
      scoreActive(true);
      state("pending");
      void audio
        .play()
        .then(() => {
          if (n !== attempt) return;
          gain!.gain.setTargetAtTime(0.176, context.currentTime, 0.25);
          state("playing");
        })
        .catch(() => {
          if (n === attempt) stop(true);
        });
    } catch {
      stop(true);
    }
  }
  // Pause the media element itself. The score bypasses the trail ambience
  // gain, and a pending play() must not restart it during the race.
  let resumeTrail = false;
  stopForExit = (immediate) => {
    wanted = resumeTrail = false;
    stop(false, immediate);
  };
  raceMode = (active) => {
    if (active) {
      resumeTrail = wanted;
      wanted = false;
      stop(false, true);
    } else if (resumeTrail) {
      resumeTrail = false;
      wanted = true;
      sync();
    }
  };
  autoStart = () => {
    try {
      if (localStorage.getItem("at:music") === "off" ||
          localStorage.getItem("at:ride-muted") === "true") return;
    } catch { /* Use the default when storage is unavailable. */ }
    wanted = true;
    sync();
  };
  toggle.addEventListener("click", () => {
    resumeTrail = false;
    autoStart = undefined;
    wanted = !wanted;
    try {
      localStorage.setItem("at:music", wanted ? "on" : "off");
      if (wanted) localStorage.removeItem("at:ride-muted");
    } catch { /* The controls work without storage. */ }
    sync();
  });
  addEventListener("score-error", () => stop(true));
  audio.addEventListener("error", () => {
    if (wanted) stop(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (wanted) sync();
  });
  addEventListener("keydown", (e) => {
    if (
      el.hidden ||
      document.documentElement.classList.contains("leaving-ride") ||
      document.querySelector("#race[open]") ||
      el.closest("[inert]") ||
      e.repeat ||
      e.key.toLowerCase() !== "m" ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (
      e.target instanceof Element &&
      e.target.closest("textarea,[contenteditable],input:not([type=radio])")
    )
      return;
    toggle.click();
  });
}
