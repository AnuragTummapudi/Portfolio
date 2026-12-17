import * as T from "three";
import { canopy } from "../scripts/forest";
import { seeded } from "../scripts/terrain";
import { gates, finish } from "./course";

const centre = finish / 2;
const wearLength = finish + 50;
const { abs, max, sin, cos, min } = Math;
// A graded field made by cutting into the hills behind both banks.
function elevation(x: number, z: number) {
  const outside = max(0, abs(x) - 46, abs(z + centre) - centre - 61);
  const r = min(1, outside * 0.013);
  return (
    r *
      (17 +
        4.4 * sin(x * 0.054 - z * 0.031) +
        6.24 * cos(z * 0.039 - x * 0.025) +
        3.5 * sin(x * 0.081 + z * 0.043) +
        1.33 * sin(x * 0.19 + z * 0.081) * cos(z * 0.18) +
        4.24 * sin(z * 0.014 + x * 0.012)) +
    0.045 * r * r * outside
  );
}
export function ground(
  root: T.Group,
  soil: T.Texture,
  grass: T.Texture,
  clock: { value: number },
  low: boolean,
) {
  for (const tex of [grass, soil]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = low ? 2 : 8;
  }
  // The harrow has been through once, with hoofprints from earlier heats
  // following the same lateral route in each lane. Bake the full pack at startup.
  const wear = document.createElement("canvas");
  wear.width = 512;
  wear.height = 4096;
  const ctx = wear.getContext("2d")!;
  ctx.fillStyle = "#888";
  ctx.fillRect(0, 0, 512, 4096);
  const noise = seeded(921);
  for (let lane = -2; lane <= 2; lane++) {
    let previous = { x: 0, s: 0 };
    for (const gate of [...gates, { s: finish + 30, x: 0 }]) {
      for (let j = previous.s; j < gate.s; j += 0.08) {
        const f = (j - previous.s) / (gate.s - previous.s);
        const track = previous.x + (gate.x - previous.x) * f * f * (3 - 2 * f);
        const u =
            256 +
            (track +
              lane * (2.74 + 0.26 * cos(6.28 * f)) +
              0.22 * sin(j * 0.39 + lane)) *
              20,
          v = (j * wear.height) / wearLength;
        ctx.fillStyle = "rgba(42,24,17,.028)";
        ctx.beginPath();
        ctx.ellipse(u, v, 8 + noise() * 24, 4, 0, 0, 6.29);
        ctx.fill();
        for (let n = 0; n < 3; n++) {
          const x = u + (noise() + noise() + noise() - 1.5) * 17;
          const y = v + noise() * 5;
          ctx.lineWidth = 0.5 + noise() * 1.7;
          ctx.strokeStyle =
            noise() > 0.23 ? "rgba(52,32,16,.63)" : "rgba(239,204,159,.62)";
          ctx.beginPath();
          ctx.ellipse(x, y, 1.4, 1.95, noise() - 0.5, 0.35, 5.45);
          ctx.stroke();
        }
      }
      previous = gate;
    }
  }
  const tracks = new T.CanvasTexture(wear);
  tracks.flipY = false;
  tracks.wrapS = T.RepeatWrapping;
  tracks.anisotropy = low ? 2 : 8;
  const dirt = new T.MeshStandardMaterial({ map: soil, roughness: 0.98 });
  // The secondary sampler is attached at shader compilation, outside Material.map.
  dirt.addEventListener("dispose", () => {
    grass.dispose();
    tracks.dispose();
  });
  dirt.onBeforeCompile = (shader) => {
    shader.uniforms.tracks = { value: tracks };
    shader.uniforms.meadow = { value: grass };
    shader.vertexShader =
      "varying vec3 site;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   site=position;`,
      );
    shader.fragmentShader =
      "varying vec3 site;uniform sampler2D tracks;uniform sampler2D meadow;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
   vec2 p=site.xz;
   vec2 uv=p*vec2(1.,-1.)/6.;
   vec3 fine=texture2D(map,uv).rgb;
   vec3 churn=texture2D(map,uv.yx*.328).rgb;
   vec3 rough=texture2D(meadow,uv).rgb;
   float wash=texture2D(meadow,p*.013).r;
   float trench=abs(p.x);
   float rake=.95+.052*sin(p.x*1.4+.19*sin(p.y*.14))+.018*sin(p.x*37.+p.y*.068);
   vec3 footing=mix(fine,churn,.24)*rake*(1.12-.85*wash)*vec3(.54,.43,.35);
   float wheel=abs(mod(trench-.36+.07*sin(p.y*.13),2.4)-1.2);
   footing*=1.-.13*(1.-smoothstep(.046,.12,wheel));
   footing*=.85+.31*texture2D(map,uv*.15).r;
   footing*=.88+.19*smoothstep(.15,.62,churn.r);
   footing*=1.-.31*smoothstep(9.8,12.,abs(p.x));
   footing*=.87+.32*smoothstep(.9,4.7,trench);
   vec3 marks=texture2D(tracks,vec2(.5+p.x/25.6,-p.y/${wearLength.toFixed(1)})).rgb;
   footing*=mix(vec3(1.),marks*1.74+.062,.84);
   footing*=.92+texture2D(map,uv*2.2).r*.18;
   float edge=max(abs(p.x)-11.24,abs(p.y+${centre.toFixed(1)})-${(centre + 49).toFixed(1)});
   vec3 gravel=mix(footing,rough*vec3(.86,1.08,.85),smoothstep(-.31,.8,edge+churn.r-.4));
   float broad=step(10.6,trench);
   float feather=.044+(fine.r-.47)*.079;
   float bleed=.022+fwidth(p.x)*.47;
   float chalk=1.-smoothstep(feather-.5*bleed,feather+bleed,abs(10.89-trench));
   float line=min(abs(p.y+1.38),abs(p.y+${finish.toFixed(1)}));
   float post=1.-smoothstep(.11,.18+fwidth(p.y),line-fine.r*.075);
   float stripe=1.-smoothstep(.02,.05+fwidth(p.y),abs(line-.37));
   float paint=max(chalk*(.52+.47*broad),max(post,stripe)*.98)*step(abs(p.y+${centre.toFixed(1)}),${(centre + 17).toFixed(1)})*step(abs(p.x),10.96);
   gravel=mix(gravel,vec3(.944,.865,.712),paint*(.81+.21*fine.r));
   float bank=abs(p.x);
   float sideShadow=smoothstep(11.6,14.,bank)*(1.-smoothstep(23.,30.,bank));
   gravel*=1.-.51*sideShadow;
   float meadowTint = texture2D(meadow,p*.022+vec2(.24,.38)).g;
   float light = smoothstep(.065,.32,meadowTint*.6+wash*.5);
   gravel *= mix(vec3(.67,.73,.83),vec3(1.14,1.08,1.),light);
   gravel *= .85 + .31*smoothstep(.11,.67,texture2D(map,uv*.043).g);
   diffuseColor.rgb*=gravel;
  `,
      );
  };
  // Denser sections on the track and banks, coarser behind the tree crowns.
  const geo = new T.PlaneGeometry(800, 1056, 170, 216);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -centre);
  const p = geo.attributes.position;
  // Extend the outer bands to overlap the borrowed Alpine sectors beyond 590 m.
  const stretch = (v: number, near: number) =>
    v + Math.sign(v) * max(0, abs(v) - near) * 1.64;
  for (let i = 0; i < p.count; i++) {
    const x = stretch(p.getX(i), 151);
    const z = stretch(p.getZ(i) + centre, centre + 117) - centre;
    p.setXYZ(i, x, elevation(x, z), z);
  }
  geo.computeVertexNormals();
  const field = new T.Mesh(geo, dirt);
  field.name = "Scarified footing";
  field.receiveShadow = true;
  root.add(field);

  const rand = seeded(93204);
  const matrix = new T.Matrix4(),
    v = new T.Vector3(),
    tint = new T.Color();
  for (let batch = 0; batch < 3; batch++) {
    const { g, mat } = canopy(743 + batch);
    const trees = new T.InstancedMesh(g, mat, low ? 810 : 1450);
    trees.name = "Fir bank";
    for (let i = 0; i < trees.count; i++) {
      let x, z;
      if (i % 3 === 1) {
        x = rand() * 370 - 185;
        z = (rand() > 0.5 ? -finish - 76 : 76) + (rand() - 0.5) * 58;
      } else {
        x = (rand() > 0.5 ? -1 : 1) * (53 + 104 * rand() ** 1.43);
        z = rand() * (finish + 176) - finish - 88;
      }
      if (abs(z + centre) < centre + 61 && abs(x) < 46) x += x > 0 ? 48 : -48;
      const h = Math.max(
        1.3,
        4.2 + 12 * rand() ** 1.5 + 4.6 * sin(z * 0.13) * sin(x * 0.106),
      );
      const width = h * (0.71 + rand() * 0.55);
      matrix
        .makeRotationY(rand() * Math.PI)
        .scale(v.set(width, h, width))
        .setPosition(x, elevation(x, z) - 0.87, z);
      trees.setMatrixAt(i, matrix);
      trees.setColorAt(i, tint.setScalar(0.47 + rand() * 1.1));
    }
    root.add(trees);
  }
  // Tufts are anchored at the edge, never in the playable lane.
  const stems: number[] = [],
    tones: number[] = [];
  for (let i = 0; i < (low ? 5500 : 14500); i++) {
    const x = (11.45 + rand() * 1.23) * (i % 2 ? 1 : -1),
      z = rand() * (finish + 71) - finish - 35;
    const size = 0.07 + rand() * 0.3;
    const color = new T.Color(rand() < 0.42 ? 0x999c4a : 0xc6ad74);
    stems.push(
      x,
      0,
      z,
      x + 0.05,
      0,
      z + 0.045,
      x + size * (rand() - 0.43),
      size,
      z + size * 0.4,
    );
    tones.push(
      0.072,
      0.065,
      0.019,
      0.07,
      0.082,
      0.015,
      color.r,
      color.g,
      color.b,
    );
  }
  const fringe = new T.BufferGeometry();
  fringe.setAttribute("position", new T.Float32BufferAttribute(stems, 3));
  fringe.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  const blades = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  blades.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader =
      "uniform float clock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   transformed.z+=.23*position.y*sin(position.z*1.89+clock*2.04);`,
      );
  };
  root.add(new T.Mesh(fringe, blades));
}
