import { Vector3, PerspectiveCamera, MathUtils } from "three";
import { topSpeed, type Runner } from "./course.ts";
const { smoothstep, damp, lerp } = MathUtils;
export const views = [
  "chase",
  "saddle",
  "terrace",
  "shoulder",
  "overhead",
] as const;
export const duration = 7.6;
export function lens() {
  const camera = new PerspectiveCamera(48, 1, 0.14, 9100);
  const at = new Vector3(),
    eye = new Vector3(),
    look = new Vector3(),
    offset = new Vector3();
  let fov = 48,
    cut = -1,
    mode = 0;
  function shot(
    n: number,
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    angle: number,
  ) {
    eye.set(x, y, z);
    look.set(tx, ty, tz);
    fov = angle;
    return n;
  }
  // Damp the rig in a moving track frame so gallop speed cannot pull it through a rider.
  function update(
    p: Runner,
    dt: number,
    film: number,
    runout: number,
    reduced: boolean,
    snap = false,
    riderEye?: Vector3,
    stride = 0,
    jumpShot = -1,
  ) {
    camera.aspect = innerWidth / innerHeight;
    const phone = camera.aspect < 0.94;
    const v = p.speed / topSpeed,
      x = p.x;
    let current = 0;
    const rise = p.air > 0 ? 4 * p.air * (1 - p.air) : 0;
    if (jumpShot >= 0) {
      // Sweep past the leading shoulder, keeping the rail and landing in view.
      const a = lerp(1.53, 1.12, jumpShot);
      const radius = phone ? 6.6 : 5.05;
      current = shot(
        7,
        x + radius * Math.sin(a),
        1.28 + 0.72 * jumpShot,
        -radius * Math.cos(a),
        x,
        1.33 + 0.38 * rise,
        -0.12,
        phone ? 66 : 45,
      );
    } else if (film >= 0 && film < 2.32) {
      current = shot(
        1,
        -5.8 + film * 1.83,
        phone ? 29 - film * 3 : 9.4 - film * 1.87,
        phone ? 32 - film * 5 : 19 - film * 2.4,
        0,
        1,
        phone ? -19 : -20,
        phone ? 66 : 55,
      );
    } else if (film >= 0 && film < 3.87) {
      current = shot(
        2,
        -0.91,
        0.27,
        1.37 - (film - 2.32) * 0.71,
        0,
        0.46,
        -0.48,
        phone ? 56 : 44,
      );
    } else if (film >= 0 && film < 5.68) {
      const a = (film - 3.87) * 0.39;
      current = shot(
        3,
        1.02 + a * 0.31,
        2.12 + 0.21 * a,
        -2.76 + a * 0.98,
        0,
        2.05,
        -0.06,
        phone ? 47 : 34,
      );
    } else if (runout >= 0) {
      const t = reduced ? 1 : smoothstep(runout, 0.15, 3.5);
      // Follow the bay through the stripe, then arc past its shoulder into the timing photograph.
      const a = lerp(2.64, phone ? 2.94 : 3.09, t);
      const wide = phone ? 9.45 : 7.1 + 1.55 * t;
      current = shot(
        4,
        x + wide * Math.sin(a),
        lerp(2.3, 1.53, t),
        wide * Math.cos(a),
        x - (phone ? 0 : 2.32 * t),
        phone ? 1.34 - 1.43 * t : 1.34,
        -0.8,
        phone ? 53 : 37,
      );
    } else {
      const turn = reduced ? 0 : p.yaw;
      const pull = reduced ? 0 : v;
      const open = 1 - smoothstep(p.s, 0, 15);
      const slide = film >= 5.68 ? 1 - smoothstep(film, 5.68, 7.35) : 0;
      switch (views[mode]) {
        case "chase":
          current = shot(
            0,
            x - turn * 0.52 + slide * 2.85,
            2.78 +
              0.33 * rise +
              0.3 * open +
              1.56 * slide +
              stride * 0.028 * pull,
            3.12 + pull * 0.12 + 0.58 * open + 4.8 * slide,
            x + turn * 1.28,
            1.22 + 0.15 * rise + 0.14 * pull,
            -6.5 - pull,
            52 + pull * 7 + open * 2,
          );
          break;
        case "saddle": {
          // The eye rides with the head bone. Absorb part of the vertical
          // travel while keeping the camera safely in front of the helmet.
          const eyeX = riderEye?.x ?? x;
          const eyeY = riderEye?.y ?? 2.38;
          const eyeZ = riderEye ? riderEye.z + p.s : -0.32;
          current = shot(
            6,
            eyeX,
            reduced ? 2.29 + 0.49 * rise : lerp(2.18 + 0.57 * rise, eyeY, 0.71),
            eyeZ + 0.161,
            x + turn * 4.45,
            0.105,
            -8.85,
            phone ? 88 : 81,
          );
          break;
        }
        case "terrace":
          current = shot(0, x * 0.45, 10.2, 15.5, x * 0.7, 0, -9, 49);
          break;
        case "shoulder":
          current = shot(
            0,
            x + 0.81,
            2.86,
            1.85,
            x + 0.4 + turn * 2,
            1.28,
            -7.6,
            61 + 3 * pull,
          );
          break;
        case "overhead":
          current = shot(0, x * 0.4, 26, 2, x * 0.4, 0, -5.8, 49);
          break;
      }
      if (phone && current !== 6) {
        fov += 14;
        eye.z += mode === 3 ? 0.8 : 1.92;
        look.z -= 1.25;
      }
      if (mode === 0 && slide) current = 5;
    }
    const jump =
      snap ||
      reduced ||
      cut < 0 ||
      current === 6 ||
      current === 7 ||
      (cut !== current && !(cut === 5 && current === 0));
    const gain = jump ? 1 : 1 - Math.exp(-dt * (current === 4 ? 4 : 7.3));
    offset.lerp(eye, gain);
    at.lerp(look, gain);
    cut = current;
    camera.fov = jump ? fov : damp(camera.fov, fov, 6.5, dt);
    camera.position.copy(offset);
    camera.position.z -= p.s;
    // On the crane move the eye can climb faster than the aim. Limit
    // the angle below the optical axis so the helmet stays in shot.
    let aimY = at.y;
    if (current === 0 && offset.y > 3) {
      const pitch = Math.atan2(offset.y - 2.26, offset.z) - 0.165;
      aimY = Math.min(aimY, offset.y - (offset.z - at.z) * Math.tan(pitch));
    }
    camera.lookAt(at.x, aimY, at.z - p.s);
    camera.near = current === 6 ? 0.135 : 0.14;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  return {
    camera,
    update,
    get following() {
      return cut === 6 || (cut === 0 && (mode === 0 || mode === 3));
    },
    get interior() {
      return cut === 6;
    },
    cycle: () => views[(mode = (mode + 1) % views.length)],
    reset: () => {
      mode = 0;
      cut = -1;
    },
  };
}
