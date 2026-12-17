import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seeded } from "../scripts/terrain";

// Sampled from the bay's dorsal ridge in the unrotated poll frame.
// The back third slips into the withers, where the two skin weights meet.
const crest = new T.CatmullRomCurve3([
  new T.Vector3(-0.656, 0.627, 0),
  new T.Vector3(-0.473, 0.606, 0),
  new T.Vector3(-0.37, 0.555, 0),
  new T.Vector3(-0.249, 0.488, 0),
  new T.Vector3(-0.116, 0.4, 0),
  new T.Vector3(0.038, 0.316, 0),
  new T.Vector3(0.2, 0.226, 0),
]);

// The centre lock passes over one side and under the other on each turn.
// Fine outer strands use the same path so the lighting follows each crossing.
export function plait(neck: T.Group) {
  const pieces: T.BufferGeometry[] = [];
  const random = seeded(1273);
  for (let i = 0; i < 3; i++) {
    const points = [];
    for (let n = 0; n <= 240; n++) {
      const t = n / 240;
      const point = crest.getPointAt(t);
      // Smaller, tighter crossings near the poll. Vary the tension and
      // carry the weight of the plait slightly to one side of the crest.
      const rhythm = 6.2 * t - 0.85 * t * t + 0.038 * Math.sin(24 * t);
      const a = 2 * Math.PI * (rhythm + i / 3);
      const gather =
        T.MathUtils.smoothstep(t, 0, 0.09) *
        (1 - T.MathUtils.smoothstep(t, 0.86, 1));
      point.z +=
        (0.029 * Math.sin(a) + 0.007 * Math.sin(13 * t) - 0.009) * gather;
      point.y +=
        (0.02 + 0.012 * Math.sin(2 * a) + 0.003 * Math.cos(51 * t + i)) *
          gather -
        0.015 * (1 - gather);
      points.push(point);
    }
    const curve = new T.CatmullRomCurve3(points);
    pieces.push(new T.TubeGeometry(curve, 228, 0.018, 12));
    for (let hair = 0; hair < 9; hair++) {
      const phase = random() * 6.283;
      const strand = points.map((p, j) => {
        const a = j * 0.063 + phase;
        const radius =
          0.0185 +
          0.003 * Math.cos(phase + j * 0.16) +
          0.001 * Math.sin(0.37 * j);
        return p
          .clone()
          .add(
            new T.Vector3(
              0.004 * Math.cos(a),
              radius * Math.cos(a),
              radius * Math.sin(a),
            ),
          );
      });
      pieces.push(
        new T.TubeGeometry(new T.CatmullRomCurve3(strand), 152, 0.00083, 3),
      );
    }
  }
  const hair = new T.MeshStandardMaterial({ color: 0x291d18, roughness: 0.63 });
  hair.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 flow;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nflow=uv;",
      );
    shader.fragmentShader =
      "varying vec2 flow;\n" +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
        #include <roughnessmap_fragment>
        float twist = flow.y * 6.283 + .13 * sin(flow.x * 47.);
        float fibre = sin(22.*twist) * cos(7.*twist) + .58*sin(9.*twist+17.*flow.x);
        float vis = 1.-smoothstep(.015,.067,fwidth(flow.y));
        roughnessFactor += fibre * vis * .15;
        diffuseColor.rgb *= 1. + .38*vis*fibre;
      `,
      );
  };
  const braid = new T.Mesh(mergeGeometries(pieces), hair);
  for (const g of pieces) g.dispose();
  braid.name = "Running plait";
  braid.castShadow = braid.receiveShadow = true;
  neck.add(braid);
}

// The ears and forearms share a skinned mesh. Classify by bind position so
// ear triangles disappear with the head, without hiding hands or reins.
export function ridingGloves(
  skin: T.MeshStandardMaterial,
  inside: { value: number },
) {
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.inSaddle = inside;
    shader.vertexShader =
      "varying vec3 bindSurface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        bindSurface = position;
        // Close the fingertips behind the return strip before skinning.
        float curl = (1.-smoothstep(.13,.157,abs(position.x))) *
          smoothstep(.422,.435,position.z) * (1.-smoothstep(.44,.461,position.z));
        transformed.x += sign(position.x) * .011 * curl;
        transformed.z -= .003 * curl;
      `,
      );
    shader.fragmentShader =
      "uniform float inSaddle; varying vec3 bindSurface;\n" +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
        #include <roughnessmap_fragment>
        if(inSaddle>.5 && bindSurface.y>.47) discard;
        float wrist = bindSurface.z + (bindSurface.y-.21)*.18;
        if(wrist>.319){
          vec3 grainP = bindSurface*vec3(380.,610.,540.);
          float pore = fract(sin(dot(floor(grainP),vec3(13.1,71.43,25.75)))*374.2);
          float edge = 1.-smoothstep(.001,.0021,abs(wrist-.326));
          float piping = 1.-smoothstep(.00055,.0014,abs(wrist-.35));
          float seam = smoothstep(.351,.354,wrist);
          vec3 leather = mix(vec3(.043,.022,.012),vec3(.014,.009,.008),seam);
          leather*= .81+.33*pore;
          diffuseColor.rgb=leather+vec3(.32,.19,.065)*(piping+.49*edge);
          roughnessFactor=.54+.12*pore;
        }
      `,
      );
  };
}
