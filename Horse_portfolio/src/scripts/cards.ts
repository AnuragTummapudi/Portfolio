import { flick } from './sound';

export function initCards(stack: HTMLElement) {
  const pages = [...stack.querySelectorAll<HTMLElement>('[data-card]')];
  if (pages.length < 2) return;
  const number = stack.querySelector<HTMLElement>('[data-page-number]')!;
  const next = stack.querySelector<HTMLButtonElement>('[data-step="1"]')!;
  let current = 0;

  function turn(step: number) {
    // Never leave focus in a hidden page when the visitor uses an arrow key.
    if (pages[current].contains(document.activeElement)) next.focus({ preventScroll: true });
    pages[current].hidden = true;
    current = (current + step + pages.length) % pages.length;
    stack.style.setProperty('--turn', step * 10 + 'px');
    pages[current].hidden = false;
    number.textContent = String(current + 1);
    flick(.55);
  }

  for (const button of stack.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.addEventListener('click', () => turn(Number(button.dataset.step)));
  }
  stack.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turn(event.key === 'ArrowLeft' ? -1 : 1);
  });

  const leaves = stack.querySelector<HTMLElement>('.leaves')!;
  let start: Touch | undefined;
  leaves.addEventListener('touchstart', (event) => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { passive: true });
  leaves.addEventListener('touchend', (event) => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = undefined;
    if (Math.abs(dx) > 44 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
  }, { passive: true });
}
