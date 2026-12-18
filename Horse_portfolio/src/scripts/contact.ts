import { thud } from './sound';

export function initContact(copy: HTMLButtonElement) {
  const status = copy.parentElement!.querySelector<HTMLElement>('[data-copy-status]')!;
  let timer: number;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(copy.dataset.copyEmail!);
      status.textContent = status.dataset.copied!;
      thud(.34);
    } catch {
      // Leave the address selectable when clipboard permission is unavailable.
      status.textContent = status.dataset.failed!;
    }
    timer = window.setTimeout(() => { status.textContent = ''; }, 2800);
  });
}
