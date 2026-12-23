import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { floorAt } from '../game/ground';
import { additive } from '../world/fx';
import type { P2 } from '../world/layout';
import { Route } from './route';

const N = 160;

/** Embers that travel from one place to another, and the one small light that shows the hero the way. */
export class Sparks {
  readonly group = new THREE.Group();
  private from = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage); // place, birth
  private to = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage); // place, life
  private next = 0;
  private owed = 0;
  private guide: THREE.Mesh;
  private shine = { value: 0 };
  private at = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private route = new Route();
  /** Where the guiding light leads, or led last. */
  readonly target = new THREE.Vector3();
  private lost = true; // the guide has no position yet

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = N;
    g.setAttribute('aFrom', this.from); g.setAttribute('aTo', this.to);
    const embers = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aFrom, aTo; uniform float uTime; varying vec2 vQ; varying float vK; void main(){ vQ=position.xy; float k=(uTime-aFrom.w)/aTo.w; vK=k;
        float h=fract(aFrom.w*91.7+aTo.x*13.1), e=k*k*(3.0-2.0*k), far=length(aTo.xyz-aFrom.xyz); vec3 p=mix(aFrom.xyz,aTo.xyz,e);
        p+=vec3(sin(h*40.0+k*5.0),0.6+h,cos(h*31.0+k*4.0))*0.24*sqrt(far)*k*(1.0-k)*2.0;
        float s=(k<0.0||k>1.0)?0.0:(0.05+0.07*h)*smoothstep(0.0,0.12,k)*smoothstep(1.0,0.8,k);
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vK; void main(){ float r=length(vQ)*2.0; gl_FragColor=vec4(vec3(1.0,0.52,0.12)*(exp(-r*r*9.0)*2.6+pow(max(0.,1.-r),2.0)*0.6)*softDepth(0.04),1.0); }`));
    this.guide = new THREE.Mesh(q, additive(pipe,
      /* glsl */ `varying vec2 vQ; void main(){ vQ=position.xy*2.0; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*3.0; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; uniform float uShine; void main(){ float r=length(vQ), f=0.9+0.1*sin(uTime*7.0+sin(uTime*4.1)*2.0);
        float s=uShine*softDepth(0.12);
        gl_FragColor=vec4((vec3(1.0,0.84,0.52)*exp(-r*r*120.0)*5.0+vec3(1.0,0.34,0.03)*(exp(-r*r*24.0)*1.25+pow(max(0.,1.-r),3.0)*0.18))*f*s, exp(-r*r*8.0)*0.8*s*smoothstep(1.0,0.7,r)); }`, { uShine: this.shine }));
    // it also dims what is behind it a little, or nobody would see it on bright sand
    (this.guide.material as THREE.ShaderMaterial).blendDst = THREE.OneMinusSrcAlphaFactor;
    embers.frustumCulled = this.guide.frustumCulled = false;
    this.group.add(embers, this.guide);
  }

  private send(a: THREE.Vector3, b: THREE.Vector3, t: number, life: number, spread: number) {
    const i = this.next, r = () => (Math.random() - 0.5) * 2 * spread;
    this.next = (i + 1) % N;
    this.from.setXYZW(i, a.x + r(), a.y + r(), a.z + r(), t);
    this.to.setXYZW(i, b.x + r() * 0.3, b.y + r() * 0.3, b.z + r() * 0.3, life);
    this.from.needsUpdate = this.to.needsUpdate = true;
  }

  /** Call every frame while embers should pour from `a` into `b`. */
  pour(a: THREE.Vector3, b: THREE.Vector3, dt: number, t: number, rate = 55) {
    for (this.owed += rate * dt; this.owed >= 1; this.owed--) this.send(a, b, t, 0.55 + Math.random() * 0.35, 0.2);
  }

  /** A ring of embers thrown outwards. */
  burst(a: THREE.Vector3, t: number, n = 26, far = 1.6) {
    const b = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const k = Math.random() * 6.283, d = far * (0.4 + Math.random() * 0.6); this.send(a, b.set(a.x + Math.cos(k) * d, a.y - 0.4 + Math.random() * 1.3, a.z + Math.sin(k) * d), t, 0.6 + Math.random() * 0.7, 0.08); }
  }

  /** Moves the guiding light: it keeps a few steps ahead of the hero on a way to `target` that can be walked, and fades out on arrival or with no target. It would rather walk along `tracks`, if there are any. */
  lead(hero: THREE.Vector3, target: THREE.Vector3 | null, dt: number, t: number, tracks?: P2[]) {
    if (target) this.target.copy(target);
    const next = target && Math.hypot(target.x - hero.x, target.z - hero.z) > 3.6 ? this.route.ahead(hero, target, 3.0, tracks) : null, on = next ? 1 : 0;
    if (next) {
      const { x, z } = next;
      this.goal.set(x, Math.max(hero.y, floorAt(x, z)) + 1.25 + 0.16 * Math.sin(t * 2.2), z);
      if (this.lost) { this.at.set(hero.x, hero.y + 1.3, hero.z); this.lost = false; } // it is a spark of the hero's own fire
    }
    this.at.lerp(this.goal, 1 - Math.exp(-3.2 * dt));
    this.shine.value += (on - this.shine.value) * (1 - Math.exp(-4 * dt));
    this.guide.visible = this.shine.value > 0.01;
    if (!this.guide.visible) this.lost = true;
    this.guide.position.copy(this.at);
    if (on && Math.random() < dt * 9) this.send(hero.clone().setY(hero.y + 0.9), this.at, t, 0.9, 0.12); // a few sparks fly after it, which shows where it is going
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.group.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
