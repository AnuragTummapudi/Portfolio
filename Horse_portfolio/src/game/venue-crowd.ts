import * as T from "three";
import { seeded } from "../scripts/terrain";

// Low-poly seated and standing bodies, animated in stand space. Arm pivots, skin,
// cloth and hair stay separate in the shader even though the crowd is one draw.
function spectator(seated: boolean, distant = false) {
  const xyz: number[] = [],
    role: number[] = [],
    joint: number[] = [],
    idx: number[] = [];
  function tube(points: number[][], zone: number, arm = 0, n = 5) {
    let start = role.length;
    for (const [x, y, z, width, depth] of points) {
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n;
        xyz.push(x + width * Math.sin(a), y, z + depth * Math.cos(a));
        role.push(zone);
        joint.push(arm);
      }
    }
    for (let j = 0; j < points.length - 1; j++) {
      for (let i = 0; i < n; i++) {
        const a = start + i,
          b = start + ((i + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
      start += n;
    }
    for (let i = 1; i < n - 1; i++) idx.push(start, start + i, start + i + 1);
  }
  const y = seated ? 0.41 : 0.87;
  if (distant) {
    tube(
      [
        [0, 0.05, seated ? 0.28 : 0, 0.137, 0.097],
        [0, y + 0.02, 0, 0.193, 0.109],
      ],
      3,
      0,
      3,
    );
    tube(
      [
        [0, y - 0.045, 0, 0.211, 0.166],
        [0, y + 0.552, 0.051, 0.283, 0.168],
      ],
      0,
      0,
      4,
    );
    tube(
      [
        [0, y + 0.54, 0.062, 0.121, 0.112],
        [0, y + 0.83, 0.056, 0.116, 0.109],
      ],
      1,
      0,
      3,
    );
  } else {
    tube(
      [
        [0, y - 0.05, 0, 0.164, 0.134],
        [0, y + 0.36, 0.032, 0.233, 0.147],
        [0, y + 0.53, 0.042, 0.225, 0.119],
        [0, y + 0.605, 0.04, 0.083, 0.093],
      ],
      0,
    );
    tube(
      [
        [0, y + 0.53, 0.05, 0.07, 0.075],
        [0, y + 0.67, 0.07, 0.108, 0.12],
        [0, y + 0.81, 0.054, 0.111, 0.112],
      ],
      1,
    );
    tube(
      [
        [0, y + 0.78, 0.037, 0.117, 0.129],
        [0, y + 0.86, 0.032, 0.109, 0.111],
        [0, y + 0.89, 0.021, 0.065, 0.067],
      ],
      2,
    );
    for (const side of [-1, 1]) {
      const x = side * 0.102,
        z = seated ? 0.38 : side * 0.071;
      tube(
        [
          [x, 0.035, z, 0.063, 0.084],
          [x, 0.415, z, 0.078, 0.091],
          [x, y + 0.068, 0.006, 0.099, 0.107],
        ],
        3,
        0,
        4,
      );
      tube(
        [
          [x * 1.93, y + 0.19, 0.162, 0.06, 0.061],
          [x * 2.26, y + 0.259, 0.08, 0.078, 0.073],
          [x * 1.99, y + 0.502, 0.04, 0.089, 0.1],
        ],
        0,
        side,
        4,
      );
      tube(
        [
          [x * 1.98, y + 0.204, 0.136, 0.058, 0.069],
          [x * 1.4, y + 0.313, 0.347, 0.049, 0.048],
          [x * 1.36, y + 0.386, 0.38, 0.042, 0.056],
        ],
        1,
        side,
        4,
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("zone", new T.Float32BufferAttribute(role, 1));
  geo.setAttribute("arm", new T.Float32BufferAttribute(joint, 1));
  geo.computeVertexNormals();
  return geo;
}
export function crowd(
  root: T.Group,
  stands: T.Matrix4[],
  clock: { value: number },
  low: boolean,
) {
  const rand = seeded(124);
  const volume = { value: 0 },
    track = { value: 0 },
    detail = { value: 1 };
  const cloth = [
    0x34434f, 0x313f30, 0xeb9c5c, 0x467d84, 0xb52c1d, 0x657181, 0x6c5044,
    0xffdd9a, 0xcdc3a5, 0x3b3335, 0x252f35, 0xe4dec8, 0x685777, 0x9e4347,
    0x939459,
  ];
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { clock, volume, track, detail });
    sh.vertexShader =
      `uniform float clock, volume, track, detail; attribute float zone, arm;\n` +
      sh.vertexShader
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
   vec3 loc=instanceMatrix[3].xyz;
   float seed=fract(loc.x*.725+loc.z*.4521+loc.y*5.942);
   float phase=seed*98.;
   if (zone>.5) vColor.rgb=zone<1.5? mix(vec3(.21,.085,.053),vec3(.94,.61,.397),fract(phase)) : (zone<2.5?mix(vec3(.028,.016,.008),vec3(.65,.42,.14),pow(fract(phase*2.9),5.)):vec3(.04,.043,.044));
   float underRoof=clamp((abs(loc.x)-34.)/2.,0.,1.);
   vColor.rgb*=1.-underRoof*(.43+.17*smoothstep(.3,3.8,loc.y));
   vColor.rgb*=.48+.52*smoothstep(0.,.9,position.y);`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
   float nearSeat=1.-smoothstep(50.,105.+65.*detail,abs(loc.z+track));
   if(nearSeat>0.){
     float excitement=max(volume*.88,1.-smoothstep(0.,46.,abs(loc.z+track)));
     float t=clock*(.77+seed*.73)+phase;
     float rise=smoothstep(.42,1.16,excitement+.47*sin(t*.94+seed)) * nearSeat;
     if(arm!=0.){
       float lift=clamp(rise*1.51+sin(t*4.3+arm)*.21,0.,1.);
       float clap=sin(t*15.)*.5+.5;
       vec2 pivot=vec2(mix(1.36,.90,step(.7,loc.y)),.048);
       float a=-lift*2.52;
       transformed.yz=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*(position.yz-pivot);
       transformed.x+=arm*smoothstep(.085,.32,position.z)*mix(-.087*clap,.075*sin(t*5.),lift);
     }
     transformed.x+=position.y*sin(t*1.44)*.048;
     transformed.y+=rise*.107*abs(sin(t*5.75));
   }`,
        );
  };
  const groups = [[] as T.Matrix4[], [] as T.Matrix4[]];
  const point = new T.Object3D();
  function person(
    which: number,
    base: T.Matrix4,
    x: number,
    y: number,
    z: number,
  ) {
    point.position.set(x, y, z);
    point.rotation.y = rand() * 0.93 - 0.465;
    point.scale.set(
      0.8 + rand() * 0.38,
      0.85 + rand() * 0.23,
      0.8 + rand() * 0.25,
    );
    point.updateMatrix();
    groups[which].push(new T.Matrix4().multiplyMatrices(base, point.matrix));
  }
  for (const stand of stands) {
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 16; col++) {
        if (rand() < (low ? 0.27 : 0.12)) continue;
        person(
          0,
          stand,
          (col - 7.5) * 0.64 + rand() * 0.06,
          0.961 + 0.43 * row,
          -0.62 - 0.93 * row,
        );
      }
    for (let i = 0; i < 18; i++)
      if (rand() > 0.13)
        person(1, stand, (i - 8.5) * 0.645, 0, 1.36 + rand() * 0.52);
  }
  // Refill two shared buffers only when a new section of bleachers comes into range.
  // More than 100 metres away, a coat, legs and face carry the same colour, pose and scale.
  const sections = groups.map((points, i) => {
    const colors = points.map(() =>
      new T.Color(cloth[Math.floor(rand() * cloth.length)]).multiplyScalar(
        0.68 + rand() * 0.43,
      ),
    );
    function pool(far: boolean) {
      const batch = new T.InstancedMesh(
        spectator(i === 0, far),
        mat,
        points.length,
      );
      batch.name = (i ? "Rail crowd" : "Grandstand") + (far ? " distant" : "");
      batch.frustumCulled = false;
      root.add(batch);
      return batch;
    }
    const close = pool(false),
      far = pool(true);
    return (center: number, simple: boolean) => {
      close.count = far.count = 0;
      for (let j = 0; j < points.length; j++) {
        const m = points[j],
          distance = -m.elements[14] - center;
        if (distance < -84) continue;
        const batch = distance > (simple ? 64 : 103) ? far : close;
        batch.setMatrixAt(batch.count, m);
        batch.setColorAt(batch.count++, colors[j]);
      }
      for (const b of [close, far]) {
        if (!b.count) continue;
        b.instanceColor!.needsUpdate = b.instanceMatrix.needsUpdate = true;
      }
    };
  });
  let active = NaN;
  return (s: number, excitement: number, low: boolean) => {
    const center = Math.round(s / 16) * 16;
    if (active !== center || detail.value !== Number(!low)) {
      for (const fill of sections) fill(center, low);
      active = center;
    }
    volume.value = excitement;
    track.value = s;
    detail.value = low ? 0 : 1;
  };
}
