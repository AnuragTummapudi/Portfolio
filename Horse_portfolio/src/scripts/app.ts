import { initSound, quietTrail, setAltitude, stopAudio } from "./sound";
import { initMusic, leaveRide, startRide } from "./music";
import { initReader } from "./reader";
import { raceEntry } from "./race-entry";
import { watchCheckpoints, trailProgress } from "./checkpoints";
import { initJourney } from "./journey";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { applyQuality, initialQuality, type Quality } from "./quality";
import { initScroll } from "./scroll";

const html = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <T extends HTMLElement>(sel: string) =>
  document.querySelector<T>(sel)!;

initSound($<HTMLButtonElement>("[data-sound]"));
const musicWidget = document.querySelector<HTMLElement>("[data-music]");
if (musicWidget) initMusic(musicWidget);

// Graphics mode
let quality: Quality = initialQuality();
applyQuality(quality, false);
let qualityTimer = 0;
function paintQuality() {
  const current = qualityBtn.querySelector("." + quality)!.textContent!;
  const next = qualityBtn.querySelector(
    quality === "high" ? ".low" : ".high",
  )!.textContent!;
  const action =
    current + ". " + qualityBtn.dataset.change + " " + next.toLowerCase();
  qualityBtn.title = action;
  qualityBtn.setAttribute("aria-label", action);
}
const qualityBtn = $("[data-quality-toggle]");
paintQuality();
qualityBtn.addEventListener("click", () => {
  quality = quality === "high" ? "low" : "high";
  applyQuality(quality, true);
  paintQuality();
  const note = $("[data-detail-note]");
  note.textContent = qualityBtn.querySelector("." + quality)!.textContent;
  clearTimeout(qualityTimer);
  qualityTimer = window.setTimeout(() => (note.textContent = ""), 1600);
  dispatchEvent(new CustomEvent("quality-change"));
});

// A reload mid-story restores the scroll position: resume there instead of replaying the intro over it.
const resumed = scrollY > 0;
watchCheckpoints();
const lenis = initScroll(reducedMotion);
const sheet = initReader();
initJourney();
const skip = $<HTMLButtonElement>("[data-skip]");
const canvas = $<HTMLCanvasElement>("[data-actor]");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
// Only the embedded export has a simple portfolio at the same origin.
const home = $<HTMLAnchorElement>("[data-back-home]");
if (location.pathname === "/ride" || location.pathname.startsWith("/ride/")) {
  home.hidden = false;
  home.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (html.classList.contains("leaving-ride")) return;
    leaveRide(motion.matches);
    quietTrail(true);
    if (motion.matches) {
      location.assign(home.href);
      return;
    }
    html.classList.add("leaving-ride");
    lenis.stop();
    window.setTimeout(() => {
      try { sessionStorage.setItem("from-ride", "yes"); } catch { /* optional */ }
      location.assign(home.href);
    }, 520);
  });
  addEventListener("pageshow", (event) => {
    if (!event.persisted || !html.classList.contains("leaving-ride")) return;
    html.classList.remove("leaving-ride");
    quietTrail(false);
    if (html.dataset.stage === "ready") lenis.start();
  });
}
let skipRequested = resumed || motion.matches;
let progress = 0;
let elapsed = 0;
let failed = false;
const duration = 5.8;

function finish() {
  if (failed || html.dataset.stage === "ready") return;
  const focus = document.activeElement === skip;
  html.dataset.stage = "ready";
  setAltitude(0);
  startRide();
  lenis.start();
  ScrollTrigger.refresh();
  if (focus) $("h1").focus({ preventScroll: true });
}
function bypass() {
  skipRequested = true;
  if (html.dataset.stage === "intro") finish();
}
skip.addEventListener("click", bypass);
motion.addEventListener("change", () => {
  if (motion.matches) bypass();
});
addEventListener(
  "wheel",
  (e) => {
    if (e.deltaY && !sheet.matches(":popover-open")) bypass();
  },
  { passive: true },
);
function fallback(error: unknown) {
  if (failed) return;
  failed = true;
  console.warn("World unavailable", error);
  html.dataset.stage = "fallback";
  // The text-only reader has no audio controls.
  stopAudio();
  lenis.start();
  if (!sheet.matches(":popover-open")) sheet.showPopover();
}
canvas.addEventListener("webglcontextlost", fallback);
const timeout = setTimeout(() => fallback("Loading timed out"), 12000);
async function boot() {
  const { createActor } = await import("./actor");
  const actor = await createActor(canvas, () => quality);
  const { render } = actor;
  const race = raceEntry(actor, lenis, sheet);
  if (failed) return;
  clearTimeout(timeout);
  const print = document.querySelector<HTMLImageElement>(
    "[data-selvedge-print]",
  );
  if (canvas.dataset.rider === "selvedge" && print?.dataset.selvedgePrint) {
    print.src = print.dataset.selvedgePrint;
  }
  ScrollTrigger.create({
    trigger: '[data-scene="ride"]',
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => {
      progress = self.progress;
    },
    onRefresh: (self) => {
      progress = self.progress;
    },
  });
  // Prepare the shaders under the loading surface. Keep restored positions
  // intact even if the browser restores scroll during the dynamic import.
  if (race.preview) {
    lenis.scrollTo(document.documentElement.scrollHeight, {
      immediate: true,
      force: true,
    });
    progress = 1;
  }
  const seek = skipRequested || scrollY > 0 || progress > 0;
  render(0, 0, seek ? 0 : 1, progress);
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
  if (failed) return;
  let first = true;
  function frame(time: number, ms: number) {
    if (document.hidden) return;
    try {
      if (scrollY > 0 || progress > 0) skipRequested = true;
      if (!first) elapsed += Math.min(ms, 100) / 1000;
      const t = skipRequested ? 1 : Math.min(1, elapsed / duration);
      const altitude = (1 + Math.cos(Math.PI * t)) * 0.5;
      if (!race.tick(ms)) {
        const position = race.beyond ? progress : trailProgress(progress);
        render(time, ms, altitude, position, race.beyond);
      }
      if (first) {
        if (t < 1) html.dataset.stage = "intro";
        first = false;
      }
      if (t === 1) finish();
      else setAltitude(altitude);
      html.classList.toggle("has-scrolled", progress > 0.002);
    } catch (error) {
      gsap.ticker.remove(frame);
      fallback(error);
    }
  }
  gsap.ticker.add(frame);
  canvas.addEventListener("webglcontextlost", () => gsap.ticker.remove(frame));
}
boot().catch(fallback);
