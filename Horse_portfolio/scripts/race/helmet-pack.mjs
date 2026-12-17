// Run after helmet.py to reduce 28 editable parts to three batches.
import {NodeIO} from '@gltf-transform/core';
import {join, prune, meshopt} from '@gltf-transform/functions';
import {EXTMeshoptCompression, KHRMeshQuantization} from '@gltf-transform/extensions';
import {MeshoptEncoder} from 'meshoptimizer';
const io = new NodeIO();
const file = 'public/race/helmet.glb';
const doc = await io.read(file);
await MeshoptEncoder.ready;
for (const material of doc.getRoot().listMaterials()) material.setDoubleSided(true);
await doc.transform(
  join(),prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 }),
);
await io.registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  .write(file,doc);
