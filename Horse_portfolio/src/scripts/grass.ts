import * as T from 'three';
import {seeded,terrainHeight,trailCenter} from './terrain';
import {STATIONS} from './stations';

const {sin,cos,abs}=Math;
type Plant = 'sward'|'oats'|'daisy'|'sage'|'bracken'|'broom';
type Point = [number,number,number];

// Curved, folded ribbons with a dark basal sheath and a sunlit tip. Flower
// heads and seed ears share the stem mesh so they bend with the same gust.
function specimen(kind:Plant) {
  const random=seeded(741+kind.length);
  const pos:number[]=[], rgb:number[]=[], idx:number[]=[];
  function vertex(p:Point,c:T.Color){
    pos.push(...p);rgb.push(c.r,c.g,c.b);
  }
  function blade(base:Point,tip:Point,width:number,color:T.Color,arch=0){
    const a=random()*6.28, dx=cos(a)*width,dz=sin(a)*width;
    const i=pos.length/3;
    const [x,y,z]=base;
    const lower=color.clone().multiplyScalar(.33);
    vertex([x-dx*.35,y,z-dz*.35],lower);
    vertex([x+dx*.35,y,z+dz*.35],lower);
    for(const side of [-1,1])vertex([x*.54+tip[0]*.46+dx*side,y*.4+tip[1]*.6+arch,z*.54+tip[2]*.46+dz*side],color);
    vertex(tip,color.clone().multiplyScalar(1.26));
    idx.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
  }
  const count={sward:7,oats:6,daisy:5,sage:4,bracken:8,broom:18}[kind];
  for(let j=0;j<count;j++){
    const a=j*2.4+random()*.7, r=random()*.157;
    const x=cos(a)*r,z=sin(a)*r;
    const h=.52+random()*.53, bend=(kind==='sward'?.17:.09)*random();
    const tip:Point=[x+cos(a)*bend,h,z+sin(a)*bend];
    const green=new T.Color(kind==='oats'?0x938648:kind==='sward'?0x738543:0x687637).multiplyScalar(.65+.6*random());
    if(kind==='bracken'||kind==='broom'){
      const fern=kind==='bracken';
      tip[0]+=cos(a)*h*.39;tip[2]+=sin(a)*h*.39;
      tip[1]*=fern?.57:1;
      blade([0,0,0],tip,.008,green);
      for(let k=1;k<=6;k++){
        const f=k/7;
        const root:Point=[tip[0]*f,tip[1]*f,tip[2]*f];
        for(const side of [-1,1]){
          const b=a+side*1.17, w=(1-f*.77)*(fern?.145:.093);
          blade(root,[root[0]+cos(b)*w,root[1]+.095,root[2]+sin(b)*w],fern?.018:.043,green,.028);
        }
      }
      continue;
    }
    blade([x,0,z],tip,kind==='sward'?.010:.005,green);
    if(kind==='sward')continue;
    const [u,v,w]=tip;
    if(kind==='daisy'){
      for(let k=0;k<7;k++){
        const b=k*6.283/7;
        blade(tip,[u+.036*cos(b),v+.012*random(),w+.036*sin(b)],.014,new T.Color(0xfff9d6),.012);
      }
      blade(tip,[u,v+.035,w],.017,new T.Color(0xffae21));
    } else {
      const oat=kind==='oats';
      for(let k=0;k<6;k++){
        const y=v+k*.027,b=k*2.4;
        blade([u,y,w],[u+.028*cos(b),y+.055,w+.028*sin(b)],oat?.008:.021,new T.Color(oat?0xd4b46a:0x9982d4));
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

export function createGrass(scene:T.Scene){
  const random=seeded(816);
  const wind={value:0};
  const muzzle=new T.Vector3(0,10,0);
  const groups:{mesh:T.InstancedMesh;count:number;ratio:number}[]=[];
  const matrix=new T.Matrix4(), tint=new T.Color();
  const specs:[Plant,number,number,number][]=[
    ['sward',4370,.245,.46],['oats',265,.56,.46],['daisy',195,.38,.72],
    ['sage',105,.48,.74],['bracken',29,.49,.66],['broom',12,.78,.75]
  ];
  for(const [kind,amount,height,ratio] of specs){
    const geo=specimen(kind);
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    material.onBeforeCompile=s=>{
      s.uniforms.uWind=wind;
      s.vertexShader='uniform float uWind;\n'+s.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 root=instanceMatrix[3].xz;
          float breeze=sin(dot(root,vec2(.62,.41))+uWind*1.5)+.4*sin(dot(root,vec2(1.41,-1.07))+uWind*2.3);
          transformed.x+=position.y*position.y*(.045+.042*breeze)*${kind==='broom'?'.35':'1.'};`)
        .replace('#include <defaultnormal_vertex>',`#include <defaultnormal_vertex>
          transformedNormal=mat3(viewMatrix)*normalize(vec3(.2,.87,.16)+.31*normal);`);
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal=normalize(vNormal);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.21,.19,.12);`);
    };
    material.customProgramCacheKey=()=>kind==='broom'?'woody':'soft';
    // Fixed 12 m cells give the renderer useful bounds, with nested samples
    // for low quality. No wrapping or visible regeneration on reverse seeks.
    for(let start=-36;start<136;start+=12){
      const mesh=new T.InstancedMesh(geo,material,amount);
      if(start===0 && kind==='sward'){
        const grazed=material.clone();
        grazed.customProgramCacheKey=()=>'grazing';
        grazed.onBeforeCompile=(shader,renderer)=>{
          material.onBeforeCompile(shader,renderer);
          shader.uniforms.uMuzzle={value:muzzle};
          shader.vertexShader='uniform vec3 uMuzzle;\n'+shader.vertexShader.replace('#include <project_vertex>', `
            vec3 tip=(instanceMatrix*vec4(transformed,1.)).xyz;
            vec3 offset=tip-uMuzzle;
            float press=(1.-smoothstep(.06,.24,length(offset)))*position.y;
            transformed.y*=1.-.59*press;
            transformed.xz+=press*(transpose(mat3(instanceMatrix))*vec3(offset.x,0.,offset.z)).xz;
            #include <project_vertex>`);
        };
        mesh.material=grazed;
      }
      let n=0;
      // A tongue of short meadow grass reaches into the trail at the grazing
      // spot. Keep its samples first on low detail and the valley seed intact.
      if(start===0 && kind==='sward'){
        const forage=seeded(319);
        for(let j=0;j<188;j++){
          const u=forage(),a=forage()*6.283;
          const z=-.29-.73*u+.124*Math.sin(a);
          const x=1.6+.07*u+(.33+.69*u)*Math.cos(a)*forage();
          const height=(.096+.142*forage())*(1-.22*u);
          matrix.makeRotationY(forage()*6.283).scale(new T.Vector3(.76,height,.76))
            .setPosition(x,terrainHeight(x,z)-.012,z);
          mesh.setMatrixAt(n,matrix);
          mesh.setColorAt(n++,tint.setRGB(.55+.42*forage(),.72+.13*forage(),.56));
        }
      }
      for(let i=0;i<amount;i++){
        const x=start+random()*12,z=10.7-26*random()**1.32;
        const dist=abs(z-trailCenter(x));
        const bush=kind==='broom',short=kind==='sward';
        if(dist<.7+.14*sin(3*x)+.23*random() || (bush&&z>0) || (z>0&&!short&&z<2))continue;
        if(abs(z+2.4)<.65&&STATIONS.some(s=>abs(x-s.x)<.67))continue;
        const y=terrainHeight(x,z);
        const moisture=.52-.19*(y-terrainHeight(x,0))+.2*sin(x*.76+z*.54)+.12*cos(x*1.23-z*1.6);
        const patch=.46+.27*sin(.95*x+.66*z+height*17)+.2*sin(2.3*z-x*1.4)+.11*cos(4*x+z);
        if(!short && patch<.48 || (bush||kind==='bracken')&&moisture<.47)continue;
        if(kind==='oats'&&moisture>.64)continue;
        const size=(.55+.8*random())*(short?.54+patch*.95:1);
        const tall=height*size*Math.min(1,(dist-.35)*.93)*(z>0?.82:1);
        const spread=(bush?2:1)*(.8+.54*random());
        matrix.makeRotationY(random()*6.28).scale(new T.Vector3(spread,tall,spread)).setPosition(x,y-.018,z);
        mesh.setMatrixAt(n,matrix);
        const dry=T.MathUtils.clamp(.85-moisture+random()*.27,0,1);
        tint.setRGB(.46+.66*dry,.75-.07*dry,.64-.05*dry);
        if(kind==='daisy'||kind==='sage')tint.setScalar(1.7);
        mesh.setColorAt(n++,tint);
      }
      mesh.count=n;
      mesh.receiveShadow=true;
      mesh.computeBoundingSphere();
      scene.add(mesh);groups.push({mesh,count:n,ratio});
    }
  }
  return {
    muzzle,
    update(time:number){wind.value=time;},
    quality(low:boolean){for(const g of groups)g.mesh.count=Math.floor(g.count*(low?g.ratio:1));}
  };
}
