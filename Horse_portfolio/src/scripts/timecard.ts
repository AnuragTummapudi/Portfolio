import { punch } from './sound';

// The Experience time card. Picking a job's row puts the card in the clock: the remarks for that job show,
// the clock punches (the card jolts on its nail), and the first time a row is read the clock prints the
// reader's own time in its READ column. The card slowly fills with the times you read it.
const rand = (n: number) => ((Math.sin(n * 91.7) * 43758.5453) % 1 + 1) % 1;
const time = () => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date());

export function initTimecard(rows: HTMLElement) {
  const station = rows.closest<HTMLElement>('[data-station]')!;
  const radios = [...rows.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const panels = [...station.querySelectorAll<HTMLElement>('[data-job]')];
  let prints = 0;

  function print(radio: HTMLInputElement) {
    const slot = radio.closest('label')!.querySelector<HTMLElement>('[data-read]')!;
    if (slot.textContent) return false;
    // a clock never prints quite in the same place twice
    const n = prints++;
    slot.style.setProperty('--dx', `${((rand(n) - 0.5) * 0.3).toFixed(2)}rem`);
    slot.style.setProperty('--dy', `${((rand(n + 7) - 0.5) * 0.2).toFixed(2)}rem`);
    slot.style.setProperty('--rot', `${((rand(n + 3) - 0.5) * 3).toFixed(1)}deg`);
    slot.textContent = time();
    slot.classList.add('is-printed');
    return true;
  }

  function clock(radio: HTMLInputElement, level: number) {
    station.dispatchEvent(new CustomEvent('station:nudge', { detail: 0.1 * level })); // the jolt of the clock
    punch(level);
    setTimeout(() => print(radio), 75); // the print head strikes on the second clack
  }

  const owner = station.querySelector<HTMLElement>('[data-remarks-for]')!;
  const hint = station.querySelector<HTMLElement>('[data-hint]');
  rows.addEventListener('change', (e) => {
    const radio = e.target as HTMLInputElement;
    panels.forEach((panel) => (panel.hidden = panel.dataset.job !== radio.value));
    owner.textContent = radio.dataset.company ?? '';
    hint?.classList.add('is-done'); // they have found out how it works
    clock(radio, 1);
  });

  // when the card is first in reach, the clock prints the row it opened on
  new MutationObserver(() => {
    const radio = radios.find((r) => r.checked);
    if (!station.classList.contains('is-open') || !radio || radio.closest('label')!.querySelector('[data-read]')!.textContent) return;
    if (station.dataset.printing) return;
    station.dataset.printing = '1';
    setTimeout(() => {
      if(station.classList.contains('is-open') && radio.checked)clock(radio,.6);
      delete station.dataset.printing;
    },260);
  }).observe(station, { attributes: true, attributeFilter: ['class'] });
}
