import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

/** Shows where the arrow rain falls: a golden circle of eight broad leaves, turning slowly while it lasts. Gold, because pink belongs to enemies. */
export class RainMark {
  readonly mesh: THREE.Mesh;
  private u = { uAt: { value: new THREE.Vector4() }, uWhen: { value: new THREE.Vector2(-99, -99) } };

  constructor(pipe: Pipeline) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(pipe,
      /* glsl */ `uniform vec4 uAt; varying vec2 vQ; void main(){ vQ=position.xy*2.3; gl_Position=projectionMatrix*viewMatrix*vec4(uAt.xyz+vec3(vQ.x,0.0,vQ.y)*uAt.w+vec3(0.,0.16,0.),1.); }`,
      /* glsl */ `uniform vec2 uWhen; varying vec2 vQ; float over(){ return clamp((viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.75)/0.35,0.0,1.0); }
        void main(){ float r=length(vQ), a=atan(vQ.y,vQ.x)/6.28318; if(r>1.15) discard;
        float show=smoothstep(uWhen.x,uWhen.x+0.16,uTime)*smoothstep(uWhen.y,uWhen.y-0.3,uTime), grow=smoothstep(uWhen.x,uWhen.x+0.22,uTime), R=0.97*(0.6+0.4*grow);
        float w=abs(fract(a*8.0+uTime*0.07)-0.5)*2.0, leaf=smoothstep(0.025,0.0,abs(r-R+0.10)-0.085*sqrt(max(0.0,0.8-w))*step(w,0.8)), line=smoothstep(0.045,0.012,abs(r-R));
        float n=texture2D(uNoise, vQ*0.6+uTime*0.06).r, inside=smoothstep(R,R*0.55,r)*0.10+smoothstep(0.5,0.9,n)*smoothstep(R,0.2,r)*0.22;
        gl_FragColor=vec4((vec3(1.0,0.46,0.09)*(line*1.05+leaf*0.75)+vec3(1.0,0.30,0.04)*inside)*show*over(),1.0); }`, this.u));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }

  call(at: THREE.Vector3, radius: number, t: number, until: number) { this.u.uAt.value.set(at.x, at.y, at.z, radius); this.u.uWhen.value.set(t, until); this.mesh.visible = true; }
  move(at: THREE.Vector3) { const { value } = this.u.uAt; value.set(at.x, at.y, at.z, value.w); }
  update(t: number) { if (t > this.u.uWhen.value.y) this.mesh.visible = false; }
  clear() { this.mesh.visible = false; }
}
