import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

/** One living flame, always facing the camera. `size` is its height in metres, `power` its brightness. */
export class Flame {
  readonly mesh: THREE.Mesh;
  private size = { value: 0.5 }; private power = { value: 0 };
  constructor(pipe: Pipeline) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(pipe,
      /* glsl */ `varying vec2 vQ; uniform float uSize; void main(){ vQ=position.xy*2.0; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*uSize*6.0; v.xyz-=normalize(v.xyz)*0.15; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; uniform float uPower; void main(){
        vec2 p=vQ*3.0; float up=clamp((p.y+0.5)/1.6,0.0,1.0), t=uTime; // body from -0.5 to 1.1
        p.x+=(texture2D(uNoise, vec2(0.13, p.y*0.16-t*0.55)).r-0.5)*0.75*up + sin(t*3.1)*0.05*up;
        float w=0.40*sqrt(up)*pow(1.0-up,0.72)*2.0*step(-0.5,p.y)*step(p.y,1.1), d=abs(p.x)/max(w,1e-3);
        float body=smoothstep(1.0,0.45,d)*smoothstep(0.0,0.10,up), heart=smoothstep(0.75,0.0,d)*smoothstep(0.75,0.05,up)*smoothstep(0.0,0.12,up);
        float r=length(vQ), halo=pow(max(0.0,1.0-r),3.0)*0.55+exp(-r*r*16.0)*0.7;
        float beat=0.94+0.06*sin(t*8.0+sin(t*4.7)*2.0);
        gl_FragColor=vec4((mix(vec3(1.0,0.30,0.05),vec3(1.0,0.62,0.18),1.0-up)*body*2.6+vec3(1.0,0.86,0.55)*heart*4.5+vec3(1.0,0.46,0.13)*halo)*uPower*beat*softDepth(0.12),1.0); }`,
      { uSize: this.size, uPower: this.power }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  set(at: THREE.Vector3, size: number, power: number) { this.mesh.position.copy(at); this.size.value = size; this.power.value = power; this.mesh.visible = power > 0.003 && size > 0.003; }
}

const N = 900;
/** Motes of light that fly from one place to another along a high arc, each in its own colour. */
export class Streams {
  readonly mesh: THREE.Mesh;
  private from = attr(4); private to = attr(4); private tone = attr(4);
  private next = 0; private owed = 0;
  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = N;
    this.from.array.fill(-99); this.to.array.fill(1);
    g.setAttribute('aFrom', this.from); g.setAttribute('aTo', this.to); g.setAttribute('aTone', this.tone);
    this.mesh = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aFrom, aTo, aTone; uniform float uTime; varying vec2 vQ; varying vec3 vC;
        vec3 way(float k){ float h=fract(aFrom.w*91.7+aTo.x*13.1), e=k*k*(3.0-2.0*k), far=length(aTo.xyz-aFrom.xyz); vec3 p=mix(aFrom.xyz,aTo.xyz,e), side=normalize(cross(aTo.xyz-aFrom.xyz+1e-3, vec3(0.,1.,0.)));
          float bow=4.0*k*(1.0-k); p.y+=aTone.w*bow*(0.7+0.6*h); p+=side*sin(k*6.0+h*6.283)*bow*0.05*far*(0.5+h); return p; }
        void main(){ vQ=position.xy*2.0; float k=(uTime-aFrom.w)/aTo.w, h=fract(aFrom.w*37.3+aTo.y*7.7);
          float s=(k<0.0||k>1.0)?0.0:smoothstep(0.0,0.10,k)*smoothstep(1.0,0.90,k); vC=aTone.rgb*s*(0.6+0.8*h);
          vec4 a=viewMatrix*vec4(way(clamp(k,0.,1.)),1.), b=viewMatrix*vec4(way(clamp(k-0.03,0.,1.)),1.); vec2 d=a.xy-b.xy; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.);
          float w=(0.05+0.10*h*h)*s; a.xy+=d*position.y*(w*1.6+l)+vec2(-d.y,d.x)*position.x*w*1.6; gl_Position=projectionMatrix*a; }`,
      /* glsl */ `varying vec2 vQ; varying vec3 vC; void main(){ float r=length(vQ); gl_FragColor=vec4(vC*(exp(-r*r*7.0)*2.6+pow(max(0.,1.-r),2.0)*0.5)*softDepth(0.05),1.0); }`));
    this.mesh.frustumCulled = false;
  }
  /** Sends one mote. `bow` is how high it climbs on the way. */
  send(a: THREE.Vector3, b: THREE.Vector3, clock: number, life: number, tone: THREE.Color, bow: number, spread = 0.2, end = spread * 0.4) {
    const i = this.next, r = () => (Math.random() - 0.5) * 2;
    this.next = (i + 1) % N;
    this.from.setXYZW(i, a.x + r() * spread, a.y + r() * spread, a.z + r() * spread, clock);
    this.to.setXYZW(i, b.x + r() * end, b.y + r() * end, b.z + r() * end, life);
    this.tone.setXYZW(i, tone.r, tone.g, tone.b, bow);
    this.from.needsUpdate = this.to.needsUpdate = this.tone.needsUpdate = true;
  }
  /** Call every frame while light should pour from `a` into `b`, `rate` motes a second. */
  pour(a: THREE.Vector3, b: THREE.Vector3, dt: number, clock: number, rate: number, life: number, tone: THREE.Color, bow: number, spread = 0.2) {
    for (this.owed += rate * dt; this.owed >= 1; this.owed--) this.send(a, b, clock - Math.random() * dt, life * (0.8 + Math.random() * 0.5), tone, bow, spread);
  }
}
const attr = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage);

/** Takes meshes out of the scene and off the graphics card. */
export const drop = (...all: THREE.Mesh[]) => { for (const m of all) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } };
