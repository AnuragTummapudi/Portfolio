import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export type Point = [number, number, number];
export type Ring = [number, number, number, number, number?];
export const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const matte = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.88,
  side: T.DoubleSide,
});
export const satin = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.61,
  side: T.DoubleSide,
});
// A fine, object-space grain follows the moving coat and worn leather.
satin.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 fibre;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n fibre=position;",
    );
  shader.fragmentShader =
    "varying vec3 fibre;\n" +
    shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `
 #include <roughnessmap_fragment>
 vec3 p=fibre*vec3(52.,185.,166.);
 float fine=1.-smoothstep(.48,1.6,length(fwidth(p)));
 float grain=fract(sin(dot(floor(p),vec3(31.3,79.4,5.8)))*1991.)-.5;
 diffuseColor.rgb*=1.+grain*.25*fine+.045*sin(25.*fibre.x+12.*fibre.y);
 roughnessFactor+=grain*.17*fine;
 `,
    );
};
// World-scale, object-locked pigment and weave. Fade subpixel threads out
// before they can sparkle during the approach.
const canvas = matte.clone();
canvas.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 clothPos;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n clothPos=position;",
    );
  shader.fragmentShader =
    "varying vec3 clothPos;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 vec3 yarn=clothPos*380.;
 float threads=1.-smoothstep(.62,1.6,length(fwidth(yarn)));
 float weave=sin(yarn.y*3.14)*sin((yarn.x+yarn.z)*3.14);
 float speck=fract(sin(dot(floor(yarn),vec3(17.7,21.3,46.4)))*3564.)-.5;
 diffuseColor.rgb*=.95+threads*(.21*weave+.45*speck)+.043*sin(63.*clothPos.y+18.*clothPos.z);
 `,
    );
};
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.66,
  roughness: 0.33,
  side: T.DoubleSide,
});
export const brass = 0xe2be7c,
  hide = 0x512d1e,
  ebony = 0x20191a,
  bay = 0x673622;
// Bake pigment and small-scale occlusion into vertices, batch once per moving part.
export function sculpt(parent: T.Object3D) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function add(g: T.BufferGeometry, c: number, shade?: (i: number) => number) {
    const mat = [0x575c43, 0x33382b, 0x343634, 0x494e38, 0x843d25].includes(c)
      ? canvas
      : c === brass
        ? metal
        : [hide, bay, 0x301911, 0x120e0d].includes(c)
          ? satin
          : matte;
    const color = new T.Color(c),
      rgb = [];
    for (let i = 0; i < g.attributes.position.count; i++) {
      const f = shade?.(i) ?? 1;
      rgb.push(color.r * f, color.g * f, color.b * f);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.deleteAttribute("uv");
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(g);
  }
  function oval(c: number, p: Point, r: Point, tilt = 0) {
    add(
      new T.SphereGeometry(1, 16, 12)
        .scale(...r)
        .rotateZ(tilt)
        .translate(...p),
      c,
    );
  }
  function line(c: number, r: number, ...points: Point[]) {
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        points.length * 3,
        r,
        6,
      ),
      c,
    );
  }
  // Descending horizontal rings, or transverse sections ordered from muzzle to tail.
  function skin(
    c: number,
    rows: Ring[],
    z = 0,
    across = false,
    fold = 0,
    tilt?: number[],
  ) {
    const spine = new T.CatmullRomCurve3(
      rows.map(([x, y, , , d]) => new T.Vector3(x, y, d ?? 0)),
      false,
      "catmullrom",
    );
    const size = new T.CatmullRomCurve3(
      rows.map(([, , r, w], i) => new T.Vector3(r, w, tilt?.[i] ?? 0)),
      false,
      "catmullrom",
    );
    const v = [],
      indices = [],
      tone: number[] = [],
      n = rows.length <= 5 ? 12 : 24,
      m = rows.length * 3;
    for (let i = 0; i <= m; i++) {
      const t = i / m,
        p = spine.getPoint(t),
        a = size.getPoint(t);
      for (let j = 0; j < n; j++) {
        const h = (j * 2 * Math.PI) / n,
          l = Math.cos(h),
          b = Math.sin(h);
        const crease =
          fold * Math.sin(t * 34 + 3 * l + 2 * b) * Math.sin(t * 19 + l);
        const r = l * Math.max(0.001, a.x) * (1 + crease);
        v.push(
          p.x + (across ? l * a.z : r),
          p.y + (across ? r : 0),
          z + p.z + b * Math.max(0.001, a.y) * (1 + crease),
        );
        const light = across ? l : -l;
        tone.push(
          (0.85 + 0.17 * light + crease * 2) *
            (c === bay
              ? 0.91 +
                0.11 * Math.cos(h * 4 + t * 5) +
                0.07 * Math.sin(15 * t + 3 * b * b)
              : 1),
        );
        if (i) {
          const k = (i - 1) * n + j,
            o = (i - 1) * n + ((j + 1) % n);
          indices.push(k, o, k + n, o, o + n, k + n);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    add(g, c, (i) => tone[i]);
  }
  function finish() {
    for (const [mat, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      parts.forEach((g) => g.dispose());
    }
    batches.clear();
  }
  return { skin, line, oval, finish };
}
