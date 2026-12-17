import type { createActor } from "./actor";
import type Lenis from "lenis";
import type { Portfolio } from "../content/schema";
import type { Game } from "../game/game";
import { selectStop, waitingForGesture } from "./checkpoints";
import { setRaceMode } from "./music";
import { STATIONS } from "./stations";
import { quietTrail } from "./sound";

export type Stage = Awaited<ReturnType<typeof createActor>>;
export function raceEntry(actor: Stage, lenis: Lenis, reader: HTMLElement) {
  const dialog = document.querySelector<HTMLDialogElement>("#race")!;
  const contact = document.querySelector<HTMLElement>(
    '[data-station="contact"]',
  )!;
  const trigger = document.querySelector<HTMLButtonElement>("[data-ride-on]")!;
  const stop = document.querySelector<HTMLButtonElement>(
    '[data-visit="contact"]',
  )!;
  const route = document.querySelector<HTMLButtonElement>(
    "[data-route-toggle]",
  )!;
  const ticket = dialog.querySelector<HTMLElement>("[data-ticket]")!;
  const arena = dialog.querySelector<HTMLElement>("[data-arena]")!;
  const enter = dialog.querySelector<HTMLButtonElement>("[data-enter]")!;
  const cancel = dialog.querySelector<HTMLButtonElement>("[data-cancel]")!;
  const progress = dialog.querySelector<HTMLElement>("[data-progress]")!;
  const toggle = dialog.querySelector<HTMLButtonElement>(
    '[data-option="sound"]',
  )!;
  const copy: Portfolio["race"] = JSON.parse(dialog.dataset.copy!);
  if (actor.renderer.domElement.dataset.rider === "legacy") {
    const size = dialog.querySelector<HTMLElement>("[data-size]")!;
    size.textContent = size.dataset.legacy!;
  }
  const preview = new URLSearchParams(location.search).has("race");
  const html = document.documentElement;
  const active = () =>
    contact.classList.contains("is-open") &&
    !reader.matches(":popover-open") &&
    !dialog.open &&
    html.dataset.stage === "ready";
  let game: Game | undefined,
    pending: AbortController | undefined,
    sound = false,
    auto = preview;
  let swipe = 0,
    wheel = 0,
    lastWheel = 0;
  const refresh = () => {
    trigger.hidden = !active();
    if (trigger.hidden) wheel = swipe = 0;
  };
  new MutationObserver(refresh).observe(contact, {
    attributes: true,
    attributeFilter: ["class"],
  });
  new MutationObserver(refresh).observe(html, {
    attributeFilter: ["data-stage"],
  });
  reader.addEventListener("toggle", refresh);
  const reflect = () => {
    toggle.setAttribute("aria-pressed", String(sound));
    toggle.querySelector("b")!.textContent = sound ? copy.on : copy.off;
  };
  toggle.onclick = () => {
    sound = !sound;
    reflect();
  };
  function invite() {
    if (!active()) return;
    sound =
      document.querySelector("[data-sound]")?.getAttribute("aria-pressed") ===
      "true";
    reflect();
    if (!window.AudioContext) toggle.hidden = true;
    progress.hidden = true;
    cancel.textContent = copy.decline;
    enter.hidden = false;
    enter.textContent = copy.enter;
    wheel = 0;
    lenis.stop();
    dialog.showModal();
    setRaceMode(true);
    enter.focus({ preventScroll: true });
  }
  const available = (target: EventTarget | null) => {
    if (trigger.hidden || !active()) return false;
    const wrap = contact.parentElement!;
    // Only short screens have a scrollable paper window. The swinging
    // tear-off tabs can extend past the paper even when it fits in full.
    return !(
      target instanceof Node &&
      wrap.contains(target) &&
      wrap.hasAttribute("data-lenis-prevent") &&
      wrap.clientHeight + wrap.scrollTop + 2 < wrap.scrollHeight
    );
  };
  trigger.onclick = invite;
  addEventListener(
    "wheel",
    (e) => {
      if (
        e.ctrlKey ||
        e.defaultPrevented ||
        waitingForGesture() ||
        e.deltaY <= 0 ||
        e.deltaY < Math.abs(e.deltaX) ||
        !available(e.target)
      ) {
        wheel = 0;
        return;
      }
      // Keep this gesture out of Lenis while the ticket takes over.
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 150) wheel = 0;
      wheel += e.deltaY * (e.deltaMode ? 18 : 1);
      lastWheel = now;
      if (wheel >= 16) invite();
    },
    // Read after the checkpoint guard and before Lenis consumes smooth wheels.
    { capture: true, passive: false },
  );
  addEventListener(
    "touchstart",
    (e) => {
      swipe =
        e.touches.length === 1 && available(e.target) ? e.touches[0].clientY : 0;
    },
    { passive: true },
  );
  addEventListener(
    "touchend",
    (e) => {
      if (
        swipe &&
        swipe - e.changedTouches[0].clientY > 36 &&
        available(e.target)
      )
        invite();
      swipe = 0;
    },
    { passive: true },
  );
  addEventListener("keydown", (e) => {
    if (
      !e.repeat &&
      !e.defaultPrevented &&
      ["PageDown", "ArrowDown", "End"].includes(e.key) &&
      available(e.target)
    ) {
      e.preventDefault();
      invite();
    }
  });
  function release() {
    pending?.abort();
    pending = undefined;
    game?.dispose();
    game = undefined;
    quietTrail(false);
    arena.hidden = true;
    ticket.hidden = false;
    actor.layout();
  }
  function leave() {
    if (!dialog.open) return;
    release();
    dialog.close();
    setRaceMode(false);
    lenis.start();
    // Rotation can clamp the stopped page's scroll position to an earlier post.
    // Restore Contact using the new trail height once the modal lock is gone.
    lenis.resize();
    selectStop(STATIONS.length - 1);
    refresh();
    const target = !trigger.hidden ? trigger : route.offsetWidth ? route : stop;
    target.focus({ preventScroll: true });
  }
  function fail(e: unknown) {
    console.warn("Race unavailable", e);
    release();
    progress.hidden = false;
    progress.textContent = copy.problem;
    enter.hidden = false;
    enter.textContent = copy.retry;
    cancel.textContent = copy.decline;
    enter.focus();
  }
  cancel.onclick = leave;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (!game) leave();
    else game.escape();
  });
  actor.renderer.domElement.addEventListener("webglcontextlost", leave);
  enter.onclick = async () => {
    if (pending || game) return;
    const request = (pending = new AbortController());
    const signal = request.signal;
    progress.hidden = false;
    progress.textContent = copy.loading;
    enter.hidden = true;
    cancel.textContent = copy.cancel;
    cancel.focus({ preventScroll: true });
    let context: AudioContext | undefined;
    try {
      if (window.AudioContext) context = new AudioContext();
    } catch {}
    signal.addEventListener(
      "abort",
      () => {
        if (context && context.state !== "closed")
          void context.close().catch(() => {});
      },
      { once: true },
    );
    const timeout = setTimeout(() => {
      if (!signal.aborted) fail("timeout");
    }, 45000);
    try {
      const mod = await import("../game/game");
      if (signal.aborted) return;
      quietTrail(true);
      progress.textContent = copy.bringing;
      const result = await mod.prepare(
        actor,
        dialog,
        copy,
        signal,
        sound,
        context,
        leave,
        (bytes) => {
          if (!signal.aborted)
            progress.textContent =
              bytes === undefined
                ? copy.warming
                : copy.loading +
                  " " +
                  (bytes / 1e6).toFixed(2) +
                  " " +
                  copy.unit;
        },
      );
      if (signal.aborted) return;
      context = undefined;
      pending = undefined;
      game = result;
      ticket.hidden = true;
      arena.hidden = false;
      dialog.scrollTop = 0;
      game.start();
    } catch (e) {
      if (!signal.aborted) fail(e);
    } finally {
      clearTimeout(timeout);
    }
  };
  return {
    preview,
    get beyond() {
      return dialog.open;
    },
    tick(ms: number) {
      if (auto && active()) {
        auto = false;
        invite();
      }
      if (!game) return false;
      try {
        game.tick(ms);
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
  };
}
