// Only the text fallback needs section navigation.
export function initReader() {
  const sheet = document.querySelector<HTMLElement>("#portfolio")!;

  function jump(id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  }
  const menu = sheet.querySelector<HTMLSelectElement>("[data-section]")!;
  menu.addEventListener("change", () => {
    jump(menu.value);
    menu.selectedIndex = 0;
  });
  sheet
    .querySelectorAll<HTMLButtonElement>("[data-jump]")
    .forEach((b) => b.addEventListener("click", () => jump(b.dataset.jump!)));
  sheet.querySelector<HTMLElement>("#h-intro")!.focus({ preventScroll: true });
}
