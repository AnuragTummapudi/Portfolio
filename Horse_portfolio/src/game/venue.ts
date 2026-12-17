import type { RaceFile } from "./assets";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { gates, finish, pitch, hurdles } from "./course";
import { seeded } from "../scripts/terrain";
import { ground } from "./venue-ground";
import { crowd } from "./venue-crowd";

const pi = Math.PI;
const up = new T.Vector3(0, 1, 0);
const cream = 0xffefc9,
  signal = 0xcf351d,
  spruce = 0x223e38;
const pose = (
  x: number,
  y: number,
  z: number,
  yaw = 0,
  sx = 1,
  sy = 1,
  sz = 1,
) =>
  new T.Matrix4()
    .makeRotationY(yaw)
    .scale(new T.Vector3(sx, sy, sz))
    .setPosition(x, y, z);
const at = (m: T.Matrix4, x: number, y: number, z: number) =>
  new T.Vector3(x, y, z).applyMatrix4(m);

function paint(words: string, background: number, ink: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const g = canvas.getContext("2d")!;
  g.fillStyle = new T.Color(background).getStyle();
  g.fillRect(0, 0, 1024, 192);
  g.fillStyle = new T.Color(ink).getStyle();
  g.fillRect(0, 10, 1024, 4);
  g.fillRect(0, 178, 1024, 4);
  g.font = "bold 115px Georgia, serif";
  g.textAlign = "center";
  g.fillText(words.toLocaleUpperCase(), 512, 137, 941);
  const inkMap = new T.CanvasTexture(canvas);
  inkMap.anisotropy = 4;
  inkMap.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map: inkMap, side: T.DoubleSide });
}

// Small working analog clock on the far marshal’s cabin. Its hands follow
// local time and the dial needs no texture uploads between frames.
function marshalClock(root: T.Group) {
  const clock = new T.Group();
  clock.position.set(0, 5.97, -finish - 50.13);
  const ink = new T.MeshBasicMaterial({ color: spruce });
  clock.add(
    new T.Mesh(
      new T.CircleGeometry(1.09, 36),
      new T.MeshBasicMaterial({ color: cream }),
    ),
  );
  const border = new T.Mesh(new T.RingGeometry(1.024, 1.12, 36), ink);
  border.position.z = 0.015;
  clock.add(border);
  const ticks = new T.InstancedMesh(new T.PlaneGeometry(0.039, 0.132), ink, 12);
  for (let i = 0; i < 12; i++) {
    const rad = (i * Math.PI) / 6;
    ticks.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationZ(rad)
        .setPosition(-0.88 * Math.sin(rad), 0.88 * Math.cos(rad), 0.025),
    );
  }
  clock.add(ticks);
  function hand(size: number) {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.08, size).translate(0, size * 0.4, 0.051),
      ink,
    );
    clock.add(m);
    return m;
  }
  const hour = hand(0.67),
    minute = hand(0.87);
  root.add(clock);
  let last = -Infinity;
  return function update(time: number) {
    if (Math.abs(time - last) < 5) return;
    const now = new Date();
    minute.rotation.z =
      (-(now.getMinutes() + now.getSeconds() / 60) * Math.PI) / 30;
    hour.rotation.z = (-now.getHours() * Math.PI) / 6 + minute.rotation.z / 12;
    last = time;
  };
}

function pennants(clock: { value: number }) {
  const geo = new T.PlaneGeometry(1, 1, 15, 5);
  geo.translate(0.5, -0.5, 0);
  const cloth = new T.MeshLambertMaterial({ side: T.DoubleSide });
  cloth.onBeforeCompile = (sh) => {
    sh.uniforms.clock = clock;
    sh.vertexShader =
      "uniform float clock; varying float fold; varying vec2 weave;\n" +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    float u=position.x;
    float seed=dot(instanceMatrix[3].xz,vec2(.36,.63));
    float w=clock*6.65+seed-11.*u+position.y*1.74;
    transformed.z+=u*(.234*sin(w)+.047*cos(2.41*w))+.1*sin(seed+clock)*u;
    transformed.y+=u*(.092*cos(w)+.14*sin(seed+clock*2.18)-.084);
    transformed.x-=.088*u*abs(sin(w+seed));
    weave=position.xy;
    fold=.73+.22*sin(w)+.045*sin(w*2.2)+.15*position.y;
  `,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   if(diffuseColor.r>1.18){
    float stripe=abs(weave.x-.62+abs(weave.y+.50)*.68);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.88,.62),1.-smoothstep(.083,.1,stripe));
   }
   diffuseColor.rgb*=fold;
  `,
      )
      .replace(
        "#define LAMBERT",
        "#define LAMBERT\nvarying float fold; varying vec2 weave;",
      );
  };
  return { geo, cloth };
}

export async function venue(
  root: T.Group,
  low: boolean,
  copy: Record<string, string>,
  trailGrass?: T.Texture,
  file?: RaceFile,
) {
  const clock = { value: 0 };
  const rand = seeded(2557);
  const textures = new T.TextureLoader();
  const loader = new GLTFLoader();
  async function surface() {
    if (!file) return textures.loadAsync("/race/venue-ground.webp");
    const url = URL.createObjectURL(
      new Blob([await file("venue-ground.webp")], { type: "image/webp" }),
    );
    try {
      return await textures.loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const [{ scene }, soil, grass] = await Promise.all([
    file
      ? file("venue.glb").then((data) => loader.parseAsync(data, "/race/"))
      : loader.loadAsync("/race/venue.glb"),
    surface(),
    trailGrass?.clone() ?? textures.loadAsync("/world/ground-color.webp"),
  ]);
  ground(root, soil, grass, clock, low);
  const geometry = (name: string) =>
    (scene.getObjectByName(name) as T.Mesh).geometry;
  const canvas = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.81,
  });
  // Fine abrasion across drum paint and timber. The original albedo is vertex-baked in Blender.
  canvas.onBeforeCompile = (sh) => {
    sh.uniforms.wear = { value: soil };
    sh.vertexShader =
      "varying vec3 localPoint;\n" +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   localPoint=position;`,
      );
    sh.fragmentShader =
      "uniform sampler2D wear; varying vec3 localPoint;\n" +
      sh.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   vec2 grain=localPoint.xy+localPoint.z*vec2(.35,.84);
   vec3 fleck=texture2D(wear,grain*.62).rgb;
   diffuseColor.rgb*=(.66+fleck.r*.62)*(.64+.36*smoothstep(0.,.4,localPoint.y));
   float shade=step(.25,-localPoint.z)*step(1.,localPoint.y)*(1.-smoothstep(5.7,6.35,localPoint.y));
   diffuseColor.rgb*=1.-shade*.33;
  `,
      );
  };
  function batch(
    shape: T.BufferGeometry,
    material: T.Material,
    places: T.Matrix4[],
    name: string,
    shadows = false,
  ) {
    const mesh = new T.InstancedMesh(shape, material, places.length);
    mesh.name = name;
    mesh.castShadow = shadows;
    places.forEach((m, i) => mesh.setMatrixAt(i, m));
    root.add(mesh);
    return mesh;
  }
  const { geo, cloth } = pennants(clock);
  const rails: T.Matrix4[] = [],
    stands: T.Matrix4[] = [],
    huts: T.Matrix4[] = [],
    towers: T.Matrix4[] = [],
    signs: T.Matrix4[][] = [[], [], [], []];
  const posts: T.Matrix4[] = [],
    flags: T.Matrix4[] = [],
    tints: number[] = [];
  const shades: T.Matrix4[] = [];
  const roofs: T.Matrix4[] = [];
  // Architectural shadows outside the rider's moving shadow atlas. Project the
  // canvas footprint along the same sunlight vector onto the graded ground.
  function roof(m: T.Matrix4, h: number, w: number, d: number, back: number) {
    const p = at(m, 0, 0, -back);
    roofs.push(
      pose(p.x - (h * 18) / 22, 0.018, p.z + (h * 30) / 22, 0, w, 1, d),
    );
  }
  function post(a: T.Vector3, b: T.Vector3, r: number) {
    const v = b.clone().sub(a);
    posts.push(
      new T.Matrix4().compose(
        a.clone().lerp(b, 0.5),
        new T.Quaternion().setFromUnitVectors(up, v.clone().normalize()),
        new T.Vector3(r, v.length(), r),
      ),
    );
  }
  function flag(p: T.Vector3, width: number, c: number) {
    flags.push(pose(p.x, p.y, p.z, 0.15, width, width * 0.53, width));
    tints.push(c);
  }
  const wide = (x: number, z: number, w: number, d: number) =>
    shades.push(pose(x, 0.011, z, 0, w, 1, d));
  for (const side of [-1, 1]) {
    const facing = -side * pi * 0.5;
    for (let z = -finish - 46; z < 36; z += 4) {
      if (z === 16 || z === 20 || z === -finish - 30 || z === -finish - 26)
        continue;
      rails.push(pose(side * 12.7, 0, z, facing));
      if (z % 12 === 0)
        signs[Math.abs(z / 12) % 2].push(
          pose(side * 12.57, 0.78, z, facing, 4.65, 0.859, 1),
        );
      if (z % 24 === 0 && z !== 0) {
        const x = side * 13.46,
          h = 5.47 + rand() * 0.43;
        post(new T.Vector3(x, 0, z), new T.Vector3(x, h, z), 0.056);
        flag(new T.Vector3(x, h - 0.02, z), 1.54, signal);
      }
    }
    // Open breaks between the groups put the tree line back into view.
    const blocks =
      side < 0
        ? [
            [10, 1],
            [-12, 4],
            [-97, 4],
            [-170, 3],
            [-248, 4],
            [-305, 5],
            [-382, 3],
            [-447, 4],
            [-finish - 12, 2],
          ]
        : [
            [10, 1],
            [-30, 3],
            [-122, 3],
            [-189, 3],
            [-287, 3],
            [-327, 3],
            [-382, 3],
            [-447, 4],
            [-finish - 12, 2],
          ];
    for (const [start, n] of blocks)
      for (let i = 0; i < n; i++) {
        const m = pose(side * 15.9, 0, start - i * 12, facing);
        stands.push(m);
        const pole = at(m, 0, 11.04, -0.32);
        post(at(m, 0, 8.5, -0.32), pole, 0.064);
        flag(pole, 2.16, signal);
        for (const x of [-5.72, 5.72]) post(at(m, x, 7.02, -0.34), pole, 0.024);
        wide(side * 19.3, start - i * 12, 14, 17);
      }
    for (const z of [0, -77, -225, -finish]) {
      towers.push(pose(side * 15.58, 0, z, facing));
      flag(new T.Vector3(side * 15.58, 14.58, z), 2.81, signal);
      signs[z === 0 ? 2 : z === -finish ? 3 : 1].push(
        pose(side * 13.77, 5.97, z, facing, 3.52, 1.31),
      );
      wide(side * 15.58, z, 7, 8);
    }
    for (const z of [
      45,
      -57,
      -67,
      -149,
      -159,
      -233,
      -241,
      -269,
      -418,
      -429,
      -finish - 35,
      -finish - 44,
    ]) {
      // Leave a service alley clear of both timing cabins and bleachers.
      if (
        stands.some(
          (m) =>
            Math.abs(m.elements[14] - z) < 9 &&
            Math.sign(m.elements[12]) === side,
        )
      )
        continue;
      huts.push(pose(side * 19.3, 0, z, facing + rand() * 0.12));
      wide(side * 19.3, z, 9, 10);
    }
    for (let i = 0; i < 4; i++) {
      huts.push(pose(side * (4 + i * 7.46), 0, 34, pi));
      wide(side * (4 + i * 7.46), 34, 10, 10);
      rails.push(pose(side * (2 + i * 4), 0, -finish - 48));
      rails.push(pose(side * (2 + i * 4), 0, 26, pi));
    }
  }
  // End bank behind the runout. Keep a four-metre alley on either side of the cabin.
  for (const x of [-21, -9, 9, 21]) {
    const seat = pose(x, 0, -finish - 51.2);
    stands.push(seat);
    const pole = at(seat, 0, 11.04, -0.32);
    post(at(seat, 0, 8.5, -0.32), pole, 0.064);
    flag(pole, 2.12, signal);
    wide(x, -finish - 54, 16, 13);
    signs[0].push(pose(x, 1.01, -finish - 47.8, 0, 4.7, 0.91, 1));
  }
  towers.push(pose(0, 0, -finish - 52));
  flag(new T.Vector3(0, 14.61, -finish - 52), 2.8, signal);
  wide(0, -finish - 52, 8, 7);
  // Low timber rails with painted bands, cradles and broad feet. Leave
  // the centre span unobstructed even when a rider changes line midair.
  const poles: T.Matrix4[] = [],
    fittings: T.Matrix4[] = [];
  const stripes: number[] = [],
    wood: number[] = [];
  for (const s of hurdles) {
    for (const x of [-10.65, -5.32, 5.32, 10.65]) {
      fittings.push(
        pose(x, 0.46, -s, 0, 0.115, 0.92, 0.14),
        pose(x, 0.055, -s, 0, 0.25, 0.11, 0.98),
        pose(x, 0.89, -s, 0, 0.145, 0.17, 0.165),
      );
      wood.push(cream, spruce, signal);
      wide(x, -s, 0.8, 1.7);
    }
    for (const height of [0.23, 0.49]) {
      for (let j = -15; j <= 15; j++) {
        const m = new T.Matrix4()
          .makeRotationZ(Math.PI / 2)
          .scale(new T.Vector3(0.057, 0.692, 0.057))
          .setPosition(j * 0.69, height, -s);
        poles.push(m);
        stripes.push(j % 2 ? cream : height > 0.3 ? signal : spruce);
      }
    }
    wide(0, -s + 0.28, 24, 0.88);
  }
  const poleMesh = batch(
    new T.CylinderGeometry(1, 1, 1, 12),
    new T.MeshStandardMaterial({ roughness: 0.62 }),
    poles,
    "Painted jump rails",
    true,
  );
  const feetMesh = batch(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.76 }),
    fittings,
    "Jump standards",
    true,
  );
  stripes.forEach((color, i) => poleMesh.setColorAt(i, new T.Color(color)));
  wood.forEach((color, i) => feetMesh.setColorAt(i, new T.Color(color)));
  const localTime = marshalClock(root);
  stands.forEach((m) => roof(m, 6.7, 9.8, 12.6, 3.28));
  huts.forEach((m) => roof(m, 3.1, 6.45, 6.4, 0));
  towers.forEach((m) => roof(m, 8.91, 5.4, 5.4, 0));
  batch(geometry("Stand"), canvas, stands, "Sail grandstands");
  batch(geometry("Fence"), canvas, rails, "Paddock fencing");
  batch(geometry("Pavilion"), canvas, huts, "Marquees");
  batch(geometry("Officials"), canvas, towers, "Timing towers");
  batch(
    new T.CylinderGeometry(1, 1, 1, 6),
    new T.MeshLambertMaterial({ color: 0x8e7049 }),
    posts,
    "Gaffs and shrouds",
  );
  const standFlags = batch(geo, cloth, flags, "Ridge pennants");
  tints.forEach((c, i) => standFlags.setColorAt(i, new T.Color(c)));
  const audience = crowd(root, stands, clock, low);

  const board = new T.PlaneGeometry();
  const materials = [
    paint(copy.title, signal, cream),
    paint(copy.event, spruce, cream),
    paint(copy.start, cream, spruce),
    paint(copy.finish, cream, signal),
  ];
  signs.forEach((list, i) =>
    batch(board, materials[i], list, "Rail lettering"),
  );
  const ribbon = new T.Mesh(board, paint(copy.finish, signal, cream));
  ribbon.position.set(0, 7.18, -finish);
  ribbon.scale.set(13.6, 2.55, 1);
  ribbon.material.transparent = true;
  root.add(ribbon);
  const stay = new T.Mesh(
    new T.BoxGeometry(31, 0.064, 0.064),
    new T.MeshLambertMaterial({ color: 0x412d20, transparent: true }),
  );
  stay.position.set(0, 8.44, -finish);
  root.add(stay);

  const positions: T.Matrix4[] = [];
  // Shared drums make one continuous line of openings across the track.
  for (const gate of gates)
    for (let j = 0; j < 6; j++) {
      const x = gate.x + (j - 2.5) * pitch;
      positions.push(pose(x, 0, -gate.s));
      wide(x, 0.12 - gate.s, 1.09, 1.21);
    }
  const drums = batch(
    geometry("Drum"),
    canvas,
    positions,
    "Galvanized barrel gates",
    true,
  );
  drums.frustumCulled = false;
  const streamers = batch(geo, cloth, positions, "Gate pennants");
  streamers.frustumCulled = false;
  const shadeGeo = new T.PlaneGeometry().rotateX(-pi / 2);
  const shadeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 xy; void main(){xy=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 xy; void main(){gl_FragColor=vec4(.11,.055,.022,.52*(1.-smoothstep(.14,.50,length(xy))));}",
  });
  batch(shadeGeo, shadeMat, shades, "Footing occlusion");
  const cover = shadeMat.clone();
  cover.fragmentShader = `varying vec2 xy;
   void main(){
     vec2 edge=smoothstep(vec2(.39),vec2(.5),abs(xy));
     gl_FragColor=vec4(.087,.066,.057,.42*(1.-edge.x)*(1.-edge.y));
   }`;
  batch(shadeGeo, cover, roofs, "Projected canvas shade");
  const impacts = new Map<number, number>();
  let last = -1;
  const dummy = new T.Object3D();
  function place(i: number, next: number, kick: number) {
    const side = i % 6 < 3 ? -1 : 1;
    const own = i % 6 === 2 || i % 6 === 3;
    const active = own && Math.floor(i / 6) === next;
    dummy.position.setFromMatrixPosition(positions[i]);
    dummy.position.y = Math.abs(kick) * 0.237;
    dummy.rotation.set(kick * 0.34, 0, -side * kick);
    dummy.updateMatrix();
    drums.setMatrixAt(i, dummy.matrix);
    const width = active ? 0.91 : own ? 0.69 : 0.47;
    streamers.setMatrixAt(
      i,
      dummy.matrix.multiply(
        pose(
          0,
          2.49,
          0,
          side < 0 ? -0.12 : pi + 0.12,
          width,
          width * 0.65,
          width,
        ),
      ),
    );
    const c = new T.Color(own ? 0xe6210c : 0xd7dccc);
    streamers.setColorAt(
      i,
      c.multiplyScalar(active ? 1.84 : own ? 0.84 : 0.76),
    );
  }
  function update(
    time: number,
    dt: number,
    s: number,
    next: number,
    excitement: number,
    low: boolean,
  ) {
    clock.value = time;
    localTime(time);
    audience(s, excitement, low);
    ribbon.material.opacity = stay.material.opacity =
      1 - T.MathUtils.smoothstep(s, finish - 6, finish - 1);
    if (next !== last || impacts.size) {
      if (next !== last) positions.forEach((_, i) => place(i, next, 0));
      for (const [i, t] of impacts) {
        const elapsed = t + dt;
        place(
          i,
          next,
          0.84 * Math.exp(-3.82 * elapsed) * Math.sin(elapsed * 15.5),
        );
        if (elapsed >= 1.55) impacts.delete(i);
        else impacts.set(i, elapsed);
      }
      last = next;
      streamers.instanceMatrix.needsUpdate =
        drums.instanceMatrix.needsUpdate = true;
      streamers.instanceColor!.needsUpdate = true;
    }
  }
  function reset() {
    last = -1;
    impacts.clear();
    update(0, 0, 0, 0, 0, low);
  }
  reset();
  return {
    update,
    reset,
    hit: (lane: number, gate: number, side: number) => {
      impacts.set(gate * 6 + lane + (side > 0 ? 1 : 0), 0);
    },
  };
}
