import * as T from "three";
import { SUN } from "../scripts/alpine";
import { seeded } from "../scripts/terrain";

// Borrow only the distant part of the actual valley. Independent draw ranges leave
// trail culling intact and share its uploaded buffers and material uniforms.
export function theatre(trail: T.Scene, low: boolean) {
  const scene = new T.Scene(),
    root = new T.Group();
  scene.add(root);
  scene.environment = trail.environment;
  scene.environmentIntensity = 0.79;
  scene.fog = new T.FogExp2(0xdad5c9, 0.0037);
  const borrowed: T.BufferGeometry[] = [];
  for (const o of trail.children) {
    if (o.name === "Alpine sky") scene.add(o.clone());
    if (o.name !== "Alpine sector" || !(o instanceof T.Mesh)) continue;
    const source = o.geometry as T.BufferGeometry;
    const geo = new T.BufferGeometry();
    for (const [key, a] of Object.entries(source.attributes))
      geo.setAttribute(key, a);
    geo.setIndex(source.index);
    const count = source.index!.count;
    const skip = (count > 50000 ? 120 : 60) * 6 * (count > 50000 ? 64 : 32);
    geo.setDrawRange(skip, count - skip);
    const sector = new T.Mesh(geo, o.material);
    sector.renderOrder = 4;
    sector.frustumCulled = false;
    scene.add(sector);
    borrowed.push(geo);
  }
  const sun = new T.DirectionalLight(0xffe1b8, 3.55);
  const light = new T.HemisphereLight(0xd1e1ff, 0x8c5840, 0.66);
  scene.add(light, sun, sun.target);
  sun.castShadow = true;
  const size = low ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.bias = -0.00027;
  sun.shadow.normalBias = 0.025;
  const sc = sun.shadow.camera;
  Object.assign(sc, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.5,
    far: 110,
  });
  sc.updateProjectionMatrix();
  function follow(s: number) {
    sun.target.position.set(
      0,
      0,
      (-Math.floor(((s + 5) * size) / 44) * 44) / size,
    );
    sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
  }
  function dispose() {
    sun.shadow.dispose();
    for (const geo of borrowed) {
      // Detach borrowed attributes before disposing this VAO.
      geo.setIndex(null);
      for (const key in geo.attributes) geo.deleteAttribute(key);
      geo.dispose();
    }
    const keep = new Set<T.Material>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    const scan = (o: T.Object3D, set: Set<T.Material>) => {
      if (
        o instanceof T.Mesh ||
        o instanceof T.Points ||
        o instanceof T.Sprite ||
        o instanceof T.Line
      ) {
        for (const m of [o.material].flat()) set.add(m);
      }
    };
    trail.traverse((o) => scan(o, keep));
    root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line)
        o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
      scan(o, materials);
    });
    for (const m of materials)
      if (!keep.has(m)) {
        for (const v of Object.values(m))
          if (v instanceof T.Texture) textures.add(v);
        if (m instanceof T.ShaderMaterial)
          for (const u of Object.values(m.uniforms))
            if (u.value instanceof T.Texture) textures.add(u.value);
        m.dispose();
      }
    for (const tex of textures) tex.dispose();
    scene.clear();
    root.clear();
  }
  return { root, scene, follow, dispose };
}

export function footing(root: T.Group) {
  const random = seeded(35);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < 120; i++) {
    const x = 18 + random() * 28,
      y = 18 + random() * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 7 + random() * 11);
    g.addColorStop(0, "rgba(255,250,238,.15)");
    g.addColorStop(1, "rgba(255,250,238,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const map = new T.CanvasTexture(canvas);
  const count = 190;
  const material = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map,
    color: 0xe3bc92,
    opacity: 0.31,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, count);
  const clods = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.018),
    new T.MeshLambertMaterial({ color: 0x865534 }),
    count,
  );
  mesh.frustumCulled = clods.frustumCulled = false;
  root.add(mesh, clods);
  const temp = new T.Object3D();
  const clouds = Array.from({ length: count }, () => ({
    v: new T.Vector3(),
    p: new T.Vector3(),
    t: 2,
    size: 1,
    rotation: 0,
  }));
  let n = 0;
  function strike(pos: T.Vector3, speed: number, low: boolean) {
    if (speed < 0.9) return;
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const d = clouds[n++ % count];
      d.p.copy(pos);
      d.t = 0;
      d.size = (0.31 + random() * 1.23) * Math.min(1, speed / 9);
      d.rotation = random() * 6.28;
      d.v.set(
        random() * 1.5 - 0.51,
        0.25 + random() * 0.66,
        0.18 + random() * speed * 0.13,
      );
    }
  }
  function update(dt: number, camera: T.Camera) {
    let j = 0,
      k = 0;
    for (const d of clouds) {
      if ((d.t += dt) > 0.87) continue;
      const t = d.t;
      temp.position.copy(d.p).addScaledVector(d.v, t);
      temp.quaternion.copy(camera.quaternion);
      temp.rotateZ(d.rotation + t * 0.63);
      temp.scale.setScalar(
        d.size * Math.pow(Math.sin((t / 0.87) * Math.PI), 0.84),
      );
      temp.scale.x *= 1.25 + 0.45 * Math.sin(d.rotation);
      temp.updateMatrix();
      mesh.setMatrixAt(j++, temp.matrix);
      if (t < 0.35) {
        temp.position.copy(d.p).addScaledVector(d.v, t * 2.6);
        temp.position.y -= 4.9 * t * t;
        temp.scale.set(0.65, 1, 1.4);
        temp.updateMatrix();
        clods.setMatrixAt(k++, temp.matrix);
      }
    }
    mesh.count = j;
    clods.count = k;
    mesh.instanceMatrix.needsUpdate = clods.instanceMatrix.needsUpdate = true;
  }
  return { strike, update, reset: () => clouds.forEach((d) => (d.t = 2)) };
}
