import * as T from "three";
import { terrainHeight } from "./terrain";
import type { locomotion } from "./stride";

type Motion = ReturnType<ReturnType<typeof locomotion>>;
const { sin, cos, PI, abs, max } = Math;
const { clamp, smoothstep, lerp } = T.MathUtils;
const unit = new T.Matrix4();

// The crest and throat travel different distances when the horse reaches
// down. Each pair is a cross section in the bay's uncompressed bind space.
// The last two columns give its position at grass height.
const sections = [
  [
    [-0.34, 1.594, -0.34, 1.594],
    [-0.76, 0.978, -0.76, 0.978],
  ],
  [
    [-0.565, 1.692, -0.701, 1.484],
    [-0.835, 1.126, -0.857, 1.002],
  ],
  [
    [-0.782, 1.822, -1.04, 1.272],
    [-0.909, 1.307, -1.018, 0.91],
  ],
  [
    [-0.956, 1.921, -1.396, 0.983],
    [-0.984, 1.484, -1.278, 0.689],
  ],
  [
    [-1.095, 1.964],
    [-1.06, 1.585],
  ],
];

// Fit each vertex between successive cross sections just once. The GPU
// then carries the crest, throat and mane on the same four weights.
function weights(
  x: number,
  y: number,
  pairs: number[][],
  index: T.BufferAttribute,
  weight: T.BufferAttribute,
  i: number,
) {
  let last = 0;
  for (let j = 0; j < sections.length; j++) {
    const [a, b] = sections[j];
    const across = (y - b[1]) / (a[1] - b[1]);
    const dist = x - lerp(b[0], a[0], across);
    if (dist >= 0) {
      if (j === 0) return;
      const [top, base] = sections[j - 1];
      const u = clamp(-last / (dist - last), 0, 1);
      const lower = lerp(base[1], b[1], u);
      const v = clamp((y - lower) / (lerp(top[1], a[1], u) - lower), 0, 1);
      index.setXYZW(
        i,
        pairs[j - 1][0],
        pairs[j - 1][1],
        pairs[j][0],
        pairs[j][1],
      );
      weight.setXYZW(i, (1 - u) * v, (1 - u) * (1 - v), u * v, u * (1 - v));
      return;
    }
    last = dist;
  }
  index.setXYZW(i, pairs[4][0], 0, 0, 0);
  weight.setXYZW(i, 1, 0, 0, 0);
}

function skinHair(
  group: T.Group,
  parent: T.Group,
  skeleton: T.Skeleton,
  base: T.Vector3,
  paint: (
    p: T.Vector3,
    index: T.BufferAttribute,
    weight: T.BufferAttribute,
    i: number,
  ) => void,
) {
  const p = new T.Vector3();
  for (const part of group.children.slice()) {
    if (!(part instanceof T.Mesh)) continue;
    const g = part.geometry as T.BufferGeometry;
    g.translate(base.x, base.y, base.z);
    const pos = g.attributes.position;
    const ids = new T.Uint8BufferAttribute(new Uint8Array(pos.count * 4), 4);
    const w = new T.Float32BufferAttribute(new Float32Array(pos.count * 4), 4);
    for (let i = 0; i < pos.count; i++)
      paint(p.fromBufferAttribute(pos, i), ids, w, i);
    g.setAttribute("skinIndex", ids);
    g.setAttribute("skinWeight", w);
    group.remove(part);
    const strands = new T.SkinnedMesh(g, part.material);
    strands.frustumCulled = false;
    strands.receiveShadow = strands.castShadow = true;
    strands.bind(skeleton, unit);
    parent.add(strands);
  }
}

// Comb the short coat around the shoulder, flank and haunch. Use the
// undeformed surface so the colour and fine grain follow the skin.
function trailCoat(mesh: T.SkinnedMesh, decode: T.Matrix4) {
  const coat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.69,
  });
  coat.onBeforeCompile = (shader) => {
    shader.uniforms.coatBind = { value: decode };
    shader.vertexShader =
      "uniform mat4 coatBind; varying vec3 fur;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfur=(coatBind*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      `
      varying vec3 fur;
      float fleck(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float velvet(vec2 p){
        vec2 f=fract(p);
        vec2 i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),mix(fleck(i+vec2(0,1)),fleck(i+vec2(1,1)),f.x),f.y)-.5;
      }
      ` +
      shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        vec2 plane=fur.xy+vec2(.16,.44)*abs(fur.z);
        vec2 flow=plane+vec2(0.,.142*cos(5.*plane.x+.92*plane.y)-.28*plane.x);
        float dappling=velvet(plane*22.)*.135+velvet(plane*46.)*.108;
        float grain=velvet(flow*vec2(32.,199.));
        float fine=1.-smoothstep(.003,.016,length(fwidth(fur)));
        diffuseColor.rgb*=vec3(1.08,1.036,.998)*(1.+dappling+grain*.36*fine);
        roughnessFactor=clamp(roughnessFactor+grain*.18*fine+dappling*.57,.48,.85);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=edge*(.078+dappling*.26)*sqrt(diffuseColor.rgb);
        #include <opaque_fragment>
      `,
        );
  };
  mesh.material = coat;
}

// The source skin blends the inner edge of each hoof into the barrel.
// Remove that influence below the fetlock so a planted hoof stays rigid
// while the back moves forward. Preserve the pastern and cannon blend.
function anchorHooves(mesh: T.SkinnedMesh) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const back = mesh.skeleton.bones.findIndex((b) => b.name === "back");
  const decode = mesh.skeleton.boneInverses[back];
  const point = new T.Vector3();
  const w = new T.Vector4();
  for (let i = 0; i < position.count; i++) {
    if (point.fromBufferAttribute(position, i).applyMatrix4(decode).y > 0.25)
      continue;
    for (let k = 0; k < 4; k++) {
      const torso = skinIndex.getComponent(i, k) === back;
      w.setComponent(k, torso ? 0 : skinWeight.getComponent(i, k));
    }
    const total = w.x + w.y + w.z + w.w;
    if (total > 0 && total < 0.999) {
      w.divideScalar(total);
      skinWeight.setXYZW(i, w.x, w.y, w.z, w.w);
    }
  }
}

export function trailHorse(
  scene: T.Group,
  body: T.Group,
  neck: T.Group,
  tail: T.Group,
  mane: T.Group,
) {
  const mesh = scene.getObjectByName("coat") as T.SkinnedMesh;
  anchorHooves(scene.getObjectByName("hoof") as T.SkinnedMesh);
  anchorHooves(mesh);
  const original = mesh.skeleton;
  const bones = original.bones.slice();
  const add = (name: string) => {
    const bone = new T.Bone();
    bone.name = name;
    scene.add(bone);
    return bones.push(bone) - 1;
  };
  const back = original.bones.findIndex((b) => b.name === "back");
  const poll = original.bones.findIndex((b) => b.name === "poll");
  const pairs = sections.map((_, i) =>
    i === 0
      ? [back, back]
      : i === 4
        ? [poll, poll]
        : [add("crest" + i), add("throat" + i)],
  );
  const jaw = add("jaw");
  const dock = original.bones.findIndex((b) => b.name === "dock");
  const sweep = [dock, add("switch1"), add("switch2"), add("switch3")];
  const decode = original.boneInverses[back];
  trailCoat(mesh, decode);
  const pos = mesh.geometry.attributes.position;
  const color = mesh.geometry.attributes.color;
  const bay = new T.Color(0x63301b);
  const lid = new T.Color(0x241614);
  const pigment = new T.Color();
  const index = mesh.geometry.attributes.skinIndex as T.BufferAttribute;
  const weight = mesh.geometry.attributes.skinWeight as T.BufferAttribute;
  const p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(decode);
    if (p.x > -0.33 || p.y < 0.975 || (p.y > 1.908 && p.x < -1.125)) continue;
    // Feather the old baked eye mark around the actual socket.
    if (p.x < -1.21 && p.y > 1.71 && p.y < 1.81 && abs(p.z) > 0.067) {
      const radius = Math.hypot((p.x + 1.265) / 0.032, (p.y - 1.762) / 0.024);
      if (radius < 1.38) {
        pigment.lerpColors(lid, bay, smoothstep(radius, 0.49, 1.35));
        color.setXYZ(i, pigment.r, pigment.g, pigment.b);
      }
    }
    weights(p.x, p.y, pairs, index, weight, i);
    if (p.x < -1.12 && p.y < 1.65) {
      // Keep the bridge of the nose still while the lower jaw grinds.
      const bite =
        smoothstep(p.x - 0.38 * (p.y - 1.42), -1.395, -1.313) *
        (1 - smoothstep(p.y, 1.5, 1.65));
      index.setXYZW(i, poll, jaw, 0, 0);
      weight.setXYZW(i, 1 - bite, bite, 0, 0);
    }
  }
  // GLB inverse binds include Meshopt's position decode. Procedural hair
  // already uses metres, so only the coat needs that decode.
  const rig = new T.Skeleton(
    bones,
    bones.map((_, i) => original.boneInverses[i] ?? decode),
  );
  mesh.bind(rig, unit);
  const hair = new T.Skeleton(
    bones,
    bones.map(() => unit.clone()),
  );
  const pivot = neck.position.clone();
  skinHair(mane, scene, hair, pivot, (v, ids, w, i) => {
    ids.setX(i, back);
    w.setX(i, 1);
    weights(v.x, v.y, pairs, ids, w, i);
  });
  skinHair(tail, scene, hair, tail.position, (v, ids, w, i) => {
    const t = clamp((tail.position.y - v.y) * 3.1, 0, 3);
    const k = Math.min(2, Math.floor(t));
    ids.setXY(i, sweep[k], sweep[k + 1]);
    w.setXY(i, 1 - t + k, t - k);
  });

  const mouth = new T.Vector3(-0.85, 0.047, 0);
  const chin = new T.Vector3(-1.167, 1.708, 0);
  const q = new T.Quaternion(),
    r = new T.Quaternion(),
    e = new T.Euler();
  const dest = new T.Vector3(),
    rest = new T.Vector3(),
    offset = new T.Vector3();
  const groundPoint = new T.Vector3(),
    inverse = new T.Matrix4();
  function place(
    j: T.Bone,
    bind: T.Vector3,
    goal: T.Vector3,
    orientation: T.Quaternion,
  ) {
    j.quaternion.copy(body.quaternion).multiply(orientation);
    j.position
      .copy(goal)
      .applyMatrix4(body.matrix)
      .sub(p.copy(bind).applyQuaternion(j.quaternion));
  }

  let graze = 0,
    idle = 0,
    first = true;
  return (
    t: number,
    dt: number,
    motion: Motion,
    speed: number,
    target: number,
    altitude: number,
    reduce: boolean,
    contact: T.Vector3,
  ) => {
    const carrier = body.parent!;
    const { amount, phase, canter, beat, turn } = motion;
    const home =
      carrier.position.x < 0.09 &&
      target < 0.08 &&
      speed < 0.09 &&
      carrier.rotation.y > 3.1;
    if (!home || reduce) idle = 0;
    else if (altitude < 0.012) idle += dt;
    // Start already browsing when the clouds part. Pause between mouthfuls,
    // check the trail occasionally, and look up promptly on the first input.
    const cycle = idle % 17.6;
    const browse =
      1 - smoothstep(cycle, 5.4, 7.15) * (1 - smoothstep(cycle, 9.3, 11.45));
    const goal = home && !reduce ? browse : 0;
    if (first || reduce) graze = goal;
    else graze += clamp(goal - graze, -dt * 1.7, dt * 0.64);
    first = false;
    const reach = smoothstep(graze, 0, 1);
    const chewing = sin(6.83 * t + 0.53 * sin(t * 1.4));
    const pluck = smoothstep(sin(t * 1.73 + 0.66 * sin(t * 0.83)), 0.56, 0.99);
    const yaw = 0.026 * sin(0.74 * t) + turn * 0.13;
    // Soft rib motion lives under the saddle. The carrier and all four
    // terrain contacts stay fixed when the bay shifts weight to reach down.
    bones[back].scale.z =
      1 +
      (reduce
        ? 0
        : 0.013 * sin(1.56 * t + 0.25 * sin(t * 0.64)) * (1 - amount));
    body.position.x -= 0.028 * reach;
    body.position.y -= 0.021 * reach;
    body.rotation.z += 0.029 * reach;
    body.updateMatrix();
    const nod =
      -0.036 +
      0.019 * sin(0.81 * t) +
      0.021 * sin(0.37 * t) +
      amount *
        (0.042 * sin(phase * 2 + 0.4) * (1 - canter) +
          canter * (0.062 * sin(phase - 0.12) + 0.018 * beat));
    neck.rotation.set(
      0.028 * reach * sin(1.45 * t),
      lerp(yaw, 0.21 + 0.064 * sin(0.83 * t), reach),
      lerp(nod, 0.356 + 0.045 * sin(1.37 * t) + 0.049 * pluck, reach),
    );
    neck.position.copy(pivot);
    if (reach > 0) {
      // Sample the meadow in world space and bring the contact point back
      // through the pitched carrier and breathing ribcage.
      dest.set(
        -1.645 + 0.071 * sin(t * 0.84) + 0.036 * pluck,
        0,
        0.395 + 0.102 * sin(t * 0.64),
      );
      inverse.multiplyMatrices(carrier.matrix, body.matrix);
      groundPoint.copy(dest).applyMatrix4(inverse);
      groundPoint.y =
        terrainHeight(groundPoint.x, groundPoint.z) +
        0.075 +
        0.014 * chewing +
        0.102 * pluck;
      dest.copy(groundPoint).applyMatrix4(inverse.invert());
      dest.sub(p.copy(mouth).applyQuaternion(neck.quaternion));
      neck.position.lerp(dest, reach);
      neck.position.x -= 0.19 * sin(PI * reach);
    }
    offset.copy(neck.position).sub(pivot);
    for (let i = 1; i < 4; i++) {
      const u = i / 4;
      for (let j = 0; j < 2; j++) {
        const [x, y, gx, gy] = sections[i][j];
        rest.set(x, y, 0);
        q.setFromEuler(e.set(0, yaw * u, nod * u));
        dest.copy(rest).sub(pivot).applyQuaternion(q).add(pivot);
        if (reach > 0) {
          // Carry the neck out in an arc before the nose gets to the grass.
          const bend = sin(PI * reach);
          dest.lerp(p.set(gx, gy + 0.1 * pluck * u * u, 0), reach);
          dest.x -= 0.19 * bend * u;
          dest.z = u * offset.z + u * u * 0.125 * reach;
          q.slerp(r.setFromEuler(e.set(0, 0.19 * u, 0.78 + 0.44 * u)), reach);
        }
        place(bones[pairs[i][j]], rest, dest, q);
      }
    }
    dest
      .copy(chin)
      .sub(pivot)
      .applyQuaternion(neck.quaternion)
      .add(neck.position);
    dest.z += 0.009 * chewing * reach;
    q.setFromEuler(
      e.set(0, 0, -0.038 * (0.5 + 0.5 * chewing) * reach),
    ).premultiply(neck.quaternion);
    place(bones[jaw], chin, dest, q);

    // The tail lashes from the dock. The length of the switch follows in
    // a travelling wave, trailing farther back at the canter.
    const swish = (time: number) => {
      const a = 2 * PI * (time / 4.85 + 0.042 * sin(0.72 * time));
      return (
        0.69 * sin(a * 3.6) * Math.pow(max(0, cos(a)), 3) +
        0.49 * sin(5.8 * time) * Math.pow(max(0, sin(time * 1.72 - 0.42)), 6)
      );
    };
    dest.copy(tail.position);
    rest.copy(tail.position);
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.105;
      const u = idle - delay;
      const early = smoothstep(u, 0.36, 0.84) * (1 - smoothstep(u, 1.4, 2.06));
      const flick = lerp(
        swish(t - delay),
        0.77 * sin((u - 0.47) * 4.96),
        early * reach,
      );
      const flow = phase - 0.55 * i;
      const roll =
        0.136 * sin((t - delay) * 2.06) +
        (0.62 + 0.28 * i) * flick +
        amount * (0.078 * sin(flow) + 0.125 * turn);
      const trail =
        0.143 +
        0.062 * sin(2.15 * (t - delay)) +
        0.52 * abs(flick) +
        amount * (0.185 + 0.17 * canter + 0.094 * sin(flow * 2)) -
        0.071 * i;
      q.setFromEuler(e.set(roll, 0, trail));
      if (i === 0) tail.quaternion.copy(q);
      else place(bones[sweep[i]], rest, dest, q);
      dest.add(p.set(0, -1 / 3.1, 0).applyQuaternion(q));
      rest.y -= 1 / 3.1;
    }
    contact
      .copy(mouth)
      .applyQuaternion(neck.quaternion)
      .add(neck.position)
      .applyMatrix4(body.matrix)
      .applyMatrix4(carrier.matrix);
    return reach;
  };
}
