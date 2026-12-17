// Coast illustration and the masks for both scenes. Run with node scripts/landscapes.mjs.
// The static planes are pixel-painted offline so the browser only animates the small sprites.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const dir = new URL("../public/scenes/", import.meta.url);
await mkdir(dir, { recursive: true });
let W, H, pixels, seed, night;
const { floor, round, sqrt, cos, sin, PI } = Math;
function begin(width, height, start = 3571) {
  W = width;
  H = height;
  seed = start;
  pixels = new Uint8ClampedArray(W * H * 4);
}
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = (list) => list[floor(random() * list.length)];
const rand = (l, h) => l + floor(random() * (h - l + 1));
const mix = (a, b, t) => {
  const f = (shift) =>
    round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
const tint = (day, dark) => (night ? dark : day);
const palette = (day, dark) =>
  tint(day, dark)
    .split(" ")
    .map((c) => parseInt(c, 16));

function dot(x, y, c, a = 1) {
  x = round(x);
  y = round(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 4;
  const alpha = pixels[i + 3] / 255;
  if (a < 1 && alpha)
    c = mix(
      (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2],
      c,
      a / (a + alpha * (1 - a)),
    );
  pixels[i] = c >> 16;
  pixels[i + 1] = (c >> 8) & 255;
  pixels[i + 2] = c & 255;
  pixels[i + 3] = 255 * (a + alpha * (1 - a));
}
function box(x, y, w, h, c, a = 1) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) dot(x + i, y + j, c, a);
}
function line(x, y, u, v, c, a = 1) {
  const length = Math.max(Math.abs(u - x), Math.abs(v - y), 1);
  for (let i = 0; i <= length; i++)
    dot(x + ((u - x) * i) / length, y + ((v - y) * i) / length, c, a);
}
function oval(x, y, w, h, c, a = 1) {
  for (let j = -floor(h); j <= h; j++) {
    const s = floor(w * sqrt(1 - (j * j) / h / h));
    box(x - s, y + j, 2 * s + 1, 1, c, a);
  }
}
function fade(start, end, top, bottom) {
  for (let y = start; y <= end; y++)
    box(0, y, W, 1, mix(top, bottom, (y - start) / (end - start)));
}
function light(x, y, r, c, strength) {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      let d = sqrt(i * i + j * j) / r;
      if (d < 1) dot(x + i, y + j, c, strength * (1 - d) ** 2);
    }
}
async function save(name, variant = true) {
  const suffix = variant ? (night ? "-night" : "-day") : "";
  await sharp(pixels, { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toFile(new URL(name + suffix + ".png", dir).pathname);
}

// Broad, scalloped cumulus clouds. Each illuminated billow casts a cool lower shadow.
function cloud(cx, base, width, height, opacity = 1) {
  const [deep, blue, shade, cream, white] = palette(
    "839fc9 b6cfe9 d5e4f3 fff2db fffff5",
    "293057 343e73 405697 6289c8 89b7e9",
  );
  const puffs = [];
  for (let i = 0; i < 23; i++) {
    const f = (i / 22) * 2 - 1,
      r = width * 0.08 + random() * width * 0.1;
    const h =
      height *
      (1 - Math.abs(f) ** 1.8) *
      (0.56 + random() * 0.44) *
      (0.92 + 0.08 * sin(f * 14));
    puffs.push([
      cx + f * width * 0.44,
      base - h * 0.54,
      r * 0.72,
      h * 0.57 + 1,
    ]);
  }
  puffs.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r, h] of puffs) {
    oval(x, y, r, h, white, opacity);
    oval(x - 1, y + h * 0.12, r * 0.99, h * 0.91, cream, opacity);
    oval(x - r * 0.11, y + h * 0.31, r * 0.92, h * 0.87, shade, opacity);
    oval(x - r * 0.27, y + h * 0.67, r * 0.78, h * 0.53, blue, opacity);
    for (let i = 0; i < 6; i++) {
      const u = x + (random() - 0.5) * r * 1.7,
        v = y + h * (0.25 + random() * 0.55);
      oval(
        u,
        v,
        r * (0.15 + random() * 0.38),
        h * 0.29,
        pick([shade, shade, blue, cream]),
        opacity,
      );
    }
  }
  for (let i = 0; i < 95; i++) {
    const u = rand(-width / 2, width / 2);
    box(
      cx + u,
      base + rand(-2, 3),
      rand(1, 14),
      1,
      pick([deep, shade, cream, white]),
      opacity * 0.62,
    );
  }
}
function sky() {
  const x = 195,
    y = 42;
  const horizon = 85;
  fade(0, horizon, tint(0x569ecc, 0x111535), tint(0xffdda0, 0x8e74a3));
  fade(49, 85, tint(0xb6bec2, 0x464477), tint(0xffce84, 0x9b78a5));
  seed = 899;
  if (night) {
    for (let i = 0; i < 285; i++) {
      const u = rand(0, W),
        v = rand(0, 77);
      dot(u, v, pick([0xffffff, 0x83b7ff, 0xffdc96]), random() * 0.83 + 0.14);
      if (i % 14 === 0) {
        line(u - 1, v, u + 1, v, 0xe5efff, 0.65);
        line(u, v - 1, u, v + 1, 0xe5efff, 0.65);
      }
    }
  }
  light(x, y, night ? 62 : 90, tint(0xffef9d, 0x98dfff), 0.83);
  light(x, y, 27, tint(0xfff6c1, 0xd4fbff), 0.52);
  seed = 91246;
  for (let i = 0; i < 28; i++) {
    const u = rand(0, W),
      v = rand(32, 80);
    for (let j = 0; j < 6; j++)
      box(
        u + rand(-12, 12),
        v + rand(0, 3),
        rand(6, 52),
        1,
        tint(0xfff9eb, 0x9298d5),
        random() * 0.3,
      );
  }
  cloud(127, 68, 125, 20, 0.69);
  cloud(232, 76, 105, 11, 0.58);
  cloud(413, 62, 144, 48, 0.94);
  cloud(25, 57, 144, 49);
  cloud(316, 68, 180, 25, 0.69);
}
function mountain(points, colors, roughness = 1) {
  let j = 0,
    noise = 0;
  for (let x = 0; x < W; x++) {
    if (x > points[j + 1][0]) j++;
    const [u, v] = points[j],
      [u2, v2] = points[j + 1];
    noise = noise * 0.82 + roughness * (random() - 0.5) * 2;
    const y = round(v + ((x - u) / (u2 - u)) * (v2 - v) + noise);
    box(x, y, 1, H - y, colors[0]);
    const lip = 2 + sin(x / 6) * 2 + sin(x / 17) * 3 + noise;
    for (let h = 0; h < 16; h++) {
      if (h < lip && random() > 0.16) dot(x, y + h, colors[1]);
      else if (h > lip && h < lip + 6) dot(x, y + h, colors[2], 0.45);
    }
    for (let k = 0; k < 3; k++) {
      const m = rand(2, 15),
        v = y + rand(1, 8);
      line(x, v, x + m * 0.8, v + m, pick(colors), 0.29);
    }
  }
}
function leaves(x, y, r, colors) {
  oval(x, y, r, r * 0.81, colors[0]);
  for (let i = 0; i < r * 4; i++) {
    const a = random() * 2 * PI,
      u = x + r * 0.86 * cos(a),
      v = y + r * 0.72 * sin(a);
    oval(
      u,
      v,
      rand(1, Math.ceil(r * 0.36)),
      rand(1, Math.ceil(r * 0.32)),
      colors[0],
    );
  }
  for (let i = 0; i < r * r * 1.4; i++) {
    const a = random() * 2 * PI,
      s = sqrt(random());
    const f = sin(a) * s,
      dx = cos(a) * s;
    const lum =
      random() * 0.35 -
      0.5 * f +
      0.13 * dx +
      0.34 +
      sin(dx * 12 + f * 6) * 0.14;
    const c =
      colors[
        Math.min(colors.length - 1, Math.max(0, floor(lum * colors.length)))
      ];
    box(x + dx * r, y + f * r * 0.87, rand(1, 2), 1, c);
  }
}
function palm(x, y, h) {
  const [ink, bark, leaf, edge, light] = palette(
    "16363d 805f42 1b5541 448343 98af44",
    "0a162f 282536 0e263e 1a4253 386370",
  );
  const dir = random() < 0.5 ? -1 : 1;
  const w = Math.max(1, round(h * 0.045));
  let u;
  for (let j = 0; j < h; j++) {
    u = x + round(dir * h * 0.1 * sin((j / h) * PI * 0.54));
    box(u, y - j, w, 1, ink);
    box(u + w - 1, y - j, 1, 1, bark);
    if (j % 4 === 0) box(u - 1, y - j, w, 1, ink);
  }
  const lengths = [
    -0.37, -0.34, -0.26, -0.13, 0.07, 0.2, 0.31, 0.38, 0.27, -0.17,
  ];
  for (let i = 0; i < lengths.length; i++) {
    const dx = lengths[i] * h,
      dy =
        h * [0.21, 0.045, -0.08, -0.17, -0.21, -0.12, 0, 0.19, 0.29, 0.26][i];
    for (let j = 0; j < Math.abs(dx); j += 0.7) {
      const t = j / Math.abs(dx);
      const xx = round(u + t * dx),
        yy = round(y - h + t * dy - sin(t * PI) * h * 0.085);
      let drop = h * (0.048 + random() * 0.093) * (1 - t ** 2);
      const k = i === 9 || i === 8 ? 0 : 1;
      line(
        xx,
        yy,
        xx + Math.sign(dx) * drop * 0.53,
        yy + drop,
        pick(k ? [ink, leaf, edge] : [ink, leaf]),
      );
      dot(xx, yy, pick([light, edge, leaf]));
    }
  }
}
function sea(y) {
  const top = tint(0x529eb7, 0x344879);
  const reflective = tint(0xffebae, 0xd0eeff);
  fade(y, H - 8, top, tint(0x075976, 0x12213d));
  for (let j = y; j < H; j++) {
    const scale = (j - y) / (H - y);
    for (let k = 0; k < 67; k++) {
      box(
        rand(0, W),
        j,
        rand(1, 5 + round(17 * scale)),
        1,
        pick([0x83e5e4, 0x123453, 0xffffff, 0x04213b]),
        random() * (night ? 0.2 : 0.38),
      );
    }
    for (let k = 0; k < 5; k++) {
      const x = round(
        195 + (random() - 0.5) * (34 + scale * 116) * random() * 2,
      );
      box(x, j, rand(1, 10), 1, reflective, random() * 0.74);
    }
  }
}
function forest() {
  return palette(
    "133e42 23604b 378052 6b9d44 a6c54d",
    "08152b 112d43 164050 265966 346477",
  );
}
function grass(x, y, h, colors) {
  const c = pick(colors);
  const d = rand(-ceil(h * 0.7), ceil(h * 0.7));
  line(x, y, x + round(d * 0.3), y - h * 0.55, c);
  line(x + round(d * 0.3), y - h * 0.55, x + d, y - h, c);
}
const ceil = Math.ceil;
function flower(x, y, r, petal) {
  const low = mix(petal, tint(0xb0472c, 0x314283), 0.49);
  oval(x, y + 1, r, r * 0.71, low);
  for (let a = 0; a < 6; a++) {
    const u = x + round(cos((a * PI) / 3) * r * 0.65),
      v = y + round(sin((a * PI) / 3) * r * 0.48);
    oval(u, v, Math.max(1, r * 0.46), Math.max(1, r * 0.38), petal);
  }
  box(x - 1, y, ceil(r * 0.72), 1, tint(0xd4761c, 0xf3c983));
  dot(x, y - 1, tint(0xffe75e, 0xffebc3));
}
function meadow() {
  const colors = palette(
    "123c37 255538 347044 578c33 87b53e b7d841 d7da5b",
    "0b152b 0c2137 143149 214758 2a5363 417479 437482",
  );
  const petals = palette(
    "fff7e1 fffced ffd536 ffc21c f48565 ffaa85",
    "b1bfff 8098da ffbf75 f69551 d081bb c584c1",
  );
  const level = (x) =>
    round(
      177 +
        sin(x / 25) * 3 +
        sin(x / 12) * 1.3 -
        26 * Math.abs(x / 240 - 1) ** 2,
    );
  for (let x = 0; x < W; x++) {
    let top = level(x);
    box(x, top, 1, H - top, colors[1]);
    for (let n = 0; n < 9; n++)
      grass(x, top + rand(1, 16), rand(7, 19), colors);
  }
  for (let i = 0; i < 1400; i++) {
    const x = rand(0, W),
      y = rand(level(x) - 11, H);
    box(x, y, rand(1, 3), 1, pick(colors));
    if (random() > 0.8) dot(x, y - 1, pick(petals));
  }
  for (let i = 0; i < 230; i++) {
    const x = rand(0, W),
      y = rand(level(x) - 8, H),
      h = rand(4, 17),
      d = rand(-7, 7);
    if (Math.abs(x - 240) < 97) continue;
    line(x, y + 1, x + d, y - h, pick(colors));
    line(x, y - 2, x + 4, y - 5, pick(colors));
    if (i % 3 === 0) flower(x + d, y - h, rand(1, 3), pick(petals));
    else box(x + d, y - h, 2, 2, pick(petals));
  }
}
function lighthouse() {
  const [ink, far, shade, cream, roof, red, gleam] = palette(
    "27354a 858798 d7bca1 fff9d8 9b343b d94b37 ff984b",
    "121833 243056 51608a 8c99bd 5b2542 932f45 e2674c",
  );
  const x = 345;
  for (let j = 0; j < 51; j++) {
    const w = 6 + floor(j / 10);
    const stripe = (j > 5 && j <= 14) || (j > 26 && j <= 36);
    box(x - w, j + 47, 2 * w + 1, 1, ink);
    box(x - w + 1, j + 47, 2 * w - 1, 1, stripe ? roof : far);
    box(x - w + 1, j + 47, w + 3, 1, stripe ? red : shade);
    box(x - w + 1, j + 47, w - 2, 1, stripe ? gleam : cream);
  }
  for (let j of [56, 68, 81, 91]) {
    box(x, j, 3, 5, ink);
    box(x, j + 1, 2, 3, tint(far, 0xffdc85));
    box(x - 1, j + 5, 5, 1, ink);
  }
  box(x - 10, 45, 21, 3, ink);
  box(x - 8, 48, 17, 1, far);
  box(x - 8, 49, 16, 1, ink);
  box(x - 9, 46, 12, 1, roof);
  box(x - 10, 41, 21, 1, ink);
  for (let a = -10; a <= 10; a += 5) box(x + a, 41, 1, 5, ink);
  box(x - 5, 33, 11, 12, ink);
  box(x - 4, 34, 9, 9, tint(0xffdf74, 0xffc24c));
  for (let j of [-3, 2]) box(x + j, 34, 1, 9, roof);
  box(x - 2, 34, 4, 8, 0xffffd1);
  box(x - 8, 32, 17, 2, ink);
  for (let j = 0; j < 7; j++) {
    box(x - 7 + j, 31 - j, 15 - j * 2, 1, roof);
    box(x - 7 + j, 31 - j, 7 - j, 1, red);
    box(x - 6 + j, 31 - j, 1, 1, gleam);
  }
  line(x, 19, x, 26, ink);
  dot(x, 18, gleam);
  // Tiny attached keeper's home.
  box(353, 87, 23, 11, cream);
  box(366, 87, 10, 10, shade);
  for (let j = 0; j < 8; j++) {
    box(352 + j * 0.8, 87 - j, 26 - j * 1.6, 1, roof);
    box(352 + j * 0.8, 87 - j, 15 - j * 0.6, 1, red);
  }
  box(370, 79, 3, 6, ink);
  for (let u of [356, 363, 370]) box(u, 90, 3, 5, tint(ink, 0xffda78));
  if (night) {
    light(345, 38, 43, 0xffb24c, 0.55);
    light(345, 38, 15, 0xffea8e, 0.58);
  }
}
function coast() {
  begin(480, 182);
  sky();
  mountain(
    [
      [0, 62],
      [35, 67],
      [60, 66],
      [85, 76],
      [103, 75],
      [142, 85],
      [255, 89],
      [285, 78],
      [306, 81],
      [340, 65],
      [477, 51],
      [480, 51],
    ],
    palette("648294 808f9f 799596", "2b3155 444977 394165"),
    0.56,
  );
  sea(85);
  const [rock, dim, wall, face, ochre, grass, lit] = palette(
    "243748 354c5a 5e6265 8c7970 e0a16b 6b913b cab849",
    "0e182c 151f3d 233059 394979 68577a 275059 4b6c67",
  );
  // Late sun across the cliffs.
  seed = 3472;
  for (let i = 0; i < 2; i++) {
    const start = i ? 285 : 101;
    for (let j = 0; j < 184; j++) {
      const x = start + (i ? 1 : -1) * j;
      const top = round(
        i
          ? Math.max(89, 113 - j * 0.28) + sin(j / 13) * 3
          : 100 - j * 0.2 + sin(j / 12) * 1.8,
      );
      const foot = round(
        i ? 114 + sin(j / 19) * 3 + j * 0.1 : 101 + j * 0.2 + sin(j / 17) * 2.5,
      );
      const stone = pick([rock, rock, wall, dim, face]);
      const size = rand(2, 8);
      const y = top + rand(-1, 3);
      box(x, y, size, foot - y, stone);
      for (let k = 0; k < 5; k++) {
        const cut = rand(y, foot);
        box(x, cut, size, rand(1, 3), pick([rock, dim, face]), 0.42);
      }
      box(x + 1, y, size - 2, rand(1, 5), pick([face, ochre, wall]));
      box(x, y - 2, size, 3, grass);
      box(x, y - 2, size, 1, pick([grass, lit]));
      box(x, foot, size, rand(1, 2), rock);
      for (let k = 0; k < 6; k++) {
        box(
          x + rand(-6, 6),
          foot + rand(1, 6),
          rand(1, 12),
          1,
          pick([rock, wall, 0xfffbdd]),
          0.38,
        );
      }
    }
  }
  const trees = forest();
  for (let x = 383; x < 480; x += 4) {
    const y = 89 - (x - 383) * 0.36;
    box(x, y, 4, 95 - y, trees[0]);
    leaves(x, y, rand(3, 12), trees);
  }
  lighthouse();
  for (let x = 297; x < 480; x += 1) {
    const y = round(111 - Math.min(x - 297, 60) * 0.24 + sin(x * 0.08) * 2);
    box(x, y, 1, 4, grass);
    box(x, y, 1, rand(1, 2), lit);
    if (x > 362 && random() > 0.5) leaves(x, y, rand(2, 6), trees);
  }
  for (let x = 0; x < 68; x += 5) leaves(x, 77 + x * 0.225, rand(6, 14), trees);
  for (let j = 0; j < 90; j++) {
    const x = rand(0, 480),
      y = rand(106, 154);
    if (x < 85 || x > 295 || y > 137) {
      oval(x, y, rand(2, 8), rand(1, 3), pick([wall, rock, dim]));
      box(x - 3, y - 2, 4, 1, face);
      box(x - 4, y + 1, 10, 1, rock);
      box(
        x - rand(0, 7),
        y + 2,
        rand(4, 18),
        1,
        tint(0xffffd8, 0x6990b4),
        0.74,
      );
    }
  }
  // Pasture and the road the courier follows.
  for (let x = 0; x < W; x++) {
    const y = 144 - sin(x * 0.041) * 2 - 8 * Math.abs(x / 240 - 1);
    leaves(x, y, rand(3, 8), trees);
    box(x, y, 1, 45, grass);
    for (let i = 0; i < 10; i++)
      box(
        x,
        rand(143, 151),
        rand(1, 3),
        1,
        pick([grass, lit, trees[0], trees[1]]),
      );
    const start = rand(148, 150);
    box(x, start, 1, 22, tint(0xd79358, 0x5a4b64));
    box(x, start, 1, rand(5, 9), tint(0xffcc76, 0x877189));
    if (random() < 0.48)
      box(
        x,
        rand(150, 161),
        rand(1, 6),
        1,
        pick([face, ochre, wall, lit]),
        0.67,
      );
  }
  // A whitewashed fence follows the track.
  for (const [left, right] of [
    [0, 124],
    [323, 480],
  ]) {
    for (let y of [137, 141]) {
      box(left, y, right - left, 2, rock);
      box(left, y, right - left, 1, ochre);
    }
    for (let x = left; x < right; x += 15) {
      box(x, 134, 3, 12, rock);
      box(x, 134, 2, 10, face);
      box(x, 134, 2, 2, ochre);
    }
  }
}
function coastTrees() {
  begin(480, 182, 1121);
  for (let k = 0; k < 2; k++) {
    const xx = k ? 444 : 24;
    palm(xx, 140, k ? 102 : 119);
    palm(xx + 19, 140, k ? 79 : 83);
  }
  for (let i = 0; i < 62; i++) {
    const u = rand(0, 100);
    leaves(i % 2 ? u : 480 - u, 113 + u * 0.44, rand(6, 18), forest());
  }
  meadow();
  const grassColors = palette(
    "102f2d 1b4235 375731 687f36 7c982c",
    "050e1e 081326 10253b 183a48 23525d",
  );
  for (let i = 0; i < 1000; i++) {
    const x = rand(0, 480);
    grass(
      x,
      185,
      rand(5, round(24 + 16 * Math.abs(x / 240 - 1) ** 2)),
      grassColors,
    );
  }
  for (let j = 0; j < 65; j++) {
    const x = rand(0, W),
      y = rand(156, 185);
    if (x < 140 || x > 328)
      flower(
        x,
        y,
        rand(1, 4),
        pick(palette("ff7c4f ffd545 fff4d6", "e16c52 ffbe64 acb5ee")),
      );
  }
}
function boat() {
  begin(45, 39);
  const [dark, blue, red, sail, shade] = palette(
    "213852 29747c e7442c fff5d9 fac876",
    "101936 143951 9b2c3c b5d5e5 7791bb",
  );
  for (let i = 0; i < 5; i++)
    box(2 + i * 1.6, 31 + i, 42 - 3.7 * i, 1, i === 1 ? red : dark);
  box(8, 36, 26, 1, blue);
  box(12, 29, 19, 2, dark);
  box(18, 2, 1, 30, dark);
  for (let i = 0; i < 23; i++) {
    box(16 - round(i * 0.62), 5 + i, round(i * 0.62), 1, i > 18 ? shade : sail);
    box(20, 5 + i, 1 + round(i * 0.84), 1, i < 4 || i > 17 ? red : sail);
    dot(20 + round(i * 0.84), 5 + i, shade);
  }
  box(10, 29, 4, 2, red);
  box(16, 29, 4, 2, shade);
  line(18, 3, 9, 4, red);
  line(12, 4, 17, 5, red);
  if (night) light(14, 29, 7, 0xffd58a, 0.88);
}
for (night of [false, true]) {
  coast();
  await save("coast");
  coastTrees();
  await save("bluff");
  boat();
  await save("boat");
}
// A deckled, stippled edge lets the paint fall away into either page color.
begin(480, 182);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const side = Math.min(x, W - 1 - x);

    const d = Math.min(
      side * 0.64 + sin(y * 0.18) * 1.9 + cos(y * 0.81),
      y + cos(x * 0.123) * 1.3 + sin(x * 0.78) * 1.2,
    );
    const t = Math.min(1, Math.max(0, (d - 2 + rand(-3, 3)) / 10));
    dot(x, y, 0xffffff, t * t * (3 - 2 * t));
  }
await save("shore-edge", false);
for (night of [false, true]) {
  begin(31, 31);
  oval(15, 15, 14, 14, tint(0xffdc73, 0x8ca7e7));
  oval(15, 14, 14, 13, tint(0xffef92, 0xc0e5f7));
  oval(15, 13, 13, 12, tint(0xfff9c7, 0xeffaff));
  if (night) {
    for (let [x, y, r] of [
      [8, 9, 3],
      [11, 12, 2],
      [18, 21, 3],
      [19, 16, 2],
      [23, 19, 1],
      [10, 20, 1],
      [18, 5, 1],
      [5, 16, 2],
    ])
      oval(x, y, r, r, 0xb2d8f4, 0.66);
  }
  await save("sky");
}

// Finer paper grain at the higher resolution of the forest panorama.
// Keep the canopy and foreground flowers in the frame.
begin(1440, 480);
for (let y = 0; y < H; y++) {
  const side = 6 * sin(y * 0.114) + 3 * cos(y * 0.43) + 5 * sin(y * 0.067);
  for (let x = 0; x < W; x++) {
    const dx = Math.min(x, W - 1 - x);
    const dy = Math.min(y, H - 1 - y);
    const across = sin(x * 0.045) * 3 + sin(x * 0.14) * 2 + cos(x * 0.29) * 1.6;
    const grain = random() + random() - 1;
    const distance = Math.min(
      (dx + side + grain * 21) / 48,
      (y + across + grain * 10) / 26,
      (H - y - across + grain * 12) / 35,
      (dx + dy + side + across + grain * 16 - 20) / 62,
    );
    const alpha = Math.max(0, Math.min(1, distance, dx / 9, dy / 7));
    dot(x, y, 0xffffff, alpha * alpha * (3 - 2 * alpha));
  }
}
await sharp(pixels, { raw: { width: W, height: H, channels: 4 } })
  .png({ palette: true, colours: 32, dither: 0 })
  .toFile(new URL("spring-edge.png", dir).pathname);
