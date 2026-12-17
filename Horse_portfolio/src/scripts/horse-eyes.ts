import * as T from "three";

// Socket centre and axes measured on the decoded bay, relative to the poll.
// Work in millimetres so the curved surface extends under the entire rim.
const centre = new T.Vector3(-755, 422, 104);
const across = new T.Vector3(0.819, 0.159, 0.551).normalize();
const outward = new T.Vector3(-0.495, -0.289, 0.819).normalize();
const up = new T.Vector3().crossVectors(outward, across).normalize();
across.crossVectors(up, outward);

function sockets() {
  const open: number[] = [],
    shut: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const columns = 36;
  const point = new T.Vector3();
  for (const side of [-1, 1]) {
    for (let i = 0; i <= columns; i++) {
      const start = open.length / 3;
      const x = -28 + (52 * i) / columns;
      const arc = Math.pow(Math.max(0, 1 - ((x + 2) / 21) ** 2), 0.68);
      const seam = 0.11 * x - 4.1 * arc;
      const lower = seam - 6.35 * arc,
        upper = seam + 14.6 * arc;
      function vertex(y: number, closedY: number, rim: number, roll = 0) {
        function place(buffer: number[], height: number) {
          const z = 5.8 - (x * x + height * height) / 51 + roll;
          point
            .copy(across)
            .multiplyScalar(x)
            .addScaledVector(up, height)
            .addScaledVector(outward, z);
          point.add(centre).multiplyScalar(0.001);
          buffer.push(point.x, point.y, side * point.z);
        }
        place(open, y);
        place(shut, closedY);
        uv.push(x, rim);
      }
      // Both lids and the cornea share an unbroken surface. The upper lid
      // travels farther and the wet lower margin rolls up to meet it.
      vertex(-24, -24, -4);
      vertex(lower - 6, seam - 6, -3);
      vertex(lower - 2.4, seam - 2.4, -2, 0.85);
      vertex(lower - 0.8, seam - 0.8, -1, 0.7);
      vertex(lower, seam, -0.5);
      for (let j = 0; j <= 12; j++) {
        vertex(T.MathUtils.lerp(lower, upper, j / 12), seam, 0);
      }
      vertex(upper, seam, 0.5);
      vertex(upper + 0.9, seam + 0.9, 1, 1.35);
      vertex(upper + 2.3, seam + 3, 2, 1.56);
      vertex(upper + 3.8, seam + 6, 3, 0.55);
      vertex(upper + 5.3, seam + 10.5, 4, 0.5);
      vertex(upper + 8.2, seam + 15, 4.6, 0.22);
      vertex(24, 24, 5);
      if (!i) continue;
      const stride = open.length / 3 - start;
      for (let b = start; b < start + stride - 1; b++) {
        const a = b - stride;
        if (side > 0) indices.push(a, b, a + 1, b, b + 1, a + 1);
        else indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("position", new T.Float32BufferAttribute(open, 3));
  g.computeVertexNormals();
  const closed = new T.BufferGeometry();
  closed.setIndex(indices);
  closed.setAttribute("position", new T.Float32BufferAttribute(shut, 3));
  closed.computeVertexNormals();
  g.morphAttributes.position = [
    closed.attributes.position as T.BufferAttribute,
  ];
  g.morphAttributes.normal = [closed.attributes.normal as T.BufferAttribute];
  return g;
}

export function fitEyes(neck: T.Group) {
  const material = new T.MeshStandardMaterial();
  material.onBeforeCompile = (shader) => {
    // Sample the iris in fixed head coordinates, so the lids slide over it.
    shader.uniforms.eyeUp = { value: up };
    shader.uniforms.eyeCentre = { value: centre };
    shader.vertexShader =
      "uniform vec3 eyeUp, eyeCentre; varying vec3 eyeCoord;\n" +
      shader.vertexShader.replace(
        "#include <morphtarget_vertex>",
        `#include <morphtarget_vertex>
      vec3 localEye = vec3(transformed.xy,abs(transformed.z))*1000.-eyeCentre;
      eyeCoord = vec3(uv.x,dot(localEye,eyeUp),uv.y);
      // Keep the reflection on the curved cornea as the lids approach.
      if(uv.y==0.){
        vec3 cornea = localEye + vec3(-8.1,-1.35,18.9);
        cornea.z *= sign(transformed.z);
        vNormal = normalize(normalMatrix*cornea);
      }`,
      );
    shader.fragmentShader =
      "varying vec3 eyeCoord;\n" +
      shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      vec2 iris = eyeCoord.xy + vec2(2.4,0.5);
      float rim = abs(eyeCoord.z);
      float radius = length(iris);
      float angle = atan(iris.y,iris.x);
      float fibres = sin(73.*angle+radius*.32)*sin(33.*angle+radius*.28);
      fibres *= 1.-smoothstep(.23,1.4,fwidth(radius));
      vec2 aperture = iris/vec2(11.3,4.6);
      aperture.y += .058*smoothstep(0.,3.,iris.y)*(sin(iris.x*1.45)+.4*sin(iris.x*2.4));
      float pupil = mix(length(aperture),length(aperture*aperture),.64);
      float shade = 1.-smoothstep(1.,12.,iris.y)*.83;
      vec3 chestnut = vec3(.051,.020,.007)*shade*(.92+.28*fibres);
      vec3 pigment = mix(chestnut,vec3(.009,.004,.003),smoothstep(11.,15.,radius));
      diffuseColor.rgb = mix(vec3(.0017,.0012,.001),pigment,smoothstep(.78,1.18,pupil));
      roughnessFactor = .105;
      float detail = 1.-smoothstep(.19,.72,fwidth(eyeCoord.x));
      if(rim>.25){
        float fold = exp(-9.*(rim-3.)*(rim-3.));
        float pores = fract(sin(dot(floor(eyeCoord.xy*4.),vec2(13.12,41.71)))*3873.7)-.5;
        vec3 skin = mix(vec3(.008,.004,.003),vec3(.07,.028,.015),smoothstep(.7,4.7,rim));
        diffuseColor.rgb = skin*(1.-.24*fold+.21*detail*pores);
        roughnessFactor = eyeCoord.z<0. && rim<1. ? .3 : .73;
      }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      if(rim<.25){
        vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float film = smoothstep(-.1,.27,reflected.y);
        float sky = smoothstep(.24,.78,reflected.y);
        outgoingLight += vec3(.19,.26,.34)*(.12*film+.18*sky);
      }
      #include <opaque_fragment>`,
        );
  };
  const eyes = new T.Mesh(sockets(), material);
  eyes.name = "Bay eyes";
  eyes.receiveShadow = true;
  neck.add(eyes);
  return (time: number) => {
    const cycle = time % 17.3;
    const t = cycle - (cycle < 6 ? 3.1 : cycle < 12 ? 9.7 : 14.2);
    const { smoothstep } = T.MathUtils;
    eyes.morphTargetInfluences![0] =
      smoothstep(t, 0, 0.092) * (1 - smoothstep(t, 0.122, 0.278));
  };
}
