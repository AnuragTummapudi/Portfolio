export type Quality = 'high' | 'low';
const KEY = 'at:quality';

/** Low graphics reduces vegetation density, cloud resolution, shadows and pixel ratio. */
export function initialQuality(): Quality {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'high' || saved === 'low') return saved;
  } catch {}
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return weak ? 'low' : 'high';
}

export function applyQuality(q: Quality, save: boolean) {
  document.documentElement.dataset.quality = q;
  if (save) try { localStorage.setItem(KEY, q); } catch {}
}
