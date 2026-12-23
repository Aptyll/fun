import * as THREE from 'three';
import { additive } from '../world/fx';
import type { Pipeline } from '../render/pipeline';
import { floorAt } from '../game/ground';

/** Lets a material flash in the hostile colour. The returned value is the strength, 0 to 1. */
export function struckFlash(m: THREE.Material) {
  const flash = { value: 0 }, base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.uniforms.uStruck = flash;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uStruck;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.25, 0.16, 0.42), uStruck);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `struck${key.call(m)}`;
  return flash;
}

/** Ground burst for the slam: a hot ring, radial cracks and sparks thrown upward. */
export class Impact {
  readonly group = new THREE.Group();
  private age = { value: 9 };
  private start = -99;

  constructor(pipe: Pipeline) {
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), additive(pipe,
      /* glsl */ `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uAge; void main(){
        float r=length(vP), a=atan(vP.y,vP.x), t=uAge/0.55; if(t>1.0) discard;
        float R=2.1*(1.0-pow(1.0-t,3.0)), ring=exp(-pow((r-R)/(0.05+0.16*t),2.0));
        float n=texture2D(uNoise, vec2(a*0.31, 0.3)).r, m=texture2D(uNoise, vP*0.35).g;
        float crack=smoothstep(0.10,0.0,abs(fract(a*1.4324+n*2.2+m*0.5)-0.5))*smoothstep(1.7,0.2,r)*smoothstep(0.05,0.2,r);
        float hot=exp(-r*r*5.0)*pow(1.0-t,4.0)*2.2;
        gl_FragColor=vec4((vec3(1.0,0.38,0.10)*(ring*0.9*(1.0-t)*(0.5+n) + crack*1.5*pow(1.0-t,1.5)) + vec3(1.0,0.65,0.3)*hot)*softDepth(0.10),1.0); }`, { uAge: this.age }));
    disc.position.y = 0.14;
    const N = 46, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = N;
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, (_, i) => (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1).map(Math.abs)), 4));
    const sparks = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aR; uniform float uAge; varying float vA; varying vec2 vQ; void main(){ vQ=position.xy; float life=0.35+aR.w*0.45, t=uAge; vA=max(0.,1.-t/life);
        float a=aR.x*6.283; vec3 v=vec3(cos(a)*(1.2+aR.y*3.2), 2.2+aR.z*4.2, sin(a)*(1.2+aR.y*3.2));
        vec3 p=v*t*exp(-t*0.9)-vec3(0.,6.5,0.)*t*t; p.y=max(p.y,0.05); vec3 w=v-vec3(0.,13.,0.)*t;
        vec4 c=modelViewMatrix*vec4(p,1.); vec2 d=normalize((modelViewMatrix*vec4(w,0.)).xy+1e-4);
        c.xy+=(d*position.y*(0.10+0.16*aR.y)+vec2(-d.y,d.x)*position.x*0.035)*step(0.001,vA); gl_Position=projectionMatrix*c; }`,
      /* glsl */ `varying float vA; varying vec2 vQ; void main(){ float k=(1.0-abs(vQ.x)*2.0)*(1.0-abs(vQ.y)*2.0); gl_FragColor=vec4(mix(vec3(1.0,0.25,0.05),vec3(1.0,0.75,0.4),vA)*k*vA*5.0*softDepth(0.05),1.0); }`, { uAge: this.age }));
    disc.frustumCulled = sparks.frustumCulled = false;
    this.group.add(disc, sparks);
    this.group.visible = false;
  }

  clear() { this.start = -99; }

  fire(at: THREE.Vector3, t: number, size = 1) { this.group.position.copy(at); this.group.scale.setScalar(size); this.start = t; }

  update(t: number) {
    this.age.value = t - this.start;
    this.group.visible = this.age.value >= 0 && this.age.value < 0.85;
  }
}

const EMBERS = 320;

/** Embers shed by the hero, and the glow of the two eyes under the hood. Both burn brighter in a fight. */
export class SpiritFire {
  readonly group = new THREE.Group();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(EMBERS * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage); // position, birth
  private go = new THREE.InstancedBufferAttribute(new Float32Array(EMBERS * 4), 4).setUsage(THREE.DynamicDrawUsage); // velocity, life
  private eyes = new THREE.InstancedBufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage);
  private heat = { value: 0 };
  private life = { value: 1 };
  private next = 0;
  private owed: number[] = [];
  private seed = 1;

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), quads = (count: number, attrs: Record<string, THREE.InstancedBufferAttribute>) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = count;
      for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
      return g;
    };
    const embers = new THREE.Mesh(quads(EMBERS, { aAt: this.at, aGo: this.go }), additive(pipe,
      /* glsl */ `attribute vec4 aAt, aGo; uniform float uTime; varying float vK; varying vec2 vQ; void main(){ vQ=position.xy; float a=uTime-aAt.w, k=a/aGo.w; vK=k;
        float h=fract(aAt.w*91.7+aGo.x*13.1); vec3 p=aAt.xyz+aGo.xyz*(1.0-exp(-a*1.8))/1.8+vec3(0.,0.42,0.)*a*a;
        p+=vec3(sin(a*5.0+h*40.0),0.,cos(a*4.3+h*31.0))*0.09*a+vec3(-0.35,0.,0.15)*a*a*0.5;
        float s=(k<0.0||k>1.0)?0.0:(0.048+0.080*h*h)*(1.0-k*k)*smoothstep(0.0,0.08,k);
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*s*vec2(1.0,1.5); gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying float vK; varying vec2 vQ; void main(){ float r=length(vQ)*2.0, d=exp(-r*r*9.0)*2.2+pow(max(0.,1.-r),2.0)*0.5;
        gl_FragColor=vec4(mix(vec3(1.0,0.42,0.08),vec3(1.0,0.11,0.01),smoothstep(0.0,0.6,vK))*d*(1.0-vK*0.75)*2.4*softDepth(0.04),1.0); }`));
    const glow = new THREE.Mesh(quads(2, { aAt: this.eyes }), additive(pipe,
      /* glsl */ `attribute vec3 aAt; varying vec2 vQ; uniform float uHeat; void main(){ vQ=position.xy*2.0; vec4 v=viewMatrix*vec4(aAt,1.); v.xyz-=normalize(v.xyz)*0.05;
        v.xy+=position.xy*(0.30+0.16*uHeat); gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; uniform float uHeat, uLife; void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.56,0.12)*(exp(-r*r*34.0)*0.7+pow(max(0.,1.-r),3.0)*0.10)*(0.6+uHeat*1.0)*uLife*softDepth(0.03),1.0); }`, { uHeat: this.heat, uLife: this.life }));
    embers.frustumCulled = glow.frustumCulled = false;
    this.group.add(embers, glow);
  }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  setEye(i: number, p: THREE.Vector3) { this.eyes.setXYZ(i, p.x, p.y, p.z); this.eyes.needsUpdate = true; }

  /** Sheds `rate` embers a second from around `p`. `slot` keeps each source's fractions apart. */
  shed(slot: number, rate: number, dt: number, t: number, p: THREE.Vector3, spread: number, drift: THREE.Vector3) {
    let n = (this.owed[slot] ?? 0) + rate * dt;
    for (; n >= 1; n--) {
      const i = this.next, r = () => (this.rnd() - 0.5) * 2;
      this.next = (i + 1) % EMBERS;
      this.at.setXYZW(i, p.x + r() * spread, p.y + r() * spread, p.z + r() * spread, t - this.rnd() * dt);
      this.go.setXYZW(i, drift.x + r() * 0.35, drift.y + 0.35 + this.rnd() * 0.55, drift.z + r() * 0.35, 0.7 + this.rnd() * 0.9);
      this.at.needsUpdate = this.go.needsUpdate = true;
    }
    this.owed[slot] = n;
  }

  update(heat: number, life = 1) { this.heat.value = heat; this.life.value = life; }

  clear() { this.at.array.fill(-99); this.at.needsUpdate = true; this.owed = []; this.seed = 1; }
}

const WAVES = 6, WAVE_SPEED = 15, WAVE_RANGE = 9;
export interface Wave { at: THREE.Vector3; drift: THREE.Vector3; met: Set<unknown> }

/** Crescents of ember light that race over the ground from a cut. */
export class EmberWave {
  readonly mesh: THREE.Mesh;
  private live: (Wave & { heading: number; gone: number; range: number; returns: boolean; back: number })[] = []; // back: metres flown since it turned round, or -1
  private put = new THREE.InstancedBufferAttribute(new Float32Array(WAVES * 4), 4).setUsage(THREE.DynamicDrawUsage); // position, heading
  private fade = new THREE.InstancedBufferAttribute(new Float32Array(WAVES * 2), 2).setUsage(THREE.DynamicDrawUsage); // strength, size

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aPut', this.put); g.setAttribute('aFade', this.fade);
    this.mesh = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aPut; attribute vec2 aFade; varying vec2 vQ; varying float vK, vS; void main(){ vQ=position.xy*2.0; vK=aFade.x; vS=aPut.w*7.0;
        vec3 l=vec3(position.x*3.1*aFade.y, 0.0, position.y*2.7*aFade.y-0.5); l.y=0.30+0.45*(1.0-vQ.x*vQ.x); float c=cos(aPut.w), s=sin(aPut.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(aPut.xyz+vec3(l.x*c+l.z*s, l.y, -l.x*s+l.z*c),1.); }`,
      /* glsl */ `varying vec2 vQ; varying float vK, vS; void main(){
        float front=0.80-0.85*vQ.x*vQ.x, d=front-vQ.y, side=smoothstep(1.0,0.55,abs(vQ.x)); // d: distance behind the leading edge
        float n=texture2D(uNoise, vec2(vQ.x*0.45+vS, vQ.y*0.12+uTime*0.9)).r, m=texture2D(uNoise, vec2(vQ.x*1.1, vQ.y*0.2+uTime*1.6)).g;
        float edge=exp(-pow(d/0.055,2.0)), body=smoothstep(-0.02,0.06,d)*exp(-max(d,0.0)*2.6)*smoothstep(0.25,0.75,n*0.6+m*0.5+0.25*exp(-d*4.0));
        gl_FragColor=vec4((vec3(1.0,0.72,0.34)*edge*2.6+mix(vec3(1.0,0.13,0.02),vec3(1.0,0.42,0.09),exp(-max(d,0.0)*4.0))*body*2.3)*side*vK*softDepth(0.12),1.0); }`));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** `reach` stretches how far it goes. Waves that share `met` strike each target once between them. `returns` brings it back to the hero. */
  send(from: THREE.Vector3, heading: number, reach: number, met = new Set<unknown>(), returns = false) {
    if (this.live.length === WAVES) this.live.shift();
    const drift = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    this.live.push({ at: from.clone().addScaledVector(drift, 1.0), drift: drift.multiplyScalar(WAVE_SPEED * 0.2), heading, gone: 0, range: WAVE_RANGE * reach, met, returns, back: -1 });
  }

  /** Moves every wave and returns those still burning. `home` is where returning waves go. */
  update(dt: number, home: THREE.Vector3): Wave[] {
    for (const w of this.live) {
      if (w.returns && w.back < 0 && w.gone >= w.range) { w.back = 0; w.met = new Set(); }
      if (w.back < 0) continue;
      w.heading = Math.atan2(home.x - w.at.x, home.z - w.at.z);
      w.drift.set(Math.sin(w.heading), 0, Math.cos(w.heading)).multiplyScalar(WAVE_SPEED * 0.2);
      w.back += WAVE_SPEED * dt;
      w.range = w.gone + Math.max(0, Math.hypot(home.x - w.at.x, home.z - w.at.z) - 0.7); // ends in the hero's hands, wherever they went
    }
    this.live = this.live.filter((w) => w.gone < w.range && w.back < 40);
    this.live.forEach((w, i) => {
      w.gone += WAVE_SPEED * dt;
      w.at.x += Math.sin(w.heading) * WAVE_SPEED * dt; w.at.z += Math.cos(w.heading) * WAVE_SPEED * dt;
      w.at.y = floorAt(w.at.x, w.at.z);
      this.put.setXYZW(i, w.at.x, w.at.y, w.at.z, w.heading);
      this.fade.setXY(i, Math.min(1, (w.range - w.gone) / 2.5, w.back < 0 ? 1 : 0.25 + w.back / 2), 0.7 + 0.3 * Math.min(1, w.gone / 2.5));
    });
    this.put.needsUpdate = this.fade.needsUpdate = true;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.live.length;
    this.mesh.visible = this.live.length > 0;
    return this.live;
  }

  clear() { this.live = []; this.mesh.visible = false; }
}
