import * as T from 'three';
import {seeded, terrainHeight} from './terrain';

const {sin,cos}=Math;
function fir(seed:number){
  const rand=seeded(seed);
  const xyz:number[]=[],rgb:number[]=[];
  const vector=new T.Vector3();
  function vertex(x:number,y:number,z:number,color:T.Color){
    xyz.push(x,y,z);rgb.push(color.r,color.g,color.b);
  }
  const bark=new T.Color(0x57412c);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7,b=(i+1)*Math.PI*2/7;
    vertex(.016*cos(a),-.08,.016*sin(a),bark);
    vertex(.016*cos(b),-.08,.016*sin(b),bark);
    vertex(0,1,0,bark);
  }
  const limbs=141;
  for(let i=0;i<limbs;i++){
    const t=i/limbs, a=i*2.399+rand()*.48;
    const y=.075+.925*t, length=(.18+rand()*.105)*(1-t)**.72;
    const slope=.37*(1-t)+rand()*.36;
    const tint=new T.Color(0x526044).multiplyScalar(.57+rand()*.51+t*.38+.26*cos(a-1));
    // A whorl of drooping boughs with upturned leaders.
    const sprays=16;
    for(let k=0;k<sprays;k++){
      const f=k/sprays,side=k%2?-1:1;
      const r=length*f, w=length*(1-f)*(.18+.26*rand());
      const h=y-r*slope+.32*r*f;
      const x=cos(a)*r,z=sin(a)*r;
      vertex(x,h,z,tint);
      vertex(x+w*cos(a+side*1.45),h-.29*w,z+w*sin(a+side*1.45),tint);
      vector.set(cos(a),.1+rand()*.38,sin(a)).multiplyScalar(length*(.09+.16*rand()));
      vertex(x+vector.x,h+vector.y,z+vector.z,tint.clone().multiplyScalar(1.63));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

// Distant crowns are fixed crossed branch silhouettes. They never rotate
// toward the viewer. Bake the needles once and let mipmaps filter the canopy.
export function canopy(seed:number){
  const rand=seeded(seed);
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  ctx.lineCap='round';
  function stroke(x:number,y:number,u:number,v:number,w:number,c:number){
    ctx.strokeStyle='rgb('+c+','+(c*1.12)+','+(c*.94)+')';
    ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  stroke(128,512,128,5,6,49);
  for(let j=0;j<220;j++){
    const y=468-j*2.1,side=j%2?1:-1;
    const len=(.38+.62*rand())*114*(y/470)**.72;
    const c=42+rand()*34+(side>0?11:0)-y*.035;
    for(let k=0;k<33;k++){
      const f=k/33, x=128+side*f*len;
      const h=y+len*(.64*f-.47*f*f);
      const size=(.1+.25*rand())*(1-f*.64)*len;
      stroke(x,h,x+side*size*.59,h+size*(rand()*1.9-1.18),1.6+size*.19,c+rand()*13);
    }
  }
  const atlas=new T.CanvasTexture(canvas);
  atlas.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,alphaTest:.32});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.28,0,0,.28,0,0,.28,1,0,-.28,1,0,0,0,-.28,0,0,.28,0,1,.28,0,1,-.28],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2));
  g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  return {g,mat};
}

export function forest(scene:T.Scene){
  const foliage=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const clock={value:0};
  foliage.onBeforeCompile=s=>{
    s.uniforms.clock=clock;
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=.006*position.y*position.y*sin(clock*.92+instanceMatrix[3].x*.52);`);
  };
  const matrix=new T.Matrix4(),scale=new T.Vector3(),tint=new T.Color();
  const stands=[[-12,-9,8],[8,-13,5],[20,-8,6],[29,-14,8],[43,-10,4],[62,-9,7],[69,-14,5],[86,-10,7],[103,-13,10]];
  const scatter=seeded(91);
  for(const [x,z,height] of stands){
    const n=5+Math.floor(scatter()*5);
    const trees=new T.InstancedMesh(fir(Math.round(x+235)),foliage,n);
    for(let i=0;i<n;i++){
      const u=x+(scatter()-.5)*6,v=z+(scatter()-.5)*6;
      const h=height*(i===0?1:.19+.73*scatter());
      matrix.makeRotationY(scatter()*6.28).scale(scale.set(h*.82,h,h*.82)).setPosition(u,terrainHeight(u,v)-.17,v);
      trees.setMatrixAt(i,matrix);trees.setColorAt(i,tint.setScalar(.68+scatter()*.58));
    }
    trees.castShadow=true;
    scene.add(trees);
  }
  return {update(time:number){clock.value=time;}};
}
