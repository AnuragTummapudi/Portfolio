// Ride checkpoints. The scroll maps to metres along the path with a dwell at each station, so the horse
// rides up, brakes to a stop beside the post while its card is open, then carries on. Deterministic: scrolling back reverses it.

// sheet: the paper's size on the board in metres (the card's own proportions); pin: its pushpin colour, brass or plastic
export const STATIONS = [
  { id: 'about', x: 16, sheet: [0.34, 0.46], paper: 0xe9dfca, pin: 0xb9a06a, brass: true },
  { id: 'skills', x: 36, sheet: [0.3, 0.46], paper: 0xe3e8d6, pin: 0xc23b2c, brass: false },
  { id: 'projects', x: 56, sheet: [0.36, 0.22], paper: 0xf4f2ea, pin: 0xc4c9ce, brass: true }, // index cards; the 'pin' is the steel ring
  { id: 'experience', x: 76, sheet: [0.3, 0.44], paper: 0xebdfc1, pin: 0x55514b, brass: true }, // a time card on an iron nail
  { id: 'contact', x: 96, sheet: [0.32, 0.46], paper: 0xf2e288, pin: 0xe6dcc2, brass: false }, // a photocopied flyer; the 'pin' is masking tape
] as const;
export const STOP_BEFORE = 2.6; // the horse halts this far short of the post, so it stands in front of him
const END = STATIONS.at(-1)!.x - STOP_BEFORE; // the ride ends at the last post, with its card open
export const dwell = 0.1; // share of the ride's scroll spent standing at each station

/** u: 0–1 through the ride's scroll → metres along the path. */
export function pathAt(u: number) {
  const moving = 1 - STATIONS.length * dwell;
  let rest = Math.min(Math.max(u, 0), 1), from = 0;
  for (const station of STATIONS) {
    const stop = station.x - STOP_BEFORE;
    const leg = ((stop - from) / END) * moving;
    if (rest <= leg) return from + (rest / leg) * (stop - from);
    rest -= leg;
    if (rest <= dwell) return stop;
    rest -= dwell;
    from = stop;
  }
  return END;
}

// self-check: monotonic, starts at 0, ends at the last stop, and holds still through the dwell
if (import.meta.env.DEV) {
  let last = -1;
  for (let i = 0; i <= 200; i++) { const x = pathAt(i / 200); console.assert(x >= last - 1e-9, 'pathAt must not go backwards'); last = x; }
  console.assert(pathAt(0) === 0 && Math.abs(pathAt(1) - END) < 1e-6, 'pathAt must span the ride');
}

/** Inverse of pathAt at the centre of a stop's dwell, stable across resize. */
export function stationProgress(i: number) {
  const distance = STATIONS[i].x - STOP_BEFORE;
  return distance / END * (1 - STATIONS.length * dwell) + (i + .5) * dwell;
}
