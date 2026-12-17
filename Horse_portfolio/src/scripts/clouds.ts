import * as T from 'three';
import {SUN} from './alpine';

// A tile of uncorrelated values. Hardware trilinear filtering supplies continuous
// 3D noise. Successive octaves use different axes and non-integral frequencies.
function noiseField() {
  let seed = 3817;
  const bytes = new Uint8Array(64 ** 3);
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const map = new T.Data3DTexture(bytes,64,64,64);
  map.format = T.RedFormat;
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const fragmentShader = `
uniform highp sampler3D field;
uniform vec3 eye;
uniform vec3 sun;
uniform mat3 basis;
uniform vec2 lens;
uniform float clock;
uniform int steps;
varying vec2 point;
float n(vec3 p){
  vec3 f=fract(p);
  return texture(field,(floor(p)+f*f*(3.-2.*f)+.5)/64.).r;
}
float bank(vec3 p){
  vec3 q=p*vec3(.25,.32,.25)+vec3(5.7,8.3,2.);
  float a=n(q)*.52;
  q=q.zxy*2.07+9.2;
  a+=.26*n(q);
  q=q.yzx*2.13+3.;
  a+=.13*n(q)+.085*n(q*2.12)+.049*n(q*4.25)+.024*n(q*8.4)-.03;
  // The camera enters a pocket between two banks of denser vapour.
  float ceiling = .042*min(p.y-16.,2.);
  return a + ceiling - .33*smoothstep(18.,34.,p.z);
}
void main(){
  vec3 ray=normalize(basis*vec3(point*lens,-1.));

  float shine=pow(max(0.,dot(ray,sun)),3.);
  float stride=28./float(steps);
  float jitter=.5+.54*(texture(field,vec3(gl_FragCoord.xy,1.5)/64.).r-.5);
  float trans=1.;
  vec3 radiance=vec3(0.);
  for(int j=0;j<44;j++){
    if(j>=steps || trans<.009) break;
    float d=(float(j)+jitter)*stride;
    vec3 p=eye+ray*d+vec3(clock*.37,0.,clock*.12);
    if(p.y<9. && ray.y<0.)break;
    float a=bank(p);
    float rho=smoothstep(.435,.56,a)*smoothstep(9.,12.,p.y);
    if(rho<.003)continue;
    vec3 toLight=sun;
    float lightDepth=bank(p+toLight*1.2);
    float shadow=smoothstep(.29,.64,lightDepth);
    float lighting=clamp(.83-.64*shadow+(a-lightDepth)*1.5-.12*rho+.12*n(p*1.2),0.,1.);
    vec3 light=mix(vec3(.24,.34,.45),vec3(.98,.92,.84),lighting);
    light+=vec3(.42,.29,.16)*shine*(1.2-.6*rho);
    float cover=1.-exp(-rho*stride*.73);
    radiance+=trans*cover*light;
    trans*=1.-cover;
  }
  // Far side of the cloud deck, beyond the detailed integration interval.
  vec3 distant=eye+ray*17.;
  vec3 farPoint=distant*.135;
  float folds=.65*n(farPoint)+.25*n(farPoint*2.26)+.1*n(farPoint*5.1);
  float farCover=smoothstep(12.,19.,eye.y-ray.y*3.+(folds-.5)*5.);
  radiance+=trans*farCover*(vec3(.46,.56,.64)+vec3(.27,.23,.19)*smoothstep(.32,.8,folds)+shine*vec3(.39,.26,.13));
  trans*=1.-farCover;
  // Ease the last upward-facing wisps out before releasing the target.
  gl_FragColor=vec4(radiance,1.-trans)*smoothstep(4.4,6.5,eye.y);
}`;

// Integrate only the atmosphere at reduced resolution, keeping terrain sharp.
// Both passes use premultiplied display colour over the opaque world.
export function clouds(renderer:T.WebGLRenderer) {
  const field=noiseField();
  const uniforms={sun:{value:SUN},field:{value:field},eye:{value:new T.Vector3()},basis:{value:new T.Matrix3()},
    lens:{value:new T.Vector2()},clock:{value:0},steps:{value:40}};
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const plane=new T.PlaneGeometry(2,2);
  const vertexShader='varying vec2 point; void main(){point=position.xy;gl_Position=vec4(point,0.,1.);}';
  const volume=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false});
  const composite=new T.ShaderMaterial({uniforms:{layer:{value:target.texture}},vertexShader,
    fragmentShader:'uniform sampler2D layer; varying vec2 point; void main(){gl_FragColor=texture2D(layer,point*.5+.5);}',
    transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false});
  const quad=new T.Mesh(plane,volume);
  quad.frustumCulled=false;
  const camera=new T.Camera();
  let scale=1,slow=0;
  return {
    draw(view:T.PerspectiveCamera,time:number,low:boolean,dt:number){
      if(dt>24 && ++slow===6){scale=Math.max(.55,scale*.8);slow=0;}
      const ratio=Math.min(.65,Math.sqrt((low?105000:260000)/(innerWidth*innerHeight)))*scale;
      target.setSize(Math.ceil(innerWidth*ratio),Math.ceil(innerHeight*ratio));
      uniforms.steps.value=low?26:42;
      uniforms.eye.value.copy(view.position);
      uniforms.basis.value.setFromMatrix4(view.matrixWorld);
      const tan=Math.tan(view.fov*Math.PI/360);
      uniforms.lens.value.set(tan*view.aspect,tan);
      uniforms.clock.value=time;
      quad.material=volume;
      renderer.setRenderTarget(target);
      renderer.render(quad,camera);
      renderer.setRenderTarget(null);
      quad.material=composite;
      renderer.autoClear=false;
      renderer.render(quad,camera);
      renderer.autoClear=true;
    },
    dispose(){field.dispose();target.dispose();plane.dispose();volume.dispose();composite.dispose();}
  };
}
