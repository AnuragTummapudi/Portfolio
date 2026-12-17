// Keep native popover light dismissal and Escape. A full-width sheet also
// needs modal focus containment, especially on narrow screens.
export function initReader() {
  const sheet = document.querySelector<HTMLElement>("#portfolio")!;
  const film = document.querySelector<HTMLElement>("#film")!;
  const opener = film.querySelector<HTMLButtonElement>(".read-work")!;
  const close = sheet.querySelector<HTMLButtonElement>(
    '[popovertargetaction="hide"]',
  )!;
  let from: HTMLElement = opener;
  let job: string | undefined;

  function jump(id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    section.focus({ preventScroll: true });
    sheet.scrollTo({
      top:
        id === "h-intro"
          ? 0
          : section.getBoundingClientRect().top +
            sheet.scrollTop -
            sheet.querySelector(".sheet-head")!.getBoundingClientRect().height -
            16,
      behavior: "instant",
    });
  }
  film.querySelector("[data-full-job]")?.addEventListener("click", (e) => {
    from = e.currentTarget as HTMLElement;
    job =
      "role-" +
      film.querySelector<HTMLInputElement>("[data-timecard] :checked")?.value;
    sheet.showPopover();
  });
  opener.addEventListener("click", () => {
    from = opener;
    job = undefined;
  });
  const menu = sheet.querySelector<HTMLSelectElement>("[data-section]")!;
  menu.addEventListener("change", () => {
    jump(menu.value);
    menu.selectedIndex = 0;
  });
  sheet.addEventListener("beforetoggle", (e) => {
    const open = (e as ToggleEvent).newState === "open";
    if (open && film.contains(document.activeElement))
      (document.activeElement as HTMLElement).blur();
    film.inert = open;
    if (open) film.setAttribute("aria-hidden", "true");
    else film.removeAttribute("aria-hidden");
  });
  sheet.addEventListener("toggle", (e) => {
    const open = (e as ToggleEvent).newState === "open";
    if (open) {
      sheet.querySelector("nav")!.scrollLeft = 0;
      if (job) jump(job);
      else {
        sheet.scrollTop = 0;
        close.focus({ preventScroll: true });
      }
    } else {
      (from.closest("[inert]") ? opener : from).focus({ preventScroll: true });
      from = opener;
      job = undefined;
    }
  });
  sheet
    .querySelectorAll<HTMLButtonElement>("[data-jump]")
    .forEach((b) => b.addEventListener("click", () => jump(b.dataset.jump!)));
  sheet.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const list = [
      ...sheet.querySelectorAll<HTMLElement>("button,select,a[href]"),
    ].filter((n) => n.offsetHeight);
    const first = list[0],
      last = list[list.length - 1];
    if (
      (e.shiftKey && document.activeElement === first) ||
      (!e.shiftKey && document.activeElement === last)
    ) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  return sheet;
}
