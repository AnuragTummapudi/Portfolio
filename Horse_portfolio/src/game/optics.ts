import { topSpeed } from "./course";
import * as T from "three";

// Sample the resolved canvas in display space. Keep the original antialiasing
// and tone mapping, and avoid another depth buffer or a second scene render.
export function optics(renderer: T.WebGLRenderer) {
  const screen = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new T.Vector2();
  const frame = { value: null as T.FramebufferTexture | null };
  const pace = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { frame, pace },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 coord;
      void main() {coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D frame;
      uniform float pace;
      void main(){
        vec2 outward=coord-vec2(.5,.63);
        float d=length(outward*vec2(1.,.66));
        float edge=smoothstep(.19,.56,d);
        float flow=edge*pace*smoothstep(.12,.42,abs(outward.x));
        vec2 delta=outward*(.0095*flow);
        vec3 c=texture2D(frame,coord).rgb;
        if(flow>.025){
          vec3 trail=(texture2D(frame,coord-delta).rgb+
            texture2D(frame,coord+delta).rgb+
            texture2D(frame,coord-.5*delta).rgb+
            texture2D(frame,coord+.5*delta).rgb)*.25;
          c=mix(c,trail,.64*smoothstep(.025,.72,flow));
        }
        // Soft skylight, slightly cooler blacks, sun on the upper right.
        float y=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(y),c,.94);
        c+=vec3(-.012,.004,.023)*(1.-smoothstep(.04,.57,y));
        c+=vec3(.067,.037,.007)*smoothstep(.24,.94,y);
        vec2 sun=coord-vec2(.82,1.06);
        c+=vec3(.104,.071,.034)*exp(-7.*dot(sun,sun));
        c*=1.-.15*edge*edge;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor=vec4(c+.018*(grain-.5),1.);
      }
    `,
  });
  const plane = new T.PlaneGeometry(2, 2);
  screen.add(new T.Mesh(plane, material));
  return {
    draw(speed: number) {
      renderer.getDrawingBufferSize(size);
      const previous = frame.value;
      if (
        !previous ||
        previous.image.width !== size.x ||
        previous.image.height !== size.y
      ) {
        previous?.dispose();
        const next = new T.FramebufferTexture(size.x, size.y);
        next.minFilter = next.magFilter = T.LinearFilter;
        frame.value = next;
      }
      pace.value = T.MathUtils.smoothstep(speed, 4, topSpeed);
      renderer.copyFramebufferToTexture(frame.value!);
      const reset = renderer.info.autoReset;
      renderer.info.autoReset = false;
      try {
        renderer.render(screen, camera);
      } finally {
        renderer.info.autoReset = reset;
      }
    },
    dispose() {
      frame.value?.dispose();
      frame.value = null;
      plane.dispose();
      material.dispose();
    },
  };
}
