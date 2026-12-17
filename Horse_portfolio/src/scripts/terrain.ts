// All GPU geometry (including blade roots) gets its height from this sampler
// at construction. No second height function to maintain in shader strings.
export const RIDE_LENGTH = 110;
const {sin, exp, max} = Math;
export const trailCenter = (x:number) => .26*sin(.15*x)+.12*sin(.42*x);
export function terrainHeight(x:number,z:number){
  const trail = z-trailCenter(x);
  const slope = 1-exp(-z*z*.034);
  const ridge = 1.14*sin(.065*x+.4)+.52*sin(.141*x+1.7)+.2*sin(.34*x+.5);
  const folds = .72*sin(x*.17+z*.29)+.36*sin(x*.37-z*.19)
    +.17*sin(.72*x+.41*z)*sin(.31*x-.83*z)+.065*sin(x*1.45+z*.57);
  const shoulder = exp(-((z+11)**2)*.013);
  return ridge + slope*folds + shoulder*(1.02*sin(.108*x-1.3)+.44)
    - .065*exp(-trail*trail*1.8) - .038*max(0,z-5)**2 - .026*max(0,-z-12)**2;
}

export function seeded(seed:number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
