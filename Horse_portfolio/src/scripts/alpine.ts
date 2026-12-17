import * as T from "three";
import { bearing, centre, inner, radiusAt, rings, sectors } from "./range-grid";
import { seeded } from "./terrain";
import { canopy } from "./forest";

const { sin, cos, exp, PI, round } = Math;
const { lerp, smoothstep } = T.MathUtils;
export const SUN = new T.Vector3(18, 22, -30).normalize();
const apron = 48,
  span = 64,
  rows = apron + rings;
const vertexShader = `
varying vec3 p;
varying vec2 lookup;
varying vec3 normalWorld;
void main(){
  p=position;
  lookup=uv;
  normalWorld=normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const atmosphere = `
uniform vec3 sun;
float phase(vec3 ray){
  return pow(max(0., dot(ray,sun)),6.);
}
vec3 horizon(vec3 ray) {
  float light=phase(ray);
  return mix(vec3(.66,.76,.85),vec3(1.,.877,.716),light);
}
`;

// Sample in world directions so even a reversing camera sees the same sky.
function sky(scene: T.Scene) {
  const material = new T.ShaderMaterial({
    depthWrite: false,
    side: T.BackSide,
    uniforms: { sun: { value: SUN } },
    vertexShader: `varying vec3 dir;
   void main(){
     dir=position;vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=clip.xyww;
   }`,
    fragmentShader:
      atmosphere +
      `
    varying vec3 dir;
    float random2(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise2(vec2 p){
      vec2 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(random2(i),random2(i+vec2(1,0)),u.x),
                 mix(random2(i+vec2(0,1)),random2(i+1.),u.x),u.y);
    }
    void main(){
      vec3 ray=normalize(dir);
      float h=max(0.,ray.y), light=phase(ray);
      vec3 air=mix(horizon(ray),vec3(.155,.382,.671),1.-exp(-h*5.35));
      air+=vec3(.265,.193,.118)*light;
      vec2 q=ray.xz*2.7/(h+.15);
      float f=0.,w=.51;
      for(int j=0;j<6;j++){
        f+=w*noise2(q); w*=.51;
        q=mat2(1.68,1.24,-1.24,1.68)*q+vec2(11.2,-1.7);
      }
      vec3 vapour=mix(vec3(1.,.977,.913),vec3(.66,.724,.812),smoothstep(.49,.84,f));
      air=mix(air,vapour,smoothstep(.447,.67,f)*smoothstep(.025,.22,h)*.85);
      gl_FragColor=vec4(air,1.);
    }`,
  });
  const dome = new T.Mesh(new T.BoxGeometry(2, 2, 2), material);
  dome.name = "Alpine sky";
  dome.frustumCulled = false;
  dome.renderOrder = 20;
  scene.add(dome);
}
const fragmentShader =
  atmosphere +
  `
varying vec3 p;
varying vec2 lookup;
varying vec3 normalWorld;
uniform sampler2D surface;
uniform sampler2D turf;
uniform sampler2D strata;
uniform bool lowDetail;
void main(){
  vec3 delta=p-cameraPosition;
  float dist=length(delta);
  vec3 ray=delta/dist;
  // The baked atlas contains local surface illumination, without haze.
  vec3 N=abs(normalize(normalWorld));
  vec3 weight=N*N; weight/=max(.00001,dot(weight,vec3(1.)));
  vec3 q=p/654.;
  float fracture=dot(weight,vec3(texture2D(strata,q.yz).r,texture2D(strata,q.xz).r,texture2D(strata,q.xy).r))-.5;
  float cliff=smoothstep(70.,208.,p.y);
  vec2 shift=vec2(.0016,.0024)*fracture*cliff;
  vec3 albedo=texture2D(surface,vec2(lookup.x,max(0.,lookup.y))+shift,-.52).rgb;
  if(lookup.y<0.){
    float diffuse=max(0.,dot(normalize(normalWorld),sun));
    vec3 base=texture2D(turf,p.xz*.108).rgb;
    vec3 grass=pow(base,vec3(.445))*vec3(.81,.92,.66);
    float moisture=texture2D(turf,p.xz*.013).r;
    grass*=.46+diffuse*.62;
    grass*=mix(vec3(.51,.67,.69),vec3(1.17,1.04,.94),smoothstep(.09,.57,moisture));

    albedo=mix(grass,albedo,smoothstep(-.22,0.,lookup.y));
  }
  // On steep faces the angular atlas would stretch. Sample a second,
  // world-space fracture scale with seams hidden by the normal weights.
  float ledge=lowDetail?0.:texture2D(strata,vec2(dot(p.xz,vec2(.0031,.0018)),p.y*.0036-p.x*.001)).r-.5;
  albedo*=1.+smoothstep(120.,480.,dist)*(.42+.88*cliff)*(fracture+.52*ledge);
  albedo+=vec3(.24,.254,.27)*cliff*smoothstep(.19,.49,fracture+ledge*.5);
  // Denser warm aerosol in the valleys, cooler extinction high on the faces.
  float height=exp(-max(0.,p.y)*.0024);
  float optical=dist*(.000095+.000197*height);
  float sunward=phase(ray);
  vec3 veil=mix(vec3(.514,.63,.773),horizon(ray),.24+.67*sunward);
  float low=exp(-abs(p.y+16.)*.014);
  float mist=.17*low*(1.-exp(-dist*.0034));
  vec3 color=mix(albedo,veil,1.-exp(-optical-mist));
  color+=vec3(.13,.092,.046)*sunward*(1.-exp(-dist*.0016));
  gl_FragColor=vec4(color,1.);
}`;

// Index the actual float32 meadow vertices. Duplicate samples at the
// start of a strip collapse to zero area at the denser angular resolution.
const width = 570,
  depth = 144,
  pitch = width + 1;
const rearColumn = (i: number) => width - round((i / 256) * width);
function border(i: number) {
  if (i <= 1216) return round((i / 1216) * width);
  if (i <= 1536) return width + round(((i - 1216) / 320) * depth) * pitch;
  if (i <= 1792) return depth * pitch + rearColumn(i - 1536);
  return (depth - round(((i - 1792) / 256) * depth)) * pitch;
}
export function stitchRearEdge(pos: T.BufferAttribute) {
  for (let i = 0; i < 256; i++) {
    const a = border(1536 + i),
      b = border(1537 + i);
    for (let j = b + 1; j < a; j++)
      pos.setY(j, lerp(pos.getY(b), pos.getY(a), (j - b) / (a - b)));
  }
}
function heightInBasin(
  x: number,
  z: number,
  t: number,
  start: number,
  end: number,
) {
  const grove =
    sin(0.073 * x + 0.048 * z) * 2.5 +
    1.38 * cos(0.13 * z - 0.082 * x) +
    0.38 * sin(0.27 * x + 0.24 * z);
  const shoulder =
    4.1 * sin(0.052 * x + 0.4) + 3.2 * cos(0.073 * z + 0.7) + grove;
  const valley = -12 + shoulder - 5 * exp(-(((x + z * 0.27 - 37) / 22) ** 2));
  return lerp(
    lerp(start, valley, smoothstep(t, 0, 0.53)),
    end,
    smoothstep(t, 0.54, 1),
  );
}

function indices(step: number) {
  const ids = [];
  for (let j = 0; j < rows; j += step) {
    for (let i = 0; i < span; i++) {
      const a = j * (span + 1) + i,
        b = a + step * (span + 1);
      ids.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return new T.Uint16BufferAttribute(ids, 1);
}

// World-space sectors have a shared border and index pattern. Changing
// graphics mode decimates only away from the eye, never across a seam.
export async function alpine(
  scene: T.Scene,
  turf: T.Texture,
  meadow: T.BufferAttribute,
) {
  sky(scene);
  const [response, atlas, strata] = await Promise.all([
    fetch("/world/alpine/relief.bin").then((r) => {
      if (!r.ok) throw Error("Missing alpine elevation grid");
      return r.arrayBuffer();
    }),
    new T.TextureLoader().loadAsync("/world/alpine/surface.webp"),
    new T.TextureLoader().loadAsync("/world/alpine/schist.webp"),
  ]);
  const data = new Uint16Array(response);
  if (data.length !== sectors * (rings + 1)) throw Error("Invalid alpine grid");
  atlas.flipY = false;
  atlas.wrapS = T.RepeatWrapping;
  atlas.anisotropy = 4;
  strata.wrapS = strata.wrapT = T.RepeatWrapping;
  const material = new T.ShaderMaterial({
    uniforms: {
      sun: { value: SUN },
      surface: { value: atlas },
      turf: { value: turf },
      strata: { value: strata },
      lowDetail: { value: false },
    },
    vertexShader,
    fragmentShader,
  });
  const full = indices(1),
    coarse = indices(2);
  const chunks: { mesh: T.Mesh; bounds: T.Box3[] }[] = [];
  const limits = [0, 24, 48, 80, 112, 144, 176, 208, 240];
  const crowns = [canopy(49), canopy(913), canopy(241)];
  const trees: {
    stand: T.InstancedMesh;
    offsets: Float32Array;
    count: number;
  }[] = [];
  const random = seeded(405),
    matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    tint = new T.Color();
  for (let cell = 0; cell < sectors; cell += span) {
    const geo = new T.BufferGeometry();
    const count = (span + 1) * (rows + 1);
    const xyz = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
    for (let i = 0; i <= span; i++) {
      const col = cell + i,
        c = col % sectors,
        a = bearing(c);
      const sx = sin(a),
        sz = -cos(a),
        index = border(col);
      const x0 = meadow.getX(index),
        z0 = meadow.getZ(index);
      const h0 = meadow.getY(index),
        h1 = data[c] / 40 - 256;
      for (let j = 0; j <= rows; j++) {
        const k = j * (span + 1) + i,
          v = (j - apron) / rings;
        if (j < apron) {
          const t = j / apron,
            x = lerp(x0, centre + inner * sx, t),
            z = lerp(z0, inner * sz, t);
          xyz.setXYZ(k, x, heightInBasin(x, z, t, h0, h1), z);
        } else {
          const r = radiusAt(v);
          xyz.setXYZ(
            k,
            centre + sx * r,
            data[(j - apron) * sectors + c] / 40 - 256,
            sz * r,
          );
        }
        uv.setXY(
          k,
          (col + 0.25) / sectors,
          j < apron ? j / apron - 1 : (v * 1152 + 0.5) / 1153,
        );
      }
    }
    geo.setAttribute("position", xyz);
    geo.setAttribute("uv", uv);
    geo.setIndex(full);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.name = "Alpine sector";
    mesh.renderOrder = 4;
    // Bounding spheres are ineffective for these long wedges. Test each
    // radial interval against the actual projection after mobile view offsets.
    mesh.frustumCulled = false;
    const bounds: T.Box3[] = [];
    const point = new T.Vector3();
    for (let m = 1; m < limits.length; m++) {
      const box = new T.Box3();
      for (
        let k = limits[m - 1] * (span + 1);
        k < (limits[m] + 1) * (span + 1);
        k++
      )
        box.expandByPoint(point.fromBufferAttribute(xyz, k));
      bounds.push(box);
    }
    chunks.push({ mesh, bounds });
    scene.add(mesh);
    // Sample actual triangles, including their folds, to seat every tree.
    const { g, mat } = crowns[(cell / span) % 3];
    const stand = new T.InstancedMesh(g, mat, 1500);
    // Precompute both ground contacts so toggling detail is independent of terrain sampling.
    const offsets = new Float32Array(stand.count * 6);
    let n = 0;
    for (let t = 0; t < 4000 && n < 1500; t++) {
      const u = random() * span,
        v = 1 + random() * (apron + 69);
      const coord = (component: number, step = 1) => {
        const row = Math.floor(v / step) * step;
        const q = 3 * (Math.floor(u) + row * (span + 1)) + component,
          next = q + 3 * step * (span + 1);
        const a = u % 1,
          b = (v - row) / step,
          f = xyz.array;
        return a + b < 1
          ? (1 - a - b) * f[q] + a * f[q + 3] + b * f[next]
          : (a + b - 1) * f[next + 3] + (1 - a) * f[next] + (1 - b) * f[q + 3];
      };
      const x = coord(0),
        z = coord(2),
        y = coord(1);
      const edge = smoothstep(v, apron - 13, apron + 68);
      const canopyCover =
        0.41 +
        0.23 * sin(0.092 * x + 0.063 * z) +
        0.24 * cos(0.042 * x - 0.083 * z) +
        0.18 * sin(0.26 * x + 0.182 * z) +
        0.1 * cos(0.41 * x - 0.39 * z);
      if (
        z > 1 ||
        random() > canopyCover ||
        random() < smoothstep(edge, 0.72, 1)
      )
        continue;
      const h =
        (1.45 + random() * 4.3) *
        (0.71 + 0.52 * canopyCover) *
        (1 + 0.84 * edge);
      const falloff = smoothstep(v, apron + 30, apron + 70);

      const sink = 0.27 + 0.48 * edge;
      offsets.set(
        [x, y - sink, z, coord(0, 2), coord(1, 2) - sink, coord(2, 2)],
        6 * n,
      );
      matrix
        .makeRotationY(random() * PI)
        .scale(scale.set(h * 0.82, h, h * 0.82))
        .setPosition(x, y - sink, z);
      stand.setMatrixAt(n, matrix);
      stand.setColorAt(
        n++,
        tint.setScalar(0.71 + random() * 0.76 + falloff * 0.33),
      );
    }
    if (n) {
      stand.count = n;
      stand.name = "Valley firs";
      trees.push({ stand, offsets, count: n });
      scene.add(stand);
    }
  }
  // Average both one-sided normals at each wedge join, including north.
  const normal = new T.Vector3(),
    neighbour = new T.Vector3();
  for (let i = 0; i < chunks.length; i++) {
    const left = chunks[i].mesh.geometry.attributes.normal;
    const right =
      chunks[(i + 1) % chunks.length].mesh.geometry.attributes.normal;
    for (let j = 0; j <= rows; j++) {
      const k = j * (span + 1);
      normal
        .fromBufferAttribute(left, k + span)
        .add(neighbour.fromBufferAttribute(right, k))
        .normalize();
      left.setXYZ(k + span, normal.x, normal.y, normal.z);
      right.setXYZ(k, normal.x, normal.y, normal.z);
    }
  }
  const frustum = new T.Frustum(),
    clip = new T.Matrix4();
  let stride = 1;
  return {
    quality(low: boolean) {
      if (low === (stride === 2)) return;
      stride = low ? 2 : 1;
      material.uniforms.lowDetail.value = low;
      for (const { mesh } of chunks)
        mesh.geometry.setIndex(low ? coarse : full);
      for (const { stand, offsets, count } of trees) {
        stand.count = round(count * (low ? 0.56 : 1));
        const f = stand.instanceMatrix.array;
        for (let i = 0; i < stand.count; i++) {
          const k = 6 * i + (low ? 3 : 0);
          f[i * 16 + 12] = offsets[k];
          f[i * 16 + 13] = offsets[k + 1];
          f[i * 16 + 14] = offsets[k + 2];
        }
        stand.instanceMatrix.needsUpdate = true;
        stand.boundingSphere = null;
      }
    },
    cull(camera: T.Camera) {
      frustum.setFromProjectionMatrix(
        clip.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      const strip = (6 * span) / stride;
      for (const { mesh, bounds } of chunks) {
        let start = rows,
          end = 0;
        for (let j = 0; j < bounds.length; j++) {
          if (!frustum.intersectsBox(bounds[j])) continue;
          start = Math.min(start, limits[j]);
          end = limits[j + 1];
        }
        mesh.visible = end > start;
        if (mesh.visible)
          mesh.geometry.setDrawRange(start * strip, (end - start) * strip);
      }
    },
  };
}
