import { STATIONS, stationProgress, dwell } from "./stations";
import { getLenis } from "./scroll";

const stops = STATIONS.map((_, i) => stationProgress(i));
let previous = NaN;
let waiting = -1;
let opened = -1;
let lastWheel = -Infinity;

// An intentional route selection, restored Contact, or direct race preview
// can pick a destination. Normal scrolling must pass through each notice.
export function selectStop(index: number) {
  waiting = index;
  previous = stops[index];
  const scroller = getLenis();
  if (!scroller) return;
  scroller.scrollTo(previous * scroller.limit, {
    immediate: true,
    force: true,
  });
}

export function noticeOpened(index: number) {
  opened = index;
}

export function waitingForGesture() {
  return waiting >= 0;
}

export function trailProgress(request: number) {
  if (!Number.isFinite(previous)) previous = request;
  if (waiting === -1) {
    // Catch the entrance to the dwell even if one frame crosses multiple stops.
    const forward = request > previous;
    for (let n = 0; n < stops.length; n++) {
      const i = forward ? n : stops.length - 1 - n;
      const edge = stops[i] + (forward ? -1 : 1) * dwell * 0.5;
      if (
        forward
          ? previous < edge && request >= edge
          : previous > edge && request <= edge
      ) {
        selectStop(i);
        return previous;
      }
    }
    previous = request;
  } else if (Math.abs(request - previous) > 0.001) {
    // Kill native inertia as well as Lenis' target. Never queue the excess.
    selectStop(waiting);
  }
  return previous;
}

export function watchCheckpoints() {
  const fresh = (event: Event) => {
    if (waiting < 0 || opened !== waiting || event.defaultPrevented) return;
    if (
      document.documentElement.dataset.stage !== "ready" ||
      document.querySelector("#race[open], #portfolio:popover-open")
    )
      return;
    waiting = -1;
  };
  // Wheel momentum can last long after the notice becomes interactive.
  // Only the first tick of a fresh gesture releases the stop.
  addEventListener(
    "wheel",
    (event) => {
      if (!event.deltaY || event.ctrlKey) return;
      const now = performance.now();
      if (now - lastWheel > 150) fresh(event);
      lastWheel = now;
      if (
        waiting >= 0 &&
        !(
          event.target instanceof Element &&
          event.target.closest("[data-lenis-prevent]")
        )
      )
        event.preventDefault();
    },
    { capture: true, passive: false },
  );
  addEventListener("touchstart", fresh, { passive: true });
  addEventListener("pointerdown", (event) => {
    if (event.clientX >= document.documentElement.clientWidth - 2) fresh(event);
  });
  addEventListener("keydown", (event) => {
    if (
      ![
        "PageDown",
        "PageUp",
        "ArrowDown",
        "ArrowUp",
        "Home",
        "End",
        " ",
      ].includes(event.key)
    )
      return;
    if (!event.repeat) fresh(event);
  });
}
