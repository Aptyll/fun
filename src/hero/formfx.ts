import * as THREE from 'three';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

/** What the ring around the hero does: a gust thrown outward, a wheel of fire, or a quick flare outward. */
export type Swirl = 'gust' | 'wheel' | 'flare';
const KIND: Record<Swirl, number> = { gust: 0, wheel: 1, flare: 2 };

/** A disc of streaks on the ground around the hero, for abilities that reach all the way round. */
export class SwirlRing {
  readonly mesh: THREE.Mesh;
  private age = { value: 9 }; private life = { value: 1 }; private kind = { value: 0 }; private radius = { value: 1 };

  constructor(pipe: Pipeline) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), additive(pipe,
      /* glsl */ `varying vec2 vP; uniform float uRadius; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*uRadius,0.,position.z*uRadius,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uAge, uLife, uKind; void main(){
        float r=length(vP), a=atan(vP.y,vP.x)/6.28318, k=uAge/uLife; if(r>1.0||k>1.0) discard;
        float show=smoothstep(0.0,0.12,k)*smoothstep(1.0,0.7,k); vec3 c;
        if(uKind<0.5){ // long arms thrown outward
          float w=a-log(r+0.05)*0.42, n=texture2D(uNoise, vec2(w*3.0, r*0.22-uAge*1.1)).r, m=texture2D(uNoise, vec2(w*7.0, r*0.35-uAge*1.6)).g;
          float arm=pow(0.5+0.5*cos(6.28318*(w*5.0)+uAge*3.0),3.0), s=arm*smoothstep(0.35,0.8,n)*1.5+smoothstep(0.62,0.95,m)*0.6;
          float rim=exp(-pow((r-0.96*(1.0-pow(1.0-k,2.0)))/0.05,2.0));
          c=mix(vec3(1.0,0.13,0.015),vec3(1.0,0.36,0.08),1.0-r)*(s*smoothstep(1.0,0.75,r)*smoothstep(0.06,0.3,r)*1.35+rim*0.6)*show;
        } else if(uKind<1.5){ // fire dragged round by the blade
          float w=a+uAge*3.6, n=texture2D(uNoise, vec2(w*2.0, r*0.9)).r, m=texture2D(uNoise, vec2(w*5.0+r*0.6, r*1.6-uAge*0.6)).g;
          float band=smoothstep(0.42,0.80,r)*smoothstep(1.0,0.86,r), rim=exp(-pow((r-0.86)/0.035,2.0));
          c=(mix(vec3(1.0,0.07,0.005),vec3(1.0,0.28,0.05),r)*band*smoothstep(0.40,0.80,n*0.55+m*0.55)*1.9+vec3(1.0,0.40,0.10)*rim*(0.2+n)*0.9)*show;
        } else { float R=1.0-pow(1.0-k,3.0), ring=exp(-pow((r-R*0.92)/(0.022+0.03*k),2.0)), ray=pow(texture2D(uNoise, vec2(a*4.0,0.7)).r,2.0);
          c=vec3(1.0,0.42,0.09)*(ring*1.3+ray*smoothstep(R,R*0.4,r)*smoothstep(0.1,0.4,r)*1.5)*(1.0-k)*(1.0-k); }
        gl_FragColor=vec4(c*softDepth(0.12),1.0); }`, { uAge: this.age, uLife: this.life, uKind: this.kind, uRadius: this.radius }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  start(what: Swirl, radius: number, seconds: number) { this.kind.value = KIND[what]; this.radius.value = radius; this.life.value = seconds; this.age.value = 0; }
  /** Fades out within a moment, wherever it was. */
  stop() { this.age.value = Math.max(this.age.value, this.life.value * 0.8); }

  update(dt: number, at: THREE.Vector3) {
    this.age.value += dt;
    this.mesh.visible = this.age.value < this.life.value;
    this.mesh.position.set(at.x, floorAt(at.x, at.z) + 0.16, at.z);
  }

  clear() { this.age.value = 99; this.mesh.visible = false; }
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
    const glow = new THREE.Mesh(quads(PATCHES, r.spot, r.spotLife), additive(pipe,
      /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vK, vS; uniform float uTime; void main(){ vQ=position.xy*2.0; float a=uTime-aB.x, k=a/aB.y; vS=aB.z;
        vK=(k<0.0||k>1.0)?0.0:smoothstep(0.0,0.18,a)*smoothstep(1.0,0.72,k); float s=aA.w*2.3*step(0.001,vK);
        gl_Position=projectionMatrix*viewMatrix*vec4(aA.xyz+vec3(position.x*s,0.0,position.y*s),1.); }`,
      /* glsl */ `varying vec2 vQ; varying float vK, vS; void main(){ float r=length(vQ)*1.15; if(r>1.15) discard;
        float n=texture2D(uNoise, vQ*0.32+vS+vec2(0.,uTime*0.05)).r, m=texture2D(uNoise, vQ*0.7-vS-vec2(uTime*0.07,0.)).g, edge=smoothstep(1.0,0.62,r+(n-0.5)*0.5);
        float veins=smoothstep(0.16,0.0,abs(n*0.6+m*0.4-0.5));
        gl_FragColor=vec4((vec3(1.0,0.10,0.008)*(0.34+0.7*m)+vec3(1.0,0.34,0.05)*veins*1.3)*edge*vK*softDepth(0.12),1.0); }`));
    const fire = new THREE.Mesh(quads(TONGUES, r.at, r.go), additive(pipe,
      /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vK, vS; uniform float uTime; void main(){ vQ=position.xy+0.5; float a=uTime-aB.x, k=a/aB.y; vS=aB.z;
        vK=(k<0.0||k>1.0)?0.0:smoothstep(0.0,0.22,a)*smoothstep(1.0,0.75,k); float s=aA.w*(0.75+0.25*sin(uTime*(5.0+vS*4.0)+vS*40.0))*(0.35+0.65*vK)*step(0.001,vK);
        vec4 v=viewMatrix*vec4(aA.xyz,1.); v.xy+=vec2(position.x*0.62,position.y+0.42)*s; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vK, vS; void main(){ float y=vQ.y, n=texture2D(uNoise, vec2(vQ.x*0.35+vS*7.0, y*0.30-uTime*0.55+vS)).r-0.5, m=texture2D(uNoise, vec2(vQ.x*0.9-vS*3.0, y*0.6-uTime*0.95)).g-0.5;
        float x=(vQ.x-0.5+(n*0.55+m*0.25)*y)*2.0, w=0.62*pow(max(0.0,1.0-y),0.75)*smoothstep(0.0,0.16,y)+0.02, d=1.0-abs(x)/w;
        float body=smoothstep(0.0,0.55,d+m*0.5)*smoothstep(1.0,0.55,y), core=smoothstep(0.45,1.0,d)*smoothstep(0.7,0.05,y);
        gl_FragColor=vec4((mix(vec3(1.0,0.20,0.02),vec3(0.9,0.05,0.004),y)*body*2.1+vec3(1.0,0.48,0.12)*core*1.5)*vK*softDepth(0.10),1.0); }`));
    glow.frustumCulled = fire.frustumCulled = false;
    fire.renderOrder = 1;
    this.group.add(glow, fire);
    this.group.visible = false;
  }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private put(a: THREE.InstancedBufferAttribute, i: number, x: number, y: number, z: number, w: number) { a.setXYZW(i, x, y, z, w); a.needsUpdate = true; }

  /** Sets a patch of ground on fire for `life` seconds. */
  light(x: number, z: number, radius: number, life: number, t: number) {
    const { rows } = this, p = this.nextPatch, n = Math.round(3 + radius * radius * 9);
    this.nextPatch = (p + 1) % PATCHES;
    this.put(rows.spot, p, x, floorAt(x, z) + 0.12, z, radius);
    this.put(rows.spotLife, p, t, life, this.rnd(), 0);
    for (let k = 0; k < n; k++) {
      const i = this.nextTongue, a = this.rnd() * 6.283, d = radius * 0.95 * Math.sqrt(this.rnd()), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      this.nextTongue = (i + 1) % TONGUES;
      this.put(rows.at, i, tx, floorAt(tx, tz) + 0.04, tz, (0.75 + 0.8 * this.rnd()) * (1.15 - (0.45 * d) / radius) * Math.min(1, 0.55 + radius * 0.3));
      this.put(rows.go, i, t + this.rnd() * 0.18, life * (0.72 + 0.28 * this.rnd()), this.rnd(), 0);
    }
    this.until = Math.max(this.until, t + life + 0.3);
  }

  update(t: number) { this.group.visible = t < this.until; }

  clear() { for (const a of Object.values(this.rows)) { a.array.fill(-99); a.needsUpdate = true; } this.until = -99; this.group.visible = false; }
}
