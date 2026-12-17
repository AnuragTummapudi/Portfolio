import { scratch } from "./sound";

// The Skills sheet's pencil. Point at a ticked skill (or tap it) and it gets underlined, with the scratch of graphite,
// while the line at the foot of the sheet says where it shipped. Lines already drawn stay, fainter,
// so the sheet slowly fills with the marks of what the visitor read.
export function initPencil(list: HTMLElement) {
  const card = list.closest<HTMLElement>("[data-station]")!;
  const line = card.querySelector<HTMLElement>("[data-proof-line]")!;
  const key =
    (matchMedia("(hover: none)").matches
      ? line.dataset.touch
      : line.dataset.point) ?? line.dataset.key!;
  const paged = matchMedia("(max-width:62rem),(max-height:46rem)");
  const leaves = [...list.querySelectorAll<HTMLElement>("[data-leaf]")];
  const pages = Math.ceil(leaves.length / 2);
  const page = card.querySelector<HTMLButtonElement>("[data-page]")!;
  const pageLabel = page.getAttribute("aria-label");
  let leaf = 0;
  function show(n: number) {
    leaf = n % pages;
    leaves.forEach(
      (s) => (s.hidden = paged.matches && Number(s.dataset.leaf) !== leaf),
    );
    const number = `${leaf + 1} / ${pages}`;
    page.querySelector("[data-page-number]")!.textContent = number;
    page.setAttribute("aria-label", `${pageLabel} ${number}`);
  }
  show(0);
  page.addEventListener("click", () => {
    release();
    say(key);
    show(leaf + 1);
  });
  paged.addEventListener("change", () => {
    release();
    show(0);
  });
  const items = [...list.querySelectorAll<HTMLElement>(".is-proven")];
  let active: HTMLElement | null = null,
    revert = 0,
    swap = 0,
    rest = 0;
  line.textContent = key;

  function say(text: string) {
    clearTimeout(swap);
    if (
      line.textContent === text ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      line.textContent = text;
      line.classList.remove("is-swapping");
      return;
    }
    line.classList.add("is-swapping");
    swap = window.setTimeout(() => {
      line.textContent = text;
      line.classList.remove("is-swapping");
    }, 150);
  }

  function mark(item: HTMLElement) {
    clearTimeout(revert);
    if (paged.matches)
      show(Number(item.closest<HTMLElement>("[data-leaf]")!.dataset.leaf));
    if (item === active) return;
    if (active) {
      active.classList.remove("is-marking");
      active.classList.add("is-marked");
    }
    item.classList.remove("is-marked", "is-marking");
    void item.offsetWidth; // restart the stroke, so a second look draws it again
    item.classList.add("is-marking");
    active = item;
    const word = item.querySelector(".sk-word")?.textContent ?? "";
    scratch(0.16 + Math.min(word.length, 16) * 0.012, 0.8);
    say(item.dataset.proof ?? key);
  }

  function release() {
    if (!active) return;
    active.classList.remove("is-marking");
    active.classList.add("is-marked");
    active = null;
    revert = window.setTimeout(() => say(key), 900);
  }

  const proven = (e: Event) =>
    (e.target as Element).closest<HTMLElement>(".is-proven");
  // only a pointer that rests on a skill marks it: sweeping across the sheet leaves it clean
  list.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const item = proven(e);
    clearTimeout(rest);
    if (item) rest = window.setTimeout(() => mark(item), 110);
  });
  list.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const to = (e.relatedTarget as Element | null)?.closest?.(".is-proven");
    if (to === proven(e)) return;
    clearTimeout(rest);
    if (active && !list.matches(":focus-visible")) release();
  });
  // keyboard: the list is one tab stop; arrow keys walk the ticked skills
  list.addEventListener("focus", () => {
    if (list.matches(":focus-visible"))
      mark(active ?? items.find((i) => !i.closest("[hidden]")) ?? items[0]);
  }); // not when a click focused it
  list.addEventListener("blur", release);
  list.addEventListener("keydown", (e) => {
    const step = (
      { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<
        string,
        number
      >
    )[e.key];
    const at = active ? items.indexOf(active) : -1;
    const next = step
      ? items[(at + step + items.length) % items.length]
      : e.key === "Home"
        ? items[0]
        : e.key === "End"
          ? items.at(-1)
          : undefined;
    if (!next) return;
    e.preventDefault();
    mark(next);
  });
  // a tap marks it and keeps the note up until the next tap
  list.addEventListener("click", (e) => {
    const item = proven(e);
    if (item) mark(item);
    else release();
  });
}
