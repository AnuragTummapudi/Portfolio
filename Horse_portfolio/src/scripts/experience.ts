import { flick } from './sound';

export function initExperience(rows: HTMLElement) {
  const panels = rows.closest('[data-station]')!.querySelectorAll<HTMLElement>('section');
  rows.addEventListener('change', (event) => {
    const selected = Number((event.target as HTMLInputElement).value);
    panels.forEach((panel, index) => { panel.hidden = index !== selected; });
    flick(.35);
  });
}
