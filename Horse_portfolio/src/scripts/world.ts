import {alpine, SUN, stitchRearEdge} from './alpine';
import { director, travel } from './direction';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { forest } from './forest';
import { createGrass } from './grass';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STATIONS } from './stations';
import { RIDE_LENGTH, seeded, terrainHeight, trailCenter } from './terrain';

/**
 * The ride: a continuous meadow and alpine basin. The horse and rider are carried in `carrier`,
 * which follows the ground, faces its direction of travel and moves with inertia toward the scroll target.
 */
export interface World {
  loaded: Promise<void>;
  landscape: Promise<void>;
  cull(): void;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  carrier: THREE.Group;
  muzzle: THREE.Vector3;
  /** target: metres along the path the scroll asks for. Returns what the gait needs. */
  update(target: number, dt: number, time: number, snap: boolean, altitude: number): { x: number; speed: number; accel: number; screenX: number };
  /** Trail posts: where each station's paper notice is pinned, and its width in metres. */
  notices: Map<string, { paper: THREE.Mesh; pin: THREE.Vector3; width: number; height: number; top: number }>;
  /** A world point in CSS pixels on screen. */
  toScreen(v: THREE.Vector3): { x: number; y: number };
  resize(width: number, height: number): void;
  setQuality(q: 'high' | 'low'): void;
}

const START_X = 0;

function texture(loader: THREE.TextureLoader, url: string, repeat: number, color = false) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorld(renderer: THREE.WebGLRenderer, quality: 'high' | 'low'): World {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x6c8191, 0.00115); // local canopy, with separate altitude scattering beyond
  const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 9100);
  const manager = new THREE.LoadingManager();
  const loaded = new Promise<void>(resolve => { manager.onLoad = resolve; });
  const loader = new THREE.TextureLoader(manager);

  // Light: the sky's own HDRI for fill and reflections, one warm low sun for shape and shadow.
  scene.add(new THREE.HemisphereLight(0xd9d2bd, 0x4a4a30, 0.35)); // stands in until the HDRI arrives
  new HDRLoader(manager).load('/world/sky-light.hdr', (hdr) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = 0.88; // the sun is behind; the sky does the fill on every camera-facing side
    hdr.dispose(); pmrem.dispose();
  });
  const sun = new THREE.DirectionalLight(0xffe0b6, 2.85);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // Bake the shared elevation into the meadow and the eroded track.
  const width = RIDE_LENGTH + 80, depth = 48, zNear = 16;
  const geo = new THREE.PlaneGeometry(width, depth, Math.round(width * 3), Math.round(depth * 3));
  geo.rotateX(-Math.PI / 2);
  geo.translate(START_X + RIDE_LENGTH / 2, 0, zNear - depth / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  // Match the coarser back edge of the basin at the far side of the camera.
  stitchRearEdge(pos);
  geo.computeVertexNormals();
  const ground = new THREE.MeshStandardMaterial({
    map: texture(loader, '/world/ground-color.webp', 1, true),
    normalMap: texture(loader, '/world/ground-normal.webp', 1),
    roughnessMap: texture(loader, '/world/ground-rough.webp', 1),
    normalScale: new THREE.Vector2(.64,.64),
  });
  const riderXZ = new THREE.Vector2();
  const dirt = texture(loader, '/world/rock-color.webp', 1, true);
  ground.onBeforeCompile = (shader) => {
    shader.uniforms.uRider = { value: riderXZ };
    shader.uniforms.uDirt = { value: dirt };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround; uniform sampler2D uDirt; uniform vec2 uRider;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(gHash(i), gHash(i+vec2(1,0)), f.x), mix(gHash(i+vec2(0,1)), gHash(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        vec2 gUv = vec2(vGround.x, -vGround.z) / 6.0; // same orientation as the plane's own UVs, so the normal map's tangent frame holds
        vec4 grassTex = texture2D(map, gUv);
        // break up the tiling: the same texture at a second, rotated scale
        vec4 grassTex2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vGround.xz / 17.0);
        vec3 meadow = mix(grassTex.rgb, grassTex2.rgb, 0.35 * gNoise(vGround.xz * 0.08));
        float edge = gNoise(vGround.xz*2.6)*.32 + gNoise(vGround.xz*.6)*.28;
        float wander = vGround.z - .26*sin(.15*vGround.x)-.12*sin(.42*vGround.x);
        float track = 1.-smoothstep(.43+edge,.88+edge,abs(wander));
        vec3 soil = texture2D(uDirt,vGround.xz/1.36).rgb*vec3(1.27,.94,.72);
        meadow *= mix(vec3(.37,.69,.33),vec3(.89,1.04,.75),gNoise(vGround.xz*.46));
        float wear = gNoise(vGround.xz*6.)*.25+gNoise(vGround.xz*12.)*.1;
        soil*=.72+wear*1.8;
        diffuseColor.rgb *= mix(meadow,soil,track*(.78+wear*.57));
        vec2 hoof=(vGround.xz-uRider)*vec2(1.15,2.7);
        diffuseColor.rgb *= 1.-.49*exp(-dot(hoof,hoof));`)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(normalMap, gUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale;
        normal = normalize(tbn * mapN);`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness * texture2D(roughnessMap, gUv).g;`);
  };
  // Order index strips along the trail. Restrict the draw range to a
  // conservative horizontal window, keeping shared normals at strip edges.
  const columns = geo.parameters.widthSegments, rows = geo.parameters.heightSegments;
  const perColumn = 6 * rows;
  const indices = geo.index!.array;
  const original = indices.slice();
  for (let col=0; col<columns; col++) {
    for (let row=0; row<rows; row++) {
      const from=(row*columns+col)*6;
      indices.set(original.subarray(from,from+6),col*perColumn+row*6);
    }
  }
  const terrain = new THREE.Mesh(geo, ground);
  terrain.name = "Trail ground";
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Boulders: displaced, textured stones seated into the slope, kept off the track.
  let rockGeo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
  rockGeo.deleteAttribute('normal'); rockGeo.deleteAttribute('uv');
  rockGeo = mergeVertices(rockGeo); // shared vertices, so the stone shades smooth instead of faceted
  const rp = rockGeo.attributes.position as THREE.BufferAttribute;
  const uv: number[] = [];
  for (let i = 0; i < rp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(rp, i);
    const n = 0.18 * Math.sin(v.x * 3.1 + v.y * 1.7) + 0.12 * Math.sin(v.z * 4.3 - v.x * 2.2) + 0.07 * Math.sin(v.y * 9.1 + v.z * 5.3) + 0.035 * Math.sin(v.x * 17.3 + v.y * 13.1) + 0.02 * Math.sin(v.z * 29.7 - v.y * 21.4);
    v.multiplyScalar(1 + n);
    // fractured faces: clip against a few fixed planes so the stone reads as rock, not a pebble
    for (const [px, py, pz, d] of [[0.7, 0.3, 0.6, 0.66], [-0.5, 0.6, 0.4, 0.62], [0.2, -0.2, -0.95, 0.7], [-0.8, 0.1, -0.4, 0.68], [0.1, 1, 0.1, 0.6], [0.6, 0.5, -0.6, 0.64], [-0.3, 0.2, 0.93, 0.72]]) {
      const k = v.x * px + v.y * py + v.z * pz;
      if (k > d) v.addScaledVector(new THREE.Vector3(px, py, pz).normalize(), d - k);
    }
    v.y = v.y > 0 ? v.y * 0.85 : v.y * 0.6; // flatter undersides, seated rather than balanced
    rp.setXYZ(i, v.x, v.y, v.z);
    uv.push(v.x * 0.5 + v.z * 0.35, v.y * 0.5);
  }
  rockGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rockGeo.computeVertexNormals();
  // Triplanar: the scan is projected along the world axes, so cut faces never smear the texture.
  const rockMat = new THREE.MeshStandardMaterial({ map: dirt, normalMap: texture(loader,'/world/rock-normal.webp',1), normalScale:new THREE.Vector2(.93,.93), color: 0xd8d2c4, roughness: 0.92 });
  rockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockPos; varying vec3 vRockN; varying float vBase;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBase=position.y; vRockPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        vRockN = normalize(mat3(modelMatrix * instanceMatrix) * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRockPos; varying vec3 vRockN; varying float vBase;`)
      .replace('#include <map_fragment>', `
        vec3 w = pow(abs(vRockN), vec3(4.0)); w /= w.x + w.y + w.z;
        vec3 rockTex = texture2D(map, vRockPos.zy / 2.2).rgb * w.x + texture2D(map, vRockPos.xz / 2.2).rgb * w.y + texture2D(map, vRockPos.xy / 2.2).rgb * w.z;
        float moss=smoothstep(.45,.87,rockTex.g+.32*vRockN.y-.26*vBase);
        diffuseColor.rgb *= rockTex * mix(vec3(1.),vec3(.41,.56,.21),moss);
        diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vBase)); // damp, darker where it meets the ground`)
      .replace('#include <normal_fragment_maps>',`
        vec3 detail=texture2D(normalMap,vRockPos.xy*.85+vRockPos.z*vec2(.28,.54)).xyz*2.-1.;
        normal=normalize(normal+.36*vec3(detail.xy,0.));`);
  };
  const random = seeded(7);
  const placed: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < 70 && placed.length < 46; i++) {
    const x = START_X - 30 + random() * (RIDE_LENGTH + 60);
    const foreground = random() < 0.22;
    const z = foreground ? 4 + random() * 4 : -3 - random() * 13;
    const size = foreground ? 0.2 + random() * 0.45 : 0.3 + Math.pow(random(), 2.4) * 1.5;
    p.set(x, terrainHeight(x, z) - size * 0.2, z);
    q.setFromEuler(new THREE.Euler(random() * 0.4, random() * Math.PI * 2, random() * 0.3));
    s.set(size * (0.85 + random() * 0.35), size * (0.8 + random() * 0.45), size * (0.8 + random() * 0.35));
    placed.push(m.compose(p, q, s).clone());
  }
  // Outcrops break the meadow edge. Smaller fragments collect at their feet.
  for(const [cx,cz,r] of [[-5,-4,1.45],[6,-6,1.2],[24,-5,1.8],[39,-8,2],[48,-5,1.25],[67,-6,1.9],[89,-6,1.3],[99,-4,1.3]]){
    for(let i=0;i<18;i++){
      const x=cx+(random()-.5)*5,z=cz+(random()-.5)*3;
      const size=r*(1-i/18)**2+.08;
      p.set(x,terrainHeight(x,z)-size*.19,z);
      q.setFromEuler(new THREE.Euler(.18,random()*6,.26));
      placed.push(m.compose(p,q,s.set(size*1.35,size*.87,size)).clone());
    }
  }
  for(let i=0;i<225;i++){
    const x=random()*116-8,z=trailCenter(x)+(random()>.5?1:-1)*(.34+random()*.74);
    const size=.025+random()**4*.095;
    p.set(x,terrainHeight(x,z),z);
    placed.push(m.compose(p,q,s.set(size,size*.46,size*.72)).clone());
  }
  // Cull stones in local groups, keeping tiny scree out of the shadow pass.
  const cells = new Map<number,THREE.Matrix4[]>();
  for(const placement of placed){
    const cell=Math.floor(placement.elements[12]/18);
    const list=cells.get(cell) ?? [];
    list.push(placement);
    cells.set(cell,list);
  }
  const gravel=new THREE.IcosahedronGeometry(1,0);
  for(const list of cells.values()){
    for(const small of [true,false]){
      const batch=list.filter(m=>(m.getMaxScaleOnAxis()<.13)===small);
      if(!batch.length)continue;
      const rocks=new THREE.InstancedMesh(small?gravel:rockGeo,rockMat,batch.length);
      batch.forEach((mat,i)=>rocks.setMatrixAt(i,mat));
      rocks.castShadow=!small;
      rocks.receiveShadow=true;
      scene.add(rocks);
    }
  }

  let range: Awaited<ReturnType<typeof alpine>> | undefined;
  const landscape=alpine(scene,ground.map!,pos).then(result=>{ range=result;range.quality(quality==='low'); });
  const grass=createGrass(scene);
  const woods=forest(scene);

  // Trail posts: a weathered post and board beside the path, a paper notice pinned to the board.
  // When the horse arrives, the notice leaves the board and becomes the station's card (see stations-ui.ts).
  const wood = new THREE.MeshStandardMaterial({ color: 0x5b4836, roughness: 0.95 });
  const board = new THREE.MeshStandardMaterial({ color: 0x6e5a45, roughness: 0.9 });
  const notices: World['notices'] = new Map();
  for (const station of STATIONS) {
    const z = -2.4, ground = terrainHeight(station.x, z);
    const post = new THREE.Group();
    post.position.set(station.x, ground, z);
    post.rotation.set(0.015, -0.06, -0.025); // set by hand years ago, never quite plumb
    const pole = new THREE.Mesh(new RoundedBoxGeometry(0.13, 1.95, 0.13, 2, 0.02), wood);
    pole.position.y = 0.97 - 0.22; // sunk into the ground
    const plank = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.52, 0.045, 2, 0.012), board);
    plank.position.set(0, 1.36, 0.09);
    const [w, h] = station.sheet;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: station.paper, roughness: 1, side: THREE.DoubleSide })); // the card's own shape, so the lift never changes it
    paper.position.set(0, 1.36, 0.115);
    paper.rotation.z = -0.03;
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: station.pin, roughness: 0.4, metalness: station.brass ? 0.7 : 0 }));
    pinHead.position.set(0, 1.36 + h / 2 - 0.015, 0.12);
    for (const m of [pole, plank, paper, pinHead]) { m.castShadow = true; m.receiveShadow = true; post.add(m); }
    scene.add(post);
    post.updateMatrixWorld(true);
    notices.set(station.id, { paper, pin: pinHead.getWorldPosition(new THREE.Vector3()), width: w, height: h, top: paper.position.y + h / 2 });
  }

  const carrier = new THREE.Group();
  carrier.rotation.order = 'YZX'; // yaw, then pitch about the horse's own flank axis
  scene.add(carrier);

  const ride = travel(), frame = director(camera);
  const ndc = new THREE.Vector3();

  function setQuality(q: 'high' | 'low') {
    grass.quality(q==='low');
    quality=q; range?.quality(q==='low');
    const size = q === 'high' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
  }
  setQuality(quality);
  const lightRight=new THREE.Vector3().crossVectors(camera.up,SUN).normalize();
  const lightUp=new THREE.Vector3().crossVectors(SUN,lightRight);

  return {
    loaded, landscape, scene, camera, carrier, muzzle:grass.muzzle, setQuality, notices,
    cull(){range?.cull(camera);},
    toScreen(v) {
      ndc.copy(v).project(camera);
      return { x: (ndc.x + 1) / 2 * innerWidth, y: (1 - ndc.y) / 2 * innerHeight };
    },
    resize(w, h) {
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 46 : 30; // portrait phones see the same ground band, taller
      camera.updateProjectionMatrix();
    },
    update(target, dt, time, snap, altitude) {
      const { x, v, yaw, accel } = ride(START_X + target, dt, snap);
      // Pitch from the ground under the front and hind hooves.
      const reach = 0.53 * -Math.cos(yaw);
      const front = terrainHeight(x + reach, 0), hind = terrainHeight(x - reach, 0);
      carrier.position.set(x, (front + hind) / 2, 0);
      carrier.rotation.set(0, yaw, -Math.atan2(front - hind, 1.06));

      const speed = Math.abs(v);
      frame(x, v, dt, snap, altitude);

      const halfAngle=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
      const yawAngle=Math.abs(Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]));
      const extent=(camera.position.z+32)*Math.tan(Math.min(1.45,yawAngle+halfAngle))+14;
      const left=Math.max(0,Math.floor((camera.position.x-extent+40)*columns/width));
      const right=Math.min(columns,Math.ceil((camera.position.x+extent+40)*columns/width));
      geo.setDrawRange(left*perColumn,(right-left)*perColumn);

      // Quantize in light space to avoid sub-texel crawl over stationary rocks.
      const texel=(sc.right-sc.left)/sun.shadow.mapSize.x;
      const anchor=sun.target.position.copy(carrier.position);
      for(const axis of [lightRight,lightUp]){
        const coord=anchor.dot(axis);
        anchor.addScaledVector(axis,Math.round(coord/texel)*texel-coord);
      }
      sun.position.copy(anchor).addScaledVector(SUN,40);
      riderXZ.set(x,0);
      grass.update(time);
      woods.update(time);
      ndc.copy(carrier.position).project(camera);
      return { x, speed, accel, screenX: (ndc.x + 1) / 2 };
    },
  };
}
