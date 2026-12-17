// Log-spaced samples. Preserve a higher angular density across the camera arc.
// The four angular breakpoints also map to the exact meadow corners.
export const sectors = 2048,
  rings = 192,
  inner = 120,
  outer = 8500;
export const centre = 55;
export const radiusAt = (v: number) => inner * (outer / inner) ** v;
const a = Math.atan2(95, 32),
  b = Math.atan2(95, -16);
export function bearing(i: number) {
  if (i <= 1216) return -a + (2 * a * i) / 1216;
  if (i <= 1536) return a + ((b - a) * (i - 1216)) / 320;
  if (i <= 1792) return b + (2 * (Math.PI - b) * (i - 1536)) / 256;
  return 2 * Math.PI - b + ((b - a) * (i - 1792)) / 256;
}
