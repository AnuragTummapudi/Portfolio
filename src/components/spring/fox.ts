// The landmarks are identical in both paintings. Draw only the small moving
// details in their native 2172 × 724 coordinates, keeping the silhouette still.
type Brush = CanvasRenderingContext2D;
const { sin, cos, PI, min, max } = Math;

function shape(ctx: Brush, fill: string, points: number[]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2)
    ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function blink(ctx: Brush, night: boolean) {
  ctx.save();
  ctx.translate(1563, 354);
  shape(
    ctx,
    night ? "#864632" : "#d87537",
    [-13, 6, -8, -7, 1, -8, 14, 7, 10, 10, -9, 8],
  );
  shape(ctx, "#321813", [-11, -1, -6, 3, 2, 3, 11, 0, 6, 5, -2, 7, -8, 5]);
  ctx.restore();
}

function ears(ctx: Brush, night: boolean, twitch: number) {
  // Rotate the closer ear around its root. The far ear stays upright.
  ctx.save();
  ctx.translate(1606, 352);
  shape(
    ctx,
    night ? "#0b1b32" : "#50898b",
    [-2, -31, 10, -46, 22, -46, 24, -8, 19, 7, 7, 5],
  );
  ctx.rotate(twitch * 0.57);
  shape(
    ctx,
    night ? "#b5dfff" : "#fff6bb",
    [-16, -13, -15, -19, 11, -43, 17, -43, 21, -28, 19, -6, 11, 10, -9, 4],
  );
  shape(
    ctx,
    night ? "#301b27" : "#6a3320",
    [-16, -9, -13, -18, 11, -40, 16, -40, 20, -26, 18, -5, 8, 13, -6, 7],
  );
  shape(
    ctx,
    night ? "#89839d" : "#eddbc1",
    [-13, -10, -11, -18, 12, -35, 11, -20, -1, 5, -7, 0],
  );
  shape(
    ctx,
    night ? "#534c6e" : "#bb9581",
    [-12, -10, 4, -26, -3, -13, 0, -14, -8, -4],
  );
  ctx.restore();
}

// A curved plume with a white tip. The base stays planted against the haunch.
function tail(ctx: Brush, night: boolean, lift: number) {
  ctx.save();
  ctx.translate(1695, 516);
  const move = lift * 34;
  ctx.globalAlpha = Math.min(1, lift * 5);
  const fur = night ? "#562b2a" : "#b56134";
  const rim = night ? "#c6e4ff" : "#ffffeb";
  const tip = night ? "#819acb" : "#eadac1";
  ctx.beginPath();
  ctx.moveTo(-4, 1);
  ctx.quadraticCurveTo(33, -86 - move * 0.38, 117, -41 - move);
  ctx.quadraticCurveTo(87, -38 - move * 0.47, 77, 10);
  ctx.quadraticCurveTo(37, 37, 2, 18);
  const coat = ctx.createLinearGradient(0, -65 - move * 0.5, 0, 28);
  coat.addColorStop(0, night ? "#af9cac" : "#ffcc76");
  coat.addColorStop(0.53, fur);
  coat.addColorStop(1, night ? "#341d22" : "#8d4733");
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(37, -48 - move * 0.4);
  ctx.quadraticCurveTo(65, -77 - move * 0.62, 118, -41 - move);
  ctx.quadraticCurveTo(94, -36 - move * 0.49, 74, 18);
  ctx.lineTo(68, 6);
  ctx.lineTo(57, 12);
  ctx.lineTo(68, -12);
  ctx.lineTo(55, -9);
  ctx.lineTo(65, -26);
  ctx.lineTo(42, -22);
  ctx.lineTo(52, -38 - move * 0.4);
  const plume = ctx.createLinearGradient(46, -66 - move * 0.6, 90, 4);
  plume.addColorStop(0, rim);
  plume.addColorStop(0.52, tip);
  plume.addColorStop(1, night ? "#445087" : "#c3a887");
  ctx.fillStyle = plume;
  ctx.fill();
  shape(ctx, rim, [
    17,
    -32,
    39,
    -54 - move * 0.46,
    58,
    -64 - move * 0.47,
    81,
    -66 - move * 0.51,
    60,
    -55 - move * 0.46,
    72,
    -56 - move * 0.49,
    39,
    -38 - move * 0.36,
    45,
    -48 - move * 0.33,
  ]);
  ctx.restore();
}

function wings(ctx: Brush, x: number, y: number, beat: number, night: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.12 * sin(beat * 0.32));
  if (night) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 61);
    glow.addColorStop(0, "#5adfff93");
    glow.addColorStop(1, "#007aff00");
    ctx.fillStyle = glow;
    ctx.fillRect(-61, -61, 122, 122);
  }
  // Separate forewings and hindwings, with the far pair foreshortened.
  for (const side of [1, -1]) {
    ctx.save();
    const spread = 1.01 - 0.59 * ((1 - cos(beat)) / 2) ** 2;
    ctx.scale(side * (side === 1 ? 0.36 : 1) * spread, 1);
    ctx.rotate(side === 1 ? 0.43 : -0.25);
    shape(
      ctx,
      "#092644",
      [
        0, 10, 2, -9, 14, -29, 21, -30, 24, -26, 26, -12, 21, -3, 29, -1, 31, 7,
        25, 14, 10, 16,
      ],
    );
    shape(
      ctx,
      "#0f89e0",
      [
        2, 9, 5, -8, 16, -26, 21, -25, 23, -12, 18, -2, 26, 2, 27, 8, 22, 12,
        10, 13,
      ],
    );
    shape(
      ctx,
      "#58edff",
      [4, 6, 9, -9, 17, -20, 19, -14, 16, -9, 20, -10, 17, -4],
    );
    shape(ctx, "#83fdff", [6, 8, 18, 0, 25, 4, 20, 10]);
    shape(ctx, "#eeffff", [7, 4, 13, -11, 17, -15, 14, -6]);
    ctx.fillStyle = "white";
    ctx.fillRect(14, 4, 5, 3);
    ctx.fillRect(17, -24, 3, 4);
    ctx.restore();
  }
  shape(ctx, "#091735", [-5, 18, -3, 12, 12, -8, 15, -10, 13, -3, 1, 14]);
  ctx.restore();
}

export function wildlife(
  ctx: Brush,
  time: number,
  darkness: number,
  greeting: number,
  flight: number,
) {
  const night = darkness > 0.5;
  const cycle = time % 6.7;
  if (
    (cycle > 3.1 && cycle < 3.25) ||
    (greeting > 0.18 && greeting < 0.58) ||
    (night && cycle > 5.7)
  )
    blink(ctx, night);
  if (greeting < 1.1) {
    const flick = sin(greeting * PI * 3) ** 2 * (1 - greeting / 1.1);
    ears(ctx, night, flick);
  }
  if (greeting < 1.45) tail(ctx, night, sin((PI * greeting) / 1.45) ** 2);

  // At rest the artwork itself is visible. During flight a sprite takes over
  // at the exact same location on the plain, misty patch above the muzzle.
  const flying = flight < 4.4;
  const flutter = (time + 2) % 6.7;
  if (!flying && flutter > 1.7) return;
  const t = flying ? max(0, flight / 4.4) : flutter / 1.7;
  const arc = sin(PI * t) ** 2;
  ctx.save();
  ctx.globalAlpha = min(1, arc * (flying ? 120 : 14));
  const patch = ctx.createRadialGradient(1496, 315, 29, 1496, 315, 54);
  const mist = [84 - 76 * darkness, 139 - 113 * darkness, 140 - 91 * darkness]
    .map(Math.round)
    .join(" ");
  patch.addColorStop(0, `rgb(${mist})`);
  patch.addColorStop(1, `rgb(${mist} / 0)`);
  ctx.fillStyle = patch;
  ctx.beginPath();
  ctx.arc(1496, 315, 55, 0, 2 * PI);
  ctx.fill();
  const x = 1497 - arc * (flying ? 419 + 133 * sin(PI * t * 3) : 15);
  const y =
    319 -
    arc * (flying ? 121 + 115 * sin(PI * t * 4 + 0.4) : 19) +
    9 * arc * cos(31 * t);
  wings(ctx, x, y, time * 20, night);
  ctx.restore();
}
