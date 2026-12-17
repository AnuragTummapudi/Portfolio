// Adapt the two approved Sketchfab bind meshes, discarding unused and hidden surfaces.
import { Document, NodeIO } from "@gltf-transform/core";
import { prune, meshopt } from "@gltf-transform/functions";
import {
  EXTMeshoptCompression,
  KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { Color, MathUtils, Vector3 } from "three";
const io = new NodeIO(),
  doc = new Document(),
  buf = doc.createBuffer(),
  scene = doc.createScene();
const { smoothstep } = MathUtils;
const credit = [];
function attribute(type, array) {
  return doc.createAccessor().setType(type).setArray(array).setBuffer(buf);
}
const skeleton = doc.createSkin();
for (const part of [
  "back",
  "poll",
  "dock",
  ...["nearFore", "nearHind", "farFore", "farHind"].flatMap((k) =>
    ["Upper", "Joint", "Cannon", "Pastern", "Sole"].map((j) => k + j),
  ),
  "nearEar",
  "farEar",
]) {
  const joint = doc.createNode(part);
  scene.addChild(joint);
  skeleton.addJoint(joint);
}
skeleton.setInverseBindMatrices(
  attribute(
    "MAT4",
    new Float32Array(
      skeleton
        .listJoints()
        .flatMap(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    ),
  ),
);
for (const horse of [true, false]) {
  const src = await io.read(
    "models-src/dl/" +
      (horse ? "horse_rig" : "free_rigged_male_basemesh") +
      ".glb",
  );
  const root = src.getRoot();
  credit.push(root.getAsset().extras);
  for (const [part, m] of root.listMeshes().entries()) {
    const name = horse ? (part ? "hoof" : "coat") : part ? "eyes" : "portrait";
    const input = m.listPrimitives()[0],
      p = input.getAttribute("POSITION"),
      n = input.getAttribute("NORMAL"),
      ix = input.getIndices().getArray();
    const positions = [],
      normals = [],
      colors = [],
      indices = [],
      bones = [],
      weights = [];
    const lookup = new Map();
    const map = ([x, y, z]) =>
      horse
        ? [
            (-0.809 * x - 0.588 * z - 1.27) * 0.133,
            y * 0.14,
            (0.588 * x - 0.809 * z - 0.37) * 0.156,
          ]
        : [-z * 0.36 - 0.018, (y - 4.56) * 0.36 + 0.02, x * 0.36];
    function vertex(i) {
      if (lookup.has(i)) return lookup.get(i);
      const id = lookup.size;
      lookup.set(i, id);
      const [x, y, z] = map(p.getElement(i, [])),
        [a, b, c] = n.getElement(i, []),
        u = Math.abs(z);
      positions.push(x, horse ? y + 0.008 : y, z);
      normals.push(
        ...new Vector3(
          ...(horse
            ? [
                (-0.809 * a - 0.588 * c) / 0.133,
                b / 0.14,
                (0.588 * a - 0.809 * c) / 0.156,
              ]
            : [-c, b, a]),
        )
          .normalize()
          .toArray(),
      );
      const color = new Color();
      if (horse) {
        const front = x < 0;
        const leg = (z < 0 ? 0 : 2) + (front ? 0 : 1);
        const neck = smoothstep(-x, 0.48, 0.995) * smoothstep(y, 1.17, 1.64);
        const dock = smoothstep(x, 0.73, 0.795) * smoothstep(y, 1.12, 1.37);
        const parent = neck > 0 ? 1 : 2;
        const share = neck || dock;
        const limb =
          (1 - smoothstep(y, 0.69, 1.19)) *
          smoothstep(Math.abs(x), 0.22, 0.47) *
          smoothstep(u, 0.022, 0.082);
        const key = [0.079, 0.113, 0.197, 0.54, 0.99];
        let k = 0;
        while (k < 3 && y > key[k + 1]) k++;
        const f = smoothstep(y, key[k], key[k + 1]);
        if (y > 1.908 && x < -1.125 && u > 0.046) {
          const ear = smoothstep(y, 1.908, 1.977);
          bones.push(1, z < 0 ? 23 : 24, 0, 0);
          weights.push(1 - ear, ear, 0, 0);
        } else {
          bones.push(0, parent, 3 + 5 * leg + 4 - k, 3 + 5 * leg + 3 - k);
          weights.push(
            (1 - share) * (1 - limb),
            share * (1 - limb),
            limb * (1 - f),
            limb * f,
          );
        }
        color.setHex(part ? 0x382f29 : 0x67331e);
        if (!part) {
          if (x > 0.706 && y > 1 && u < 0.062) color.setHex(0x201713);
          if ((x + 1.261) ** 2 + (y - 1.75) ** 2 < 0.00057 && u > 0.097)
            color.setHex(0x160e0b);
          color.lerp(
            new Color(0x211b1c),
            Math.max(
              1 - smoothstep(y, 0.43, 0.81),
              smoothstep(-x, 1.26, 1.395) * (1 - smoothstep(y, 1.5, 1.65)),
            ),
          );
          color.multiplyScalar(
            (0.69 + 0.39 * smoothstep(y, 0.84, 1.54)) *
              (0.94 +
                0.085 * Math.cos(9 * x + 2 * y) +
                0.055 * Math.sin(19 * y + 7 * x)),
          );
        }
      } else {
        color.setHex(part ? 0x705748 : 0xbb805e);
        if (!part) {
          const beard =
            (1 -
              smoothstep(
                y,
                0.034 + 0.35 * (x + 0.102),
                0.061 + 0.31 * (x + 0.102),
              )) *
            smoothstep(-x, -0.03, 0.055);
          color.lerp(
            new Color(0x513527),
            beard * (0.53 + 0.12 * Math.sin(x * 2345 + z * 873)),
          );
          if (x < -0.085 && Math.abs(y - 0.042) < 0.009)
            color.lerp(new Color(0x893e32), 0.55);
          color.multiplyScalar(0.86 + 0.12 * b);
          if (
            Math.abs(y - 0.107) < 0.018 &&
            u > 0.015 &&
            u < 0.051 &&
            x < -0.06
          )
            color.multiplyScalar(0.68);
          if (y < 0.003 && x > 0) color.multiplyScalar(0.6);
        }
      }
      colors.push(...color.toArray());
      return id;
    }
    for (let i = 0; i < ix.length; i += 3) {
      const tri = ix.subarray(i, i + 3);
      if (!horse && tri.some((j) => p.getElement(j, [])[1] < 4.425)) continue;
      for (let j of tri) indices.push(vertex(j));
    }
    const pr = doc
      .createPrimitive()
      .setIndices(attribute("SCALAR", new Uint16Array(indices)));
    for (const [key, data] of [
      ["POSITION", positions],
      ["NORMAL", normals],
      ["COLOR_0", colors],
    ])
      pr.setAttribute(key, attribute("VEC3", new Float32Array(data)));
    const node = doc
      .createNode(name)
      .setMesh(doc.createMesh(name).addPrimitive(pr));
    scene.addChild(node);
    if (horse) {
      node.setSkin(skeleton);
      pr.setAttribute(
        "JOINTS_0",
        attribute("VEC4", new Uint16Array(bones)),
      ).setAttribute("WEIGHTS_0", attribute("VEC4", new Float32Array(weights)));
    }
    console.log(name, indices.length / 3);
  }
}
doc
  .getRoot()
  .setExtras({
    credit,
    changes:
      "Cropped, reoriented, recolored and rebound for riding. See CREDITS.txt.",
  });
await MeshoptEncoder.ready;
await doc.transform(
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16 }),
);
await io
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder })
  .write("public/models/mounted.glb", doc);
