type Brush = CanvasRenderingContext2D;
const { sin, cos, PI, max, min } = Math;

// Lip position, landing position and width of each individual curtain.
const curtains = [
  [327, 90, 427, 115],
  [462, 125, 537, 33],
  [315, 298, 406, 69],
  [603, 218, 690, 69],
  [626, 396, 680, 45],
] as const;

export function falls(ctx: Brush, time: number, night: boolean, burst: number) {
  const surge = burst < 2.85 ? sin((PI * burst) / 2.85) ** 2 : 0;
  const white = night ? "#badaff" : "#ffffff";
  // Water accelerates from the curved lip, then falls straight through the mist.
  for (const [start, y, end, width] of curtains) {
    for (let i = 0; i < width * 0.64; i++) {
      const t = (time * (0.73 + 0.14 * sin(i * 61)) + i * 0.617 + y) % 1;
      const dx = sin(i * 49 + y) * 0.48;
      const x = end + (start - end) * (1 - t) ** 3 + dx * width;
      const v = y + (528 - y) * t * t;
      const len = (7 + (i % 7) * 8) * (t + 0.27);
      ctx.globalAlpha = (0.23 + surge * 0.18) * sin(t * PI);
      ctx.strokeStyle = i % 4 ? white : night ? "#245599" : "#489abb";
      ctx.lineWidth = 2 + (i % 6);
      ctx.beginPath();
      ctx.moveTo(x, v);
      ctx.lineTo(
        x + min((end - start) * (1 - t) ** 3, len * (1 - t) ** 4 * 4),
        v + len,
      );
      ctx.stroke();
    }
  }
  ctx.fillStyle = white;
  for (let i = 0; i < 135 + surge * 185; i++) {
    const phase = (time * (1.1 + (i % 7) * 0.127) + i * 0.869) % 1;
    const size = 2 + (i % 6);
    const x = (i % 4 === 0 ? 692 : 453) + sin(2.04 * i) * (68 + phase * 67);
    const y =
      536 -
      4 * phase * (1 - phase) * (10 + ((i * 73) % 51)) * (1 + surge * 1.55);
    ctx.globalAlpha = 0.25 + 0.68 * (1 - phase);
    ctx.fillRect(x, y, size, size);
  }
  for (const x of [437, 527, 694]) {
    const r = 90 + surge * 78 + sin(time * 5 + x) * 13;
    const mist = ctx.createRadialGradient(x, 517, 0, x, 517, r);
    mist.addColorStop(0, night ? "#a6ccff" : "#fff");
    mist.addColorStop(1, "#d2eaff00");
    ctx.fillStyle = mist;
    ctx.globalAlpha = 0.32 + surge * 0.58;
    ctx.fillRect(x - r, 517 - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

export function reflections(ctx: Brush, time: number, night: boolean) {
  for (let i = 0; i < 115; i++) {
    const phase = time * (1.5 + (i % 4) * 0.64) + i * 2.45;
    const x =
      [445, 689, 1148, 1174, 955][i % 5] + sin(i * 7) * 80 + cos(phase) * 16;
    const y = 549 + ((i * 79) % 107) + sin(phase) * 3;
    const bright = (0.5 + 0.5 * sin(phase)) ** 3;
    ctx.fillStyle = i % 6 === 1 ? "#085371" : night ? "#c6ebff" : "#fffdda";
    ctx.globalAlpha = bright * 0.86;
    ctx.fillRect(x, y, bright * ((i % 9) * 6 + 6), 2 + (i % 3));
  }
  ctx.globalAlpha = 1;
}

export function rings(
  ctx: Brush,
  x: number,
  y: number,
  age: number,
  large: boolean,
  night: boolean,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 539, 2172, 185);
  ctx.clip();
  ctx.lineWidth = 3.75;
  for (let i = 0; i < (large ? 3 : 1); i++) {
    const t = (age - i * 0.24) / (large ? 2.2 : 1.25);
    if (t < 0 || t > 1) continue;
    const r = 5 + (large ? 169 : 79) * (1 - (1 - t) ** 2);
    for (const dy of [4, 0]) {
      ctx.globalAlpha = (dy ? 0.42 : 0.94) * (1 - t) ** 1.4;
      ctx.strokeStyle = dy ? "#08516b" : night ? "#94e3ff" : "#acfff0";
      for (let j = 0; j < 4; j++) {
        const angle = ((j + 0.11 * sin(t * 3 + i * 2)) * PI) / 2;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y + dy,
          r,
          r * 0.205,
          0,
          angle,
          angle + 1.07 + 0.24 * cos(j + i),
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// A small trout jumps toward the middle of the pool, then lands in a second ring.
export function splash(
  ctx: Brush,
  x: number,
  y: number,
  age: number,
  night: boolean,
) {
  const distance = x > 920 ? -271 : 271;
  const t = (age - 0.12) / 0.93;
  const landing = x + distance;
  if (t > 1) rings(ctx, landing, y, age - 1.05, true, night);
  if (t > 0 && t < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 2172, y + 4);
    ctx.clip();
    ctx.translate(x + distance * t, y - 4 * 132 * t * (1 - t));
    ctx.scale(Math.sign(distance), 1);
    ctx.rotate(Math.atan((2 * t - 1) * 1.95));
    const scales = ctx.createLinearGradient(0, -11, 0, 11);
    scales.addColorStop(0, night ? "#105174" : "#a04123");
    scales.addColorStop(0.45, night ? "#48b6d5" : "#ef8943");
    scales.addColorStop(1, night ? "#b1edff" : "#ffc761");
    ctx.fillStyle = scales;
    ctx.beginPath();
    ctx.moveTo(-21, 0);
    ctx.lineTo(-38, -10 + sin(21 * t) * 7);
    ctx.lineTo(-38, 10 + sin(21 * t) * 7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1, 0, 26, 11, 0, 0, 2 * PI);
    ctx.fill();
    ctx.fillStyle = night ? "#d7fbff" : "#ffe6b3";
    ctx.fillRect(-12, -4, 13, 2);
    ctx.fillRect(2, -5, 6, 2);
    ctx.beginPath();
    ctx.ellipse(4, 4, 20, 6, 0, 0, PI);
    ctx.fill();
    ctx.fillStyle = "#1f2338";
    ctx.fillRect(13, -5, 5, 5);
    ctx.restore();
  }
  for (const start of [0, 1.05]) {
    const a = (age - start) / 0.76;
    if (a < 0 || a > 1) continue;
    ctx.fillStyle = night ? "#c2ebff" : "#edffff";
    ctx.globalAlpha = min(1, 2 * (1 - a));
    for (let i = 0; i < 23; i++) {
      const u = (start ? landing : x) + sin(i * 94) * a * 119;
      const v = y - 4 * a * (1 - a) * (16 + max(0, cos(i * 2.1)) * 87);
      ctx.fillRect(u, v, 3 + (i % 6), 3 + (i % 6));
    }
  }
  ctx.globalAlpha = 1;
}
