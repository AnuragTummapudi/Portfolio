import * as T from "three";
import { bay, brass, ebony, group, hide, sculpt } from "./sculpt";
import { seeded } from "./terrain";
const black = 0x301911;
export function createHorse() {
  const body = new T.Group(),
    neck = group(body, -0.51, 1.34),
    tail = group(body, 0.84, 1.44);
  const ears: T.Group[] = [],
    rand = seeded(842);
  const barrel = group(body),
    trunk = sculpt(barrel),
    head = sculpt(neck),
    hair = sculpt(tail);
  trunk.skin(
    bay,
    [
      [-0.973, 1.955, 0.017, 0.06],
      [-0.932, 1.887, 0.039, 0.11],
      [-0.842, 1.765, 0.089, 0.143],
      [-0.736, 1.612, 0.137, 0.179],
      [-0.648, 1.482, 0.209, 0.216],
      [-0.584, 1.367, 0.288, 0.266],
      [-0.516, 1.307, 0.343, 0.308],
      [-0.366, 1.284, 0.346, 0.327],
      [-0.07, 1.234, 0.335, 0.364],
      [0.15, 1.218, 0.349, 0.36],
      [0.39, 1.26, 0.324, 0.309],
      [0.59, 1.29, 0.342, 0.317],
      [0.765, 1.28, 0.29, 0.274],
      [0.89, 1.26, 0.185, 0.183],
      [0.924, 1.25, 0.03, 0.04],
    ],
    0,
    true,
    0,
    [
      0.046, 0.127, 0.171, 0.177, 0.164, 0.162, 0.125, 0.054, 0, 0, 0, 0, 0, 0,
      0,
    ],
  );
  head.skin(bay, [
    [-0.474, 0.631, 0.055, 0.078],
    [-0.491, 0.598, 0.127, 0.107],
    [-0.523, 0.522, 0.152, 0.124],
    [-0.55, 0.447, 0.181, 0.139],
    [-0.598, 0.376, 0.162, 0.115],
    [-0.656, 0.291, 0.104, 0.087],
    [-0.704, 0.216, 0.09, 0.083],
    [-0.735, 0.151, 0.056, 0.067],
  ]);
  head.skin(black, [
    [-0.708, 0.235, 0.088, 0.084],
    [-0.738, 0.186, 0.098, 0.089],
    [-0.751, 0.149, 0.098, 0.084],
    [-0.751, 0.119, 0.086, 0.077],
    [-0.747, 0.092, 0.054, 0.054],
    [-0.749, 0.088, 0.02, 0.022],
  ]);
  head.line(
    0xe4c7a1,
    0.012,
    [-0.607, 0.559, 0],
    [-0.644, 0.492, 0.006],
    [-0.702, 0.407, 0.004],
    [-0.74, 0.324, 0],
  );
  for (const d of [-1, 1]) {
    const ear = group(neck, -0.426, 0.578, d * 0.069);
    ears.push(ear);
    const e = sculpt(ear);
    e.skin(black, [
      [0.004, 0.19, 0.002, 0.002],
      [-0.009, 0.14, 0.033, 0.019],
      [-0.006, 0.078, 0.043, 0.029],
      [0, 0.008, 0.03, 0.026],
    ]);
    e.oval(0x713f30, [-0.029, 0.108, 0], [0.015, 0.057, 0.018], 0.18);
    e.finish();

    head.oval(black, [-0.59, 0.491, 0.114 * d], [0.032, 0.019, 0.011], 0.28);
    head.oval(0x120e0d, [-0.596, 0.491, 0.121 * d], [0.019, 0.014, 0.009]);
    head.oval(0xe1cfad, [-0.604, 0.496, 0.129 * d], [0.003, 0.002, 0.002]);
    head.oval(
      0x120e0d,
      [-0.805, 0.177, 0.064 * d],
      [0.024, 0.012, 0.01],
      -0.59,
    );
    head.line(
      ebony,
      0.004,
      [-0.842, 0.133, 0.017 * d],
      [-0.806, 0.126, 0.066 * d],
      [-0.729, 0.144, 0.085 * d],
      [-0.681, 0.168, 0.078 * d],
    );
    head.line(
      hide,
      0.013,
      [-0.411, 0.604, 0.088 * d],
      [-0.499, 0.527, 0.133 * d],
      [-0.622, 0.33, 0.118 * d],
      [-0.69, 0.169, 0.092 * d],
    );
    head.line(
      hide,
      0.013,
      [-0.573, 0.246, 0.015 * d],
      [-0.659, 0.256, 0.097 * d],
      [-0.742, 0.276, 0.073 * d],
      [-0.777, 0.286, 0],
    );
    head.line(
      hide,
      0.012,
      [-0.438, 0.584, 0.113 * d],
      [-0.543, 0.584, 0.12 * d],
      [-0.607, 0.558, 0],
    );
    head.oval(brass, [-0.529, 0.487, 0.134 * d], [0.013, 0.014, 0.006]);
    head.line(
      brass,
      0.005,
      [-0.69, 0.196, 0.096 * d],
      [-0.717, 0.169, 0.096 * d],
      [-0.69, 0.142, 0.096 * d],
      [-0.663, 0.169, 0.096 * d],
      [-0.69, 0.196, 0.096 * d],
    );
  }
  // Hair follows the crest in overlapping tapered locks.
  for (let i = 0; i < 54; i++) {
    const t = i / 54,
      x = -0.404 + 0.659 * t,
      y = 0.661 - 0.281 * t - 0.199 * t * t,
      d = i % 4 ? -1 : 1;
    const length = 0.156 + 0.119 * rand();
    head.skin(i % 5 ? ebony : 0x372625, [
      [x, y, 0.021, 0.026],
      [x + 0.026, y - 0.035, 0.038, 0.098],
      [x + 0.048, y - length * 0.7, 0.029, 0.044, d * (0.11 + t * 0.131)],
      [
        x + 0.06 + rand() * 0.046,
        y - length,
        0.001,
        0.003,
        d * (0.149 + t * 0.154),
      ],
    ]);
  }
  for (let i = 0; i < 14; i++) {
    const z = (rand() - 0.5) * 0.115;
    head.skin(
      ebony,
      [
        [-0.43, 0.654, 0.012, 0.009],
        [-0.54, 0.624, 0.061, 0.022],
        [-0.62, 0.564, 0.021, 0.014],
        [-0.644, 0.51 + rand() * 0.053, 0.002, 0.002],
      ],
      z,
    );
  }
  for (let i = 0; i < 32; i++) {
    const x = rand() * 0.104,
      z = (rand() - 0.5) * 0.138;
    hair.skin(
      i % 5 ? ebony : 0x3b2621,
      [
        [0, 0.064, 0.013, 0.012],
        [0.083 + x * 0.48, -0.095, 0.048, 0.028],
        [0.102 + x, -0.39, 0.043, 0.035],
        [0.131 + x, -0.694, 0.045, 0.029],
        [0.196 + x * 1.38, -0.935 - rand() * 0.21, 0.002, 0.002],
      ],
      z,
    );
  }
  trunk.finish();
  // One skin across the withers. Feather neck rotation into the fixed barrel.
  const surface = (barrel.children[0] as T.Mesh).geometry;
  const pos = surface.attributes.position,
    rest = pos.clone(),
    point = new T.Vector3(),
    rotated = new T.Vector3();
  function flex() {
    for (let i = 0; i < rest.count; i++) {
      point.fromBufferAttribute(rest, i);
      const weight = T.MathUtils.smoothstep(
        point.y - 0.38 * point.x,
        1.58,
        2.01,
      );
      if (!weight) continue;
      rotated
        .copy(point)
        .sub(neck.position)
        .applyQuaternion(neck.quaternion)
        .add(neck.position);
      point.lerp(rotated, weight);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    pos.needsUpdate = true;
    surface.computeVertexNormals();
  }
  head.finish();
  hair.finish();
  return { body, neck, ears, tail, flex };
}
