import * as THREE from 'three';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { painted } from '../world/fx';

const TINT = { uTint: { value: new THREE.Vector3(1.0, 0.25, 0.03) } };

/** What the ring around the hero does: a gust thrown outward, a wheel of fire, a quick flare outward, or a band of light that runs down like a clock. */
export type Swirl = 'gust' | 'wheel' | 'flare' | 'wait';
const KIND: Record<Swirl, number> = { gust: 0, wheel: 1, flare: 2, wait: 3 };

/** A disc of streaks on the ground around the hero, for abilities that reach all the way round. */
class SwirlRing {
  readonly mesh: THREE.Mesh;
  private age = { value: 9 }; private life = { value: 1 }; private kind = { value: 0 }; private radius = { value: 1 };
  private tint = { value: new THREE.Color() };

  constructor(pipe: Pipeline) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), painted(pipe,
      /* glsl */ `varying vec2 vP; uniform float uRadius; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*uRadius,0.,position.z*uRadius,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uAge, uLife, uKind; uniform vec3 uTint; void main(){
        float r=length(vP), a=atan(vP.y,vP.x)/6.28318, k=uAge/uLife; if(r>1.0||k>1.0) discard;
        float show=smoothstep(0.0,0.12,k)*smoothstep(1.0,0.7,k), h=0.0, on=0.0;
        if(uKind<0.5){ // long arms thrown outward, like leaves of flame
          float w=a-log(r+0.05)*0.42, n=texture2D(uNoise, vec2(w*3.0, r*0.22-uAge*1.1)).r, m=texture2D(uNoise, vec2(w*7.0, r*0.35-uAge*1.6)).g;
          float arm=0.5+0.5*cos(6.28318*(w*5.0)+uAge*3.0), R=0.97*(1.0-pow(1.0-k,2.2)), rim=exp(-pow((r-R)/0.045,2.0));
          float body=arm*0.75+(n-0.5)*0.9+(m-0.5)*0.5+rim*0.45; on=smoothstep(0.60,0.74,body)*smoothstep(0.10,0.30,r)*smoothstep(R+0.06,R-0.02,r);
          h=0.22+0.30*(body-0.5)+0.32*rim-0.22*k;
        } else if(uKind<1.5){ // fire dragged round by the blade
          float w=a+uAge*3.6, n=texture2D(uNoise, vec2(w*2.0, r*0.9)).r, m=texture2D(uNoise, vec2(w*5.0+r*0.6, r*1.6-uAge*0.6)).g;
          float band=smoothstep(0.40,0.86,r), rim=exp(-pow((r-0.88)/0.05,2.0)), body=n*0.6+m*0.5+band*0.35;
          on=smoothstep(0.62,0.78,body)*smoothstep(0.38,0.5,r)*smoothstep(0.99,0.93,r); h=0.12+0.45*band*n+0.35*rim+(m-0.5)*0.4;
        } else if(uKind<2.5){ float R=1.0-pow(1.0-k,3.0), n=texture2D(uNoise, vec2(a*4.0,0.7+r*0.1)).r, d=R*0.94-r, lip=smoothstep(0.0,0.02,d)*exp(-max(d,0.0)*(18.0+16.0*k)), ray=smoothstep(0.5,0.75,n)*step(0.0,d)*exp(-max(d,0.0)*3.5)*smoothstep(0.1,0.3,r);
          on=clamp(lip+ray,0.0,1.0); h=0.30+0.5*lip+0.15*ray-0.2*k; show=(1.0-k)*smoothstep(1.0,0.6,k);
        } else { // what is left of the time is what is left of the band, and its end burns brightest
          float w=fract(a+0.25), left=1.0-k, n=texture2D(uNoise, vec2(a*5.0+uTime*0.3, r*0.6)).r, band=smoothstep(0.17,0.05,abs(r-0.80)+(n-0.5)*0.10);
          on=band*smoothstep(left+0.004,left-0.004,w); h=0.34+0.30*n+0.5*exp(-(left-w)*26.0); show=smoothstep(0.0,0.10,k); }
        h=mix(h,floor(h*7.0+0.5)/7.0,0.45);
        gl_FragColor=vec4(burn(h,uTint),0.62)*on*show*softDepth(0.12); }`, { uAge: this.age, uLife: this.life, uKind: this.kind, uRadius: this.radius, uTint: this.tint }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get idle() { return this.age.value >= this.life.value; }
  is(what: Swirl) { return !this.idle && this.kind.value === KIND[what]; }
  start(what: Swirl, radius: number, seconds: number, tint: THREE.Color) {
    this.kind.value = KIND[what]; this.radius.value = radius; this.life.value = seconds; this.age.value = 0; this.tint.value.copy(tint);
  }
  stop() { this.age.value = Math.max(this.age.value, this.life.value * 0.8); }

  update(dt: number, at: THREE.Vector3) {
    this.age.value += dt;
    this.mesh.visible = !this.idle;
    if (this.mesh.visible) this.mesh.position.set(at.x, floorAt(at.x, at.z) + 0.16, at.z);
  }

  clear() { this.age.value = 99; this.mesh.visible = false; }
}

/** A few of them, since a mastered ability shows both of its shapes at once. */
export class Swirls {
  readonly group = new THREE.Group();
  private rings: SwirlRing[];
  private next = 0;

  constructor(pipe: Pipeline) { this.rings = [0, 1, 2].map(() => new SwirlRing(pipe)); this.group.add(...this.rings.map((r) => r.mesh)); }

  start(what: Swirl, radius: number, seconds: number, tint: THREE.Color) {
    const free = this.rings.find((r) => r.idle) ?? this.rings[this.next++ % this.rings.length];
    free.start(what, radius, seconds, tint);
  }
  /** Those of this kind fade out within a moment, wherever they were. */
  stop(what: Swirl) { for (const r of this.rings) if (r.is(what)) r.stop(); }
  update(dt: number, at: THREE.Vector3) { for (const r of this.rings) r.update(dt, at); }
  clear() { for (const r of this.rings) r.clear(); }
}

const PATCHES = 24, TONGUES = 320;

/** Flames that stand on the ground for a while: a glowing patch each, with tongues of fire on it. */
export class GroundFire {
  readonly group = new THREE.Group();
  private rows: Record<'spot' | 'spotLife' | 'at' | 'go', THREE.InstancedBufferAttribute>;
  private nextPatch = 0; private nextTongue = 0; private until = -99; private seed = 7;

  constructor(pipe: Pipeline) {
    const row = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage);
    const r = this.rows = { spot: row(PATCHES), spotLife: row(PATCHES), at: row(TONGUES), go: row(TONGUES) };
    const q = new THREE.PlaneGeometry(1, 1), quads = (n: number, a: THREE.InstancedBufferAttribute, b: THREE.InstancedBufferAttribute) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aA', a); g.setAttribute('aB', b); g.instanceCount = n;
      return g;
    };
    // aA: place and size, aB: birth, life, own number
    const glow = new THREE.Mesh(quads(PATCHES, r.spot, r.spotLife), painted(pipe,
      /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vK, vS; uniform float uTime; void main(){ vQ=position.xy*2.0; float a=uTime-aB.x, k=a/aB.y; vS=aB.z;
        vK=(k<0.0||k>1.0)?0.0:smoothstep(0.0,0.18,a)*smoothstep(1.0,0.72,k); float s=aA.w*2.3*step(0.001,vK);
        gl_Position=projectionMatrix*viewMatrix*vec4(aA.xyz+vec3(position.x*s,0.0,position.y*s),1.); }`,
      /* glsl */ `varying vec2 vQ; varying float vK, vS; uniform vec3 uTint; void main(){ float r=length(vQ)*1.15; if(r>1.15) discard;
        float n=texture2D(uNoise, vQ*0.32+vS+vec2(0.,uTime*0.05)).r, m=texture2D(uNoise, vQ*0.7-vS-vec2(uTime*0.07,0.)).g, edge=smoothstep(1.0,0.62,r+(n-0.5)*0.5);
        float veins=smoothstep(0.16,0.0,abs(n*0.6+m*0.4-0.5));
        float h=0.06+0.34*m*n+0.36*veins; // coals: dark, with bright seams
        gl_FragColor=vec4(burn(h,uTint)*0.9,0.55)*edge*vK*softDepth(0.12); }`, TINT));
    const fire = new THREE.Mesh(quads(TONGUES, r.at, r.go), painted(pipe,
      /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vK, vS; uniform float uTime; void main(){ vQ=position.xy+0.5; float a=uTime-aB.x, k=a/aB.y; vS=aB.z;
        vK=(k<0.0||k>1.0)?0.0:smoothstep(0.0,0.22,a)*smoothstep(1.0,0.75,k); float s=aA.w*(0.75+0.25*sin(uTime*(5.0+vS*4.0)+vS*40.0))*(0.35+0.65*vK)*step(0.001,vK);
        vec4 v=viewMatrix*vec4(aA.xyz,1.); v.xy+=vec2(position.x*0.92,position.y+0.36)*s; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vK, vS; uniform vec3 uTint; void main(){ vec3 d=tongue(uTime*(1.0+0.35*vS)+vS*9.0, fract(vS*7.0)>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
        float a=smoothstep(0.55-0.5*vK,0.8-0.5*vK,d.g); gl_FragColor=vec4(burn(d.r+0.08*a,uTint)*(0.75+0.5*d.b),0.85)*a*softDepth(0.10); }`, TINT));
    glow.frustumCulled = fire.frustumCulled = false;
    fire.renderOrder = 1;
    this.group.add(glow, fire);
    this.group.visible = false;
  }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private put(a: THREE.InstancedBufferAttribute, i: number, x: number, y: number, z: number, w: number) { a.setXYZW(i, x, y, z, w); a.needsUpdate = true; }

  /** Sets a patch of ground on fire for `life` seconds. `tall` stretches its flames. */
  light(x: number, z: number, radius: number, life: number, t: number, tall = 1) {
    const { rows } = this, p = this.nextPatch, n = Math.round(3 + radius * radius * 5);
    this.nextPatch = (p + 1) % PATCHES;
    this.put(rows.spot, p, x, floorAt(x, z) + 0.12, z, radius);
    this.put(rows.spotLife, p, t, life, this.rnd(), 0);
    for (let k = 0; k < n; k++) {
      const i = this.nextTongue, a = this.rnd() * 6.283, d = radius * 0.95 * Math.sqrt(this.rnd()), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      this.nextTongue = (i + 1) % TONGUES;
      this.put(rows.at, i, tx, floorAt(tx, tz) + 0.04, tz, (0.95 + 1.0 * this.rnd()) * tall * (1.15 - (0.45 * d) / radius) * Math.min(1, 0.55 + radius * 0.3));
      this.put(rows.go, i, t + this.rnd() * 0.18, life * (0.72 + 0.28 * this.rnd()), this.rnd(), 0);
    }
    this.until = Math.max(this.until, t + life + 0.3);
  }

  update(t: number) { this.group.visible = t < this.until; }

  clear() { for (const a of Object.values(this.rows)) { a.array.fill(-99); a.needsUpdate = true; } this.until = -99; this.group.visible = false; }
}
