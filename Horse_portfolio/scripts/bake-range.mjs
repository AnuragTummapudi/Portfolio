// Offline relief and terrain surface atlas. Node 24, existing sharp dependency.
// All elevations, materials and illumination originate here. No imagery inputs.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import {
  sectors,
  rings,
  bearing,
  radiusAt,
} from "../src/scripts/range-grid.ts";
const { abs, min, max, sin, cos, sqrt, exp, floor } = Math;
const W = sectors * 2,
  H = rings * 6 + 1,
  N = W * H;
const heights = new Float32Array(N),
  drainage = new Float32Array(N);
const sat = (x) => max(0, min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
function smooth(t) {
  t = sat(t);
  return t * t * (3 - 2 * t);
}
function hash(x, z) {
  let v = Math.imul(x, 174313499) + Math.imul(z, 41902981);
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
  return ((v ^ (v >>> 16)) >>> 0) / 2147483648 - 1;
}
function n(x, z) {
  const a = floor(x),
    b = floor(z),
    u = smooth(x - a),
    v = smooth(z - b);
  return mix(
    mix(hash(a, b), hash(a + 1, b), u),
    mix(hash(a, b + 1), hash(a + 1, b + 1), u),
    v,
  );
}
function fold(x, z, l) {
  let f = 0,
    w = 1,
    weight = 1;
  for (let i = 0; i < l; i++) {
    const ridge = 1 - abs(n(x, z));
    f += w * weight * (ridge * ridge - 0.42);
    weight = 0.38 + 0.62 * sat(ridge * 1.35);
    const a = 1.67 * x + 1.26 * z;
    z = -1.26 * x + 1.67 * z;
    x = a;
    w *= 0.51;
  }
  return f;
}
const hump = (t) => exp(-t * t);
function relief(x, z, r, a) {
  // The hanging valley opens on the diagonal. Side spurs at different
  // distances frame the pass, with crags on the opposite side of the basin.
  const meadow =
    -17 -
    0.073 * (r - 120) +
    7 * n(x / 99, z / 82) +
    2.3 * n(x / 32, z / 37) +
    0.75 * n(x / 11, z / 13) +
    0.23 * n(x / 5, z / 5);
  const wx = x + 56 * n(x / 195, z / 215) + 15 * n(x / 56, z / 79);
  const wz = z + 60 * n(x / 291 + 22, z / 280) + 18 * n(x / 80, z / 58);
  const spur =
    26 *
      hump((r - 390 - 54 * sin(a * 4)) / 123) *
      (0.64 + 0.39 * sin(a * 7 + 0.8)) +
    68 *
      hump((r - 765 + 96 * sin(a * 3 - 0.6)) / 213) *
      (0.75 + 0.39 * cos(a * 5.8 + 2)) +
    147 *
      hump((r - 1290 + 109 * sin(a * 5)) / 386) *
      (0.72 + 0.29 * sin(a * 8.5 - 0.5));
  const close =
    meadow + spur + (3 + min(31, r * 0.017)) * fold(x / 181, z / 168, 6);
  const f = n(wx / 830, wz / 760);
  const p = wx + 140 * f + 39 * n(wx / 300, wz / 330),
    q = wz + 141 * n(wx / 685, wz / 650);
  const range = fold(p / 580, q / 705, 7);
  // Connected asymmetric watersheds. The broken limestone crest runs
  // obliquely through the arc. Two gaps expose the more distant divide.
  // Offset the west buttress along two intersecting faults.
  const west = hump((a + 0.32) / 0.23);
  const d =
    r -
    3250 -
    390 * sin(a * 3.7 + 0.35) -
    205 * sin(a * 9) -
    280 * f -
    west * (194 + 127 * n(q / 330, p / 290) + 108 * sin(a * 24));
  const crest =
    329 +
    78 * hump((a + 0.31) / 0.19) +
    176 * hump((a - 0.75) / 0.16) +
    96 * hump((a - 1.21) / 0.09) +
    96 * hump((a - 0.25) / 0.125) -
    186 * hump((a - 0.008) / 0.15) -
    203 * hump((a - 0.47) / 0.15) +
    55 * sin(a * 16.5 + 0.22) +
    80 * f;
  const bench = max(
    0,
    crest - abs(d) * (0.35 + 0.18 * sin(a * 7.8)) - 0.11 * max(0, -d),
  );
  const scarp = fold((x + 0.34 * z) / 126, z / 182, 5);
  const rib =
    west * (125 * hump((a + 0.26 + 0.00021 * d) / 0.069) + 52 * scarp - 36);
  const spine =
    (bench +
      range * (84 + 0.145 * bench) +
      49 * n(q / 346, p / 463) +
      rib +
      24 * scarp) *
    (1 - 0.155 * west);
  const divide =
    525 +
    122 * sin(8 * a + 0.6) +
    94 * n(x / 800, z / 940) -
    0.47 * abs(r - 5910 - 630 * sin(a * 4.2) - 450 * f) +
    range * 188;
  const mountain = max(-68 + 69 * f, spine, divide);
  return mix(close, mountain, smooth((r - 1430) / 620));
}
const bearings = Float64Array.from({ length: W }, (_, i) => bearing(i * 0.5));
const radii = Float64Array.from({ length: H }, (_, i) => radiusAt(i / (H - 1)));
for (let j = 0; j < H; j++) {
  const r = radii[j];
  for (let i = 0; i < W; i++) {
    const a = bearings[i];
    const x = r * sin(a),
      z = -r * cos(a),
      h = relief(x, z, r, a);
    heights[j * W + i] =
      a > 4.6
        ? mix(h, relief(x, z, r, a - Math.PI * 2), smooth((a - 4.6) / 0.36))
        : h;
  }
}
// Approximate fluvial erosion. Accumulate catchments in elevation order,
// cut deeper in convergent gullies, then relax over-steep talus.
const order = new Uint32Array(N),
  bins = new Uint32Array(16384);
const bucket = (i) => min(16383, max(0, floor(8 * (heights[i] + 256))));
for (let i = 0; i < N; i++) bins[bucket(i)]++;
for (let k = 1; k < bins.length; k++) bins[k] += bins[k - 1];
for (let i = 0; i < N; i++) order[--bins[bucket(i)]] = i;
drainage.fill(1);
for (let k = N - 1; k >= 0; k--) {
  const i = order[k],
    c = i % W;
  if (i < W || i >= N - W || !c || c === W - 1) continue;
  let best = i,
    slope = 0;
  for (let v = -1; v <= 1; v++)
    for (let u = -1; u <= 1; u++) {
      const index = i + u + W * v;
      const grade = (heights[i] - heights[index]) * (v ? (u ? 0.27 : 0.29) : 1);
      if (grade > slope) {
        slope = grade;
        best = index;
      }
    }
  if (best !== i) drainage[best] += drainage[i] * 0.985;
}
for (let i = 0; i < N; i++)
  heights[i] -= min(6.5, Math.log(drainage[i])) * radii[floor(i / W)] * 0.00056;
const tmp = heights.slice();
for (let pass = 0; pass < 3; pass++) {
  for (let j = 1; j < H - 1; j++) {
    const r = radii[j];
    for (let i = j * W + 1; i < (j + 1) * W - 1; i++) {
      const h = heights[i],
        mx = r * 0.00121;
      let change = 0;
      for (const step of [-1, 1, -W, W]) {
        const v = heights[i + step] - h;
        change +=
          Math.sign(v) * max(0, abs(v) - mx * (abs(step) > 1 ? 3.5 : 1));
      }
      tmp[i] = h + change * 0.18;
    }
  }
  heights.set(tmp);
}
// Store quarter-decimetre elevations in a compact unsigned little-endian grid.
const model = Buffer.alloc(sectors * (rings + 1) * 2);
for (let j = 0; j <= rings; j++)
  for (let i = 0; i < sectors; i++) {
    model.writeUInt16LE(
      Math.round((heights[j * 6 * W + i * 2] + 256) * 40),
      2 * (j * sectors + i),
    );
  }
const path = "public/world/alpine/";
await writeFile(path + "relief.bin", model);
const rgb = Buffer.alloc(N * 3);
for (let j = 0; j < H; j++) {
  const r = radii[j],
    dr = radii[min(H - 1, j + 1)] - radii[max(0, j - 1)];
  for (let i = 0; i < W; i++) {
    const k = j * W + i,
      h = heights[k],
      a = bearings[i],
      x = r * sin(a),
      z = -r * cos(a);
    const left = i ? i - 1 : W - 1,
      right = (i + 1) % W;
    const dt =
      r *
      (bearings[right] -
        bearings[left] +
        (i === 0 || i === W - 1 ? Math.PI * 2 : 0));
    const tangent = (heights[j * W + right] - heights[j * W + left]) / dt;
    const radial =
      (heights[min(H - 1, j + 1) * W + i] - heights[max(0, j - 1) * W + i]) /
      dr;
    const nx = -tangent * cos(a) - radial * sin(a),
      nz = -tangent * sin(a) + radial * cos(a);
    const up = 1 / sqrt(1 + nx * nx + nz * nz);
    const light = max(0, ((nx * 18 + 22 - nz * 30) * up) / 41.33);
    // Cast toward the same key light as the meadow. The local metric of
    // the log-polar atlas converts metre offsets to texel displacements.
    const du = ((0.5145 * cos(a) - 0.8575 * sin(a)) * 2) / dt,
      dv = ((0.5145 * sin(a) + 0.8575 * cos(a)) * 2) / dr;
    let shadow = 0,
      ao = 0;
    for (let travel = r * 0.003; travel < r * 0.216; travel *= 1.58) {
      const u = (Math.round(i + du * travel) + W) % W,
        v = Math.round(j + dv * travel);
      if (v > 0 && v < H)
        shadow = max(
          shadow,
          sat(((heights[v * W + u] - h) / travel) * 4 - 2.28),
        );
    }
    for (const l of [2, 7, 21]) {
      if (i >= l && i < W - l && j >= l && j < H - l)
        ao +=
          sat(
            (heights[k + l] +
              heights[k - l] +
              0.28 * (heights[k + l * W] + heights[k - l * W]) -
              2.56 * h) /
              (l * dt),
          ) * 0.21;
    }
    const grain = hash(i, j);
    const bands = n(x / 25, z / 26) + 0.62 * n(x / 9, z / 11) + 0.38 * grain;
    const grove =
      n(x / 132, z / 96) +
      0.22 * bands +
      0.18 * n(x / 14, z / 16) +
      0.15 * n(x / 43, z / 33);
    const wood = smooth((grove + 0.32) * 3.9) * smooth((185 - h) / 82);
    const field = smooth((h + 35) / 155);
    const talus = smooth((0.8 - up) * 3.7 + 0.13 * bands);
    const stone = max(talus, smooth((h - 91 + 22 * bands) / 101));
    const snow =
      smooth(
        (h - 200 + bands * 30 + 57 * n(x / 240, z / 355) - light * 45) / 106,
      ) *
      smooth((up - 0.46) * 3.9 + 0.21 * bands + 0.21 * Math.log(drainage[k]));
    const strata = sin(h * 0.53 + 0.027 * x + bands) * 0.035;
    const sun =
      light * (1 - 0.92 * shadow) * (1.08 + 0.27 * n(x / 370, z / 388));
    const bounce = (1 - 0.6 * ao) * (0.71 + 0.29 * up);
    for (let c = 0; c < 3; c++) {
      const grass =
        mix([146, 144, 88][c], [115, 125, 73][c], field) * (1 + 0.1 * bands);
      const bark = [44, 62, 47][c] * (1 + 0.33 * grain + 0.24 * bands);
      const rock = [146, 138, 128][c] * (1 + strata + 0.091 * bands);
      const base = mix(
        mix(mix(grass, bark, wood), rock, stone),
        [224, 230, 235][c],
        snow,
      );
      const shade =
        [0.41, 0.49, 0.615][c] * bounce + sun * [0.86, 0.68, 0.48][c];
      rgb[k * 3 + c] = min(
        255,
        base * shade + snow * 53 + [6, 9, 13][c] * bounce,
      );
    }
  }
}
await sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
  .webp({ quality: 84, effort: 5 })
  .toFile(path + "surface.webp");

// Seamless high-frequency rock relief. Fractured stone strata, with bedding
// inclined to the fault. Project this across faces in metres at runtime.
const size = 768,
  texture = Buffer.alloc(size * size);
function bed(x, y) {
  const warp = 18 * n(x / 74, y / 83) + 4 * n(x / 16, y / 21);
  const u = x + 0.21 * y + warp,
    v = y - 0.32 * x + 0.6 * warp;
  return (
    12 * fold(u / 53, v / 32, 5) +
    3.8 * fold(u / 15, v / 6, 3) +
    0.84 * fold(u / 3, v / 2, 2) +
    0.92 * sin(v * 0.59 + 1.1 * n(u / 9, v / 13))
  );
}
function periodic(x, y) {
  return mix(
    mix(bed(x, y), bed(x - size, y), smooth(x / size)),
    mix(bed(x, y - size), bed(x - size, y - size), smooth(x / size)),
    smooth(y / size),
  );
}
const surface = new Float32Array(size * size);
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) surface[y * size + x] = periodic(x, y);
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const k = y * size + x,
      h = surface[k];
    const dx =
      surface[y * size + ((x + 1) % size)] -
      surface[y * size + ((x + size - 1) % size)];
    const dy =
      surface[((y + 1) % size) * size + x] -
      surface[((y + size - 1) % size) * size + x];
    texture[k] = 255 * sat(0.49 + 0.108 * dx + 0.126 * dy + 0.028 * h);
  }
await sharp(texture, { raw: { width: size, height: size, channels: 1 } })
  .webp({ quality: 84 })
  .toFile(path + "schist.webp");
