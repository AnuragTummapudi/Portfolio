import * as T from "three";
import { brass, ebony, group, hide, sculpt } from "./sculpt";
import { seeded } from "./terrain";
const skin = 0xc28258,
  boot = 0x38231c;
type Silks = {
  helmet: T.Group;
  jacket: number;
  trim: number;
  breeches: number;
  height: number;
  build: number;
};
// All seat, boot and grip dimensions in the saddle frame, facing -X.
export function createRider(
  body: T.Group,
  neck: T.Group,
  portrait?: T.Group,
  bitPoint: readonly number[] = [-0.69, 0.169, 0.096],
  race?: Silks,
) {
  const olive = race?.jacket ?? 0x575c43,
    cuff = race?.trim ?? 0x33382b,
    cloth = race?.breeches ?? 0x343634;
  const seat = group(body, 0.028, 1.625),
    torso = group(seat),
    head = group(torso, -0.071, 0.691);
  const saddle = sculpt(seat),
    coat = sculpt(torso),
    face = sculpt(head);
  const random = seeded(611);
  if (race) {
    torso.scale.set(1, race.height, race.build);
    head.scale.set(1, 1 / race.height, 1 / race.build);
    head.add(race.helmet);
  }
  pad(saddle);
  saddle.oval(cloth, [0.008, 0.066, 0], [0.171, 0.111, 0.181]);
  coat.skin(
    olive,
    [
      [-0.068, 0.629, 0.072, 0.084],
      [-0.06, 0.584, 0.122, 0.203],
      [-0.051, 0.522, 0.145, 0.213],
      [-0.033, 0.411, 0.154, 0.185],
      [-0.006, 0.26, 0.141, 0.163],
      [0.008, 0.191, 0.155, 0.169],
      [0.014, 0.14, 0.149, 0.186],
      [0.014, 0.115, 0.151, 0.18],
    ],
    0,
    false,
    0.068,
  );
  coat.skin(cuff, [
    [-0.058, 0.671, 0.103, 0.104],
    [-0.053, 0.613, 0.123, 0.127],
    [-0.034, 0.581, 0.137, 0.148],
  ]);
  coat.skin(0x713c22, [
    [-0.056, 0.68, 0.092, 0.099],
    [-0.058, 0.655, 0.094, 0.104],
    [-0.056, 0.63, 0.101, 0.111],
  ]);
  if (!race) coat.oval(olive, [0.064, 0.552, 0], [0.102, 0.093, 0.177], 0.46);
  for (const z of [-0.007, 0.007]) {
    coat.line(
      0x34372c,
      0.006,
      [-0.172, 0.65, z],
      [-0.187, 0.592, z],
      [-0.207, 0.521, z],
      [-0.206, 0.45, z],
      [-0.184, 0.37, z],
      [-0.167, 0.297, z],
      [-0.153, 0.227, z],
      [-0.15, 0.122, z],
    );
  }
  coat.line(
    0x9c8960,
    0.0025,
    [-0.178, 0.652, 0],
    [-0.189, 0.592, 0],
    [-0.209, 0.521, 0],
    [-0.209, 0.45, 0],
    [-0.187, 0.37, 0],
    [-0.171, 0.297, 0],
    [-0.156, 0.227, 0],
    [-0.151, 0.122, 0],
  );
  coat.oval(brass, [-0.212, 0.507, 0], [0.005, 0.014, 0.006]);
  if (!portrait) {
    face.skin(skin, [
      [0, 0.198, 0.039, 0.036],
      [-0.006, 0.16, 0.101, 0.081],
      [-0.012, 0.109, 0.106, 0.085],
      [-0.017, 0.071, 0.103, 0.079],
      [-0.031, 0.022, 0.081, 0.063],
      [-0.067, -0.011, 0.046, 0.043],
      [-0.076, -0.018, 0.021, 0.022],
    ]);
    face.oval(skin, [0.005, -0.013, 0], [0.063, 0.093, 0.062]);
    face.skin(skin, [
      [-0.112, 0.113, 0.008, 0.012],
      [-0.126, 0.069, 0.014, 0.015],
      [-0.125, 0.059, 0.018, 0.023],
      [-0.114, 0.05, 0.008, 0.01],
    ]);
  } else {
    head.add(portrait);
    for (const d of [-1, 1]) {
      face.line(
        0x463328,
        0.0026,
        [-0.103, 0.119, 0.017 * d],
        [-0.098, 0.124, 0.034 * d],
        [-0.08, 0.117, 0.056 * d],
      );
      face.oval(0xd5b79b, [-0.076, 0.1, 0.033 * d], [0.004, 0.005, 0.013]);
      face.oval(0x34241a, [-0.08, 0.1, 0.033 * d], [0.002, 0.005, 0.0053]);
      face.oval(0x17130f, [-0.081, 0.1, 0.033 * d], [0.002, 0.0034, 0.0035]);
      face.oval(0xf7dfbd, [-0.083, 0.102, 0.031 * d], [0.0009, 0.001, 0.001]);
      face.line(
        0x482d22,
        0.0016,
        [-0.081, 0.1, 0.019 * d],
        [-0.081, 0.105, 0.033 * d],
        [-0.076, 0.101, 0.047 * d],
      );
      face.line(
        0x955a42,
        0.0014,
        [-0.081, 0.099, 0.019 * d],
        [-0.081, 0.095, 0.033 * d],
        [-0.076, 0.1, 0.047 * d],
      );
    }
  }
  // Close crop on the sides, swept locks and finer flyaways along the crown.
  face.skin(0x211a18, [
    [0.016, 0.227, 0.023, 0.023],
    [0.015, 0.214, 0.068, 0.061],
    [0.006, 0.186, 0.093, 0.077],
    [0.012, 0.153, 0.105, 0.085],
    [0.031, 0.129, 0.083, 0.087],
    [0.061, 0.096, 0.06, 0.079],
    [0.069, 0.059, 0.043, 0.068],
    [0.063, 0.032, 0.03, 0.055],
  ]);
  for (let i = 0; !race && i < 180; i++) {
    const u = 2 * random() - 1,
      z = 0.077 * u,
      k = u * u,
      h = 0.018 * random(),
      r = i < 70 ? 0.004 : 0.00145;
    face.line(
      i % 6 ? 0x281d18 : 0x45332b,
      r,
      [
        -0.082 + 0.053 * k + random() * 0.006,
        0.154 - 0.016 * k + random() * 0.014,
        z,
      ],
      [-0.083 + 0.057 * k + random() * 0.014, 0.19 - 0.041 * k + h, z + 0.008],
      [-0.026 + 0.035 * k, 0.217 - 0.05 * k + h, z + 0.012],
      [0.062, 0.21 - 0.047 * k + h, z * 0.94],
      [0.104, 0.151 - 0.026 * k + h, z * 0.71],
    );
  }
  for (const d of [-1, 1]) {
    for (let k = 0; k < (race ? 4 : 28); k++) {
      const t = k / 28;
      face.line(
        k % 4 ? 0x2d201c : 0x422b20,
        0.0019,
        [-0.064 + t * 0.086, 0.16 - random() * 0.01, 0.065 * d],
        [-0.055 + t * 0.066, 0.134, 0.078 * d],
        [-0.036 + t * 0.031, 0.105 + random() * 0.018, 0.081 * d],
        [-0.028 + t * 0.022, 0.079 + random() * 0.025, 0.076 * d],
      );
    }
    coat.line(
      0x3f4434,
      0.004,
      [-0.2, 0.469, 0.026 * d],
      [-0.186, 0.47, 0.093 * d],
      [-0.139, 0.487, 0.164 * d],
      [-0.062, 0.498, 0.208 * d],
    );
    coat.line(
      0x817d63,
      0.0015,
      [-0.201, 0.465, 0.026 * d],
      [-0.185, 0.466, 0.093 * d],
      [-0.137, 0.483, 0.164 * d],
      [-0.062, 0.494, 0.208 * d],
    );
    coat.line(
      0x353929,
      0.004,
      [-0.168, 0.391, 0.105 * d],
      [-0.167, 0.421, 0.126 * d],
      [-0.155, 0.455, 0.14 * d],
    );
    coat.oval(brass, [-0.168, 0.395, 0.11 * d], [0.003, 0.01, 0.003], 0.28);
    coat.line(
      cuff,
      0.004,
      [-0.163, 0.56, 0.119 * d],
      [-0.1, 0.565, 0.19 * d],
      [0.018, 0.546, 0.197 * d],
      [0.074, 0.518, 0.155 * d],
    );
    coat.line(
      0x383e30,
      0.004,
      [-0.144, 0.263, 0.052 * d],
      [-0.126, 0.305, 0.101 * d],
      [-0.103, 0.348, 0.154 * d],
    );
    coat.line(
      0x92907a,
      0.0017,
      [-0.144, 0.268, 0.052 * d],
      [-0.126, 0.31, 0.101 * d],
      [-0.103, 0.353, 0.154 * d],
    );
    coat.line(
      cuff,
      0.006,
      [-0.139, 0.123, 0.027 * d],
      [-0.112, 0.13, 0.133 * d],
      [0.018, 0.126, 0.189 * d],
      [0.137, 0.132, 0.118 * d],
    );
  }
  if (!race) coat.skin(
    0x494e38,
    [
      [0.077, 0.62, 0.036, 0.106],
      [0.099, 0.585, 0.082, 0.172],
      [0.12, 0.524, 0.086, 0.196],
      [0.133, 0.46, 0.052, 0.137],
      [0.139, 0.427, 0.013, 0.053],
    ],
    0,
    false,
    0.069,
  );
  if (!portrait)
    face.line(
      0x63352c,
      0.003,
      [-0.109, 0.027, -0.027],
      [-0.118, 0.028, 0],
      [-0.109, 0.027, 0.027],
    );
  const hands: T.Group[] = [],
    reins: T.Mesh[] = [],
    elbows: T.Group[] = [],
    arms: T.Group[] = [];
  for (const d of [-1, 1]) {
    if (!portrait) {
      face.oval(skin, [0.009, 0.079, d * 0.081], [0.017, 0.031, 0.013], 0.2);
      face.oval(ebony, [-0.105, 0.092, d * 0.037], [0.008, 0.005, 0.014]);
      face.line(
        ebony,
        0.005,
        [-0.114, 0.11, d * 0.018],
        [-0.11, 0.116, d * 0.04],
        [-0.09, 0.109, d * 0.062],
      );
      face.line(
        0x472d23,
        0.009,
        [-0.004, 0.094, d * 0.08],
        [-0.028, 0.025, d * 0.062],
        [-0.079, -0.007, d * 0.047],
        [-0.105, -0.005, 0],
      );
    }
    leathers(saddle, d, race?.jacket);
    saddle.skin(
      cloth,
      [
        [0.016, 0.153, 0.085, 0.061, 0.11],
        [-0.018, 0.071, 0.143, 0.101, 0.181],
        [-0.139, -0.055, 0.148, 0.096, 0.267],
        [-0.218, -0.166, 0.112, 0.091, 0.338],
        [-0.242, -0.257, 0.085, 0.077, 0.377],
        [-0.218, -0.316, 0.071, 0.069, 0.389],
        [-0.152, -0.409, 0.079, 0.061, 0.408],
        [-0.09, -0.523, 0.053, 0.046, 0.416],
      ].map(([x, y, r, w, z]) => [x, y, r, w, z * d]),
      0,
      false,
      0.048,
    );
    saddle.skin(
      boot,
      [
        [-0.159, -0.383, 0.082, 0.072],
        [-0.142, -0.416, 0.083, 0.073],
        [-0.094, -0.492, 0.063, 0.06],
        [-0.052, -0.597, 0.049, 0.047],
        [-0.06, -0.664, 0.064, 0.049],
      ],
      d * 0.42,
      false,
      0.023,
    );
    saddle.skin(
      boot,
      [
        [-0.243, -0.662, 0.013, 0.021],
        [-0.216, -0.662, 0.032, 0.052],
        [-0.152, -0.66, 0.041, 0.056],
        [-0.063, -0.636, 0.064, 0.05],
        [0.002, -0.657, 0.043, 0.047],
        [0.013, -0.673, 0.023, 0.043],
      ],
      d * 0.42,
      true,
    );
    saddle.oval(ebony, [-0.112, -0.699, d * 0.42], [0.132, 0.014, 0.054]);
    const arm = group(seat),
      elbow = group(seat),
      hand = group(seat);
    arms.push(arm);
    elbows.push(elbow);
    hands.push(hand);
    const upper = sculpt(arm),
      lower = sculpt(elbow),
      glove = sculpt(hand);
    upper.skin(
      olive,
      [
        [0, 0.065, 0.023, 0.021],
        [0, 0.018, 0.084, 0.074],
        [0, -0.094, 0.083, 0.079],
        [0, -0.213, 0.071, 0.072],
        [0, -0.307, 0.071, 0.062],
        [0, -0.346, 0.051, 0.045],
      ],
      0,
      false,
      0.095,
    );
    upper.line(
      cuff,
      0.003,
      [-0.042, 0.034, d * 0.048],
      [-0.014, 0.004, d * 0.079],
      [0.016, -0.039, d * 0.077],
      [0.061, -0.083, d * 0.049],
    );
    upper.line(
      cuff,
      0.003,
      [0.061, -0.083, d * 0.049],
      [0.074, -0.15, d * 0.029],
      [0.064, -0.231, d * 0.035],
      [0.066, -0.299, d * 0.027],
    );
    for (let k = 0; k < 3; k++) {
      const y = -0.251 - k * 0.023;
      upper.line(
        0x424937,
        0.004,
        [0.057, y, d * 0.033],
        [0.024, y - 0.01, d * 0.062],
        [-0.027, y + 0.013, d * 0.059],
        [-0.056, y + 0.007, d * 0.023],
      );
    }
    upper.line(
      0x8d876c,
      0.0016,
      [-0.049, -0.174, d * 0.061],
      [0, -0.18, d * 0.078],
      [0.044, -0.175, d * 0.063],
    );
    upper.oval(cuff, [0, -0.145, d * 0.068], [0.049, 0.054, 0.013]);
    upper.oval(race?.jacket ?? 0xca803f, [0, -0.15, d * 0.079], [0.03, 0.008, 0.004]);
    if (race) {
      for (const y of [-0.07, -0.105])
        upper.skin(cuff, [[0, y, .093, .089], [0, y - .018, .093, .089]]);
    }
    lower.skin(
      olive,
      [
        [0, 0.049, 0.035, 0.038],
        [0, 0.005, 0.075, 0.068],
        [0, -0.093, 0.071, 0.069],
        [0, -0.196, 0.055, 0.054],
        [0, -0.258, 0.054, 0.052],
      ],
      0,
      false,
      0.07,
    );
    lower.skin(cuff, [
      [0, -0.231, 0.055, 0.054],
      [0, -0.282, 0.046, 0.045],
    ]);
    glove.oval(boot, [0.006, 0, 0], [0.057, 0.049, 0.037], 0.51);
    for (let j = 0; j < 4; j++)
      glove.oval(
        hide,
        [-0.035, 0.026 - j * 0.018, 0],
        [0.022 - j * 0.001, 0.013, 0.031],
        0.39 - j * 0.072,
      );
    glove.oval(boot, [-0.002, 0.034, d * 0.021], [0.041, 0.016, 0.018], 0.28);
    upper.finish();
    lower.finish();
    glove.finish();
    const rein = new T.Mesh(
      new T.PlaneGeometry(1, 1, 16, 1),
      new T.MeshStandardMaterial({
        color: hide,
        roughness: 0.7,
        side: T.DoubleSide,
      }),
    );
    rein.frustumCulled = false;
    seat.add(rein);
    reins.push(rein);
  }
  saddle.finish();
  coat.finish();
  face.finish();
  const down = new T.Vector3(0, -1, 0),
    v = new T.Vector3();
  function aim(g: T.Group, start: T.Vector3, end: T.Vector3, len: number) {
    g.position.copy(start);
    v.subVectors(end, start);
    g.scale.y = v.length() / len;
    g.quaternion.setFromUnitVectors(down, v.normalize());
  }
  const start = new T.Vector3(),
    elbow = new T.Vector3(),
    bit = new T.Vector3();
  return (t: number, lean: number, beat: number, turn: number) => {
    torso.rotation.z = lean + 0.008 * Math.sin(t * 1.24) - beat * 0.032;
    torso.rotation.x = 0.022 * turn;
    head.rotation.set(
      0.02 * Math.sin(0.62 * t),
      turn * 0.24 + 0.058 * Math.sin(0.64 * t) * Math.sin(0.31 * t),
      -0.5 * lean + 0.035 * Math.sin(0.87 * t),
    );
    torso.updateMatrix();
    neck.updateMatrix();
    hands.forEach((hand, i) => {
      const d = i ? 1 : -1;
      start.set(-0.058, 0.54, 0.212 * d).applyMatrix4(torso.matrix);
      const grip = hand.position.set(
        -0.43 - lean * 0.24,
        0.207 + 0.012 * Math.sin(t * 1.23) + beat * 0.017,
        d * 0.147,
      );
      elbow.set(-0.148 - lean * 0.46, 0.218 + beat * 0.011, d * 0.246);
      aim(arms[i], start, elbow, 0.313);
      aim(elbows[i], elbow, grip, 0.297);
      bit
        .set(bitPoint[0], bitPoint[1], bitPoint[2] * d)
        .applyMatrix4(neck.matrix)
        .sub(seat.position);
      const pos = reins[i].geometry.attributes.position;
      for (let j = 0; j <= 16; j++) {
        const u = j / 16;
        v.lerpVectors(bit, grip, u);
        v.y -= Math.sin(u * Math.PI) * (0.055 + beat * 0.013);
        v.z +=
          d *
          (0.092 + 0.006 * Math.sin(t * 2.6 + u * 3)) *
          Math.sin(u * Math.PI);
        pos.setXYZ(j, v.x, v.y + 0.008, v.z);
        pos.setXYZ(j + 17, v.x, v.y - 0.008, v.z);
      }
      pos.needsUpdate = true;
      reins[i].geometry.computeVertexNormals();
    });
  };
}

// Both rigs share one saddle frame and the same stirrup geometry.
type Tack = ReturnType<typeof sculpt>;
function pad(saddle: Tack) {
  saddle.skin(
    hide,
    [
      [-0.376, -0.005, 0.016, 0.145],
      [-0.325, 0.031, 0.048, 0.211],
      [-0.196, -0.016, 0.048, 0.224],
      [0.034, -0.049, 0.061, 0.248],
      [0.176, -0.009, 0.059, 0.226],
      [0.251, 0.045, 0.048, 0.208],
      [0.272, 0.058, 0.015, 0.174],
    ],
    0,
    true,
  );
}

function leathers(saddle: Tack, d: number, blanket = 0x843d25) {
  // Blanket, russet edging and saddle skirts.
  saddle.skin(
    blanket,
    [
      [-0.018, -0.032, 0.344, 0.046, 0.176],
      [-0.006, -0.133, 0.381, 0.049, 0.272],
      [0.002, -0.24, 0.365, 0.038, 0.324],
      [0.025, -0.347, 0.32, 0.035, 0.362],
      [0.052, -0.375, 0.286, 0.017, 0.365],
    ].map(([x, y, r, w, z]) => [x, y, r, w, z * d]),
  );
  saddle.line(
    0xd7b07a,
    0.005,
    [0.344, -0.083, 0.245 * d],
    [0.368, -0.222, 0.34 * d],
    [0.315, -0.339, 0.391 * d],
    [0.028, -0.355, 0.401 * d],
    [-0.224, -0.33, 0.39 * d],
  );
  saddle.oval(hide, [-0.132, -0.226, d * 0.312], [0.188, 0.216, 0.054], -0.32);
  saddle.line(
    hide,
    0.029,
    [-0.258, -0.153, d * 0.29],
    [-0.251, -0.426, d * 0.355],
    [-0.249, -0.603, d * 0.286],
    [-0.245, -0.695, 0],
  );
  saddle.line(
    hide,
    0.021,
    [-0.16, -0.216, d * 0.383],
    [-0.166, -0.419, d * 0.45],
    [-0.122, -0.54, d * 0.465],
  );
  saddle.line(
    brass,
    0.01,
    [-0.122, -0.54, d * 0.465],
    [-0.129, -0.614, d * 0.491],
    [-0.14, -0.716, d * 0.487],
    [-0.14, -0.719, d * 0.359],
    [-0.125, -0.55, d * 0.359],
    [-0.122, -0.54, d * 0.465],
  );
}

export function fitSaddle(body: T.Group) {
  const seat = group(body, 0.028, 1.625);
  const tack = sculpt(seat);
  pad(tack);
  for (const d of [-1, 1]) leathers(tack, d);
  tack.finish();
  return seat;
}
