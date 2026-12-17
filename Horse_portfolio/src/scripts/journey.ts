import { STATIONS, STOP_BEFORE } from "./stations";
import { terrainHeight } from "./terrain";
import { noticeOpened, selectStop } from "./checkpoints";

const nav = document.querySelector<HTMLElement>("[data-journey]")!;
const toggle = nav.querySelector<HTMLButtonElement>("[data-route-toggle]")!;
const label = nav.querySelector<HTMLElement>("[data-place]")!;
const live = nav.querySelector<HTMLElement>("[data-arrival]")!;
const cursor = nav.querySelector<SVGPathElement>("[data-position]")!;
const buttons = [...nav.querySelectorAll<HTMLButtonElement>("[data-visit]")];
const compact = matchMedia("(max-width: 62rem)");
let lastX = -1,
  destination = -2,
  current = -2;
let focusOnArrival: HTMLElement | undefined;

function menu(open: boolean, restore = false) {
  nav.classList.toggle("expanded", open);
  toggle.setAttribute("aria-expanded", String(open));
  if (open)
    buttons[Math.max(0, current, destination)]?.focus({ preventScroll: true });
  else if (restore) toggle.focus({ preventScroll: true });
}

export function initJourney() {
  toggle.addEventListener("click", () =>
    menu(!nav.classList.contains("expanded")),
  );
  nav
    .querySelector("[data-route-close]")!
    .addEventListener("click", () => menu(false, true));
  nav.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("expanded")) {
      e.preventDefault();
      menu(false, true);
    }
  });
  nav.addEventListener("focusout", (e) => {
    if (!nav.contains(e.relatedTarget as Node)) menu(false);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!nav.contains(e.target as Node)) menu(false);
  });
  compact.addEventListener("change", () => menu(false));
  const visit = (button: HTMLButtonElement, keyboard: boolean) => {
    if (compact.matches) menu(false, true);
    focusOnArrival = keyboard
      ? compact.matches
        ? toggle
        : (document.activeElement as HTMLElement)
      : undefined;
    // The destination may jump. The carrier still brakes, turns and rides there.
    selectStop(buttons.indexOf(button));
    if (current === buttons.indexOf(button)) focusStation(current);
  };
  buttons.forEach((button) =>
    button.addEventListener("click", (e) => visit(button, e.detail === 0)),
  );
  document
    .querySelector<HTMLButtonElement>("[data-first]")!
    .addEventListener("click", (e) => {
      if (compact.matches) toggle.focus({ preventScroll: true });
      else buttons[0].focus({ preventScroll: true });
      visit(buttons[0], e.detail === 0);
    });
}

function focusStation(i: number) {
  if (
    focusOnArrival &&
    document.activeElement === focusOnArrival &&
    !document.hidden
  ) {
    document
      .querySelector<HTMLElement>(`[data-station="${STATIONS[i].id}"].is-open`)
      ?.focus({ preventScroll: true });
  }
  focusOnArrival = undefined;
}

// Only change the DOM on an actual change of position, intent or arrival.
export function routeFrame(x: number, goal: number, arrived: number) {
  noticeOpened(arrived);
  if (Math.abs(x - lastX) > 0.015) {
    cursor.setAttribute(
      "transform",
      `translate(${x.toFixed(2)} ${(12 - terrainHeight(x, 0) * 6).toFixed(2)})`,
    );
    lastX = x;
  }
  const to = STATIONS.findIndex(
    (s) => Math.abs(goal - (s.x - STOP_BEFORE)) < 0.46,
  );
  if (to === destination && current === arrived) return;
  if (destination !== to && to < 0) focusOnArrival = undefined;
  destination = to;
  current = arrived;
  const index = current >= 0 ? current : to;
  const name =
    index >= 0
      ? buttons[index].lastElementChild!.textContent!
      : label.dataset.default!;
  label.textContent = name;
  label.parentElement!.setAttribute(
    "aria-label",
    index >= 0 ? `${label.dataset.default}, ${name}` : name,
  );
  buttons.forEach((b, i) => {
    b.classList.toggle("approach", to === i && current !== i);
    if (current === i) b.setAttribute("aria-current", "location");
    else b.removeAttribute("aria-current");
  });
  live.textContent =
    index < 0
      ? ""
      : `${current >= 0 ? live.dataset.at : live.dataset.to} ${name}`;
  if (current >= 0) focusStation(current);
}
