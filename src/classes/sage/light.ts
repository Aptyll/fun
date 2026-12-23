import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

// Lamplight as the Lantern Sage uses it, in three shapes: a glow in the air, a pool on the ground, and a shaft between two points.
// Whoever has light to show asks for it anew each frame, so nothing can be left burning. Each shape is one draw call, and none when there is no light.
// What an ability reaches ends in a clear but uneven brushed edge, and the light of a lamp fades out. A drawn outline on the ground would read as a ritual circle, and as an enemy's warning.

const WARM = /* glsl */ `vec3 warm(float k){ return mix(vec3(1.0,0.20,0.025), vec3(1.0,0.47,0.12), clamp(k,0.0,1.0)); }`;
const HEAD = /* glsl */ `varying vec2 vQ; varying vec4 vA, vB; ${WARM}`;
/** Like softDepth, but light on the ground also covers grass and small stones standing in it. */
const OVER = /* glsl */ `float over(){ return clamp((viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.75)/0.35,0.0,1.0); }`;

class Layer {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private rows: THREE.InstancedBufferAttribute[];
  private n = 0;

  constructor(pipe: Pipeline, private most: number, rows: number, order: number, vert: string, frag: string) {
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index; this.geo.setAttribute('position', q.getAttribute('position'));
    this.rows = Array.from({ length: rows }, (_, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.geo.setAttribute(`a${i}`, a);
      return a;
    });
    this.mesh = new THREE.Mesh(this.geo, additive(pipe, `${this.rows.map((_, i) => `attribute vec4 a${i};`).join('')} uniform float uTime; ${HEAD} ${vert}`, `${HEAD} ${OVER} ${frag}`));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }

  put(...values: number[]) {
    if (this.n === this.most) return;
    this.rows.forEach((r, i) => r.setXYZW(this.n, values[i * 4], values[i * 4 + 1], values[i * 4 + 2], values[i * 4 + 3]));
    this.n++;
  }

  flush() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (this.n) for (const r of this.rows) r.needsUpdate = true;
    this.n = 0;
  }
}

export interface PoolShape {
  /** 0 to 1: a wave of light on its way out to the edge. Left out: none. */
  front?: number;
  /** Only this way, so many radians to each side. */
  heading?: number; spread?: number;
  /** It ends where an ability ends, so that has to show. Left out: it fades like the light of any lamp. */
  edge?: boolean;
  /** Tells pools apart, so they do not flicker together. */
  seed?: number;
}

export class Lamplight {
  readonly group = new THREE.Group();
  private glows: Layer; private pools: Layer; private shafts: Layer;

  constructor(pipe: Pipeline) {
    // on the ground. vA: strength, front, half opening, seed
    this.pools = new Layer(pipe, 48, 2, 0, /* glsl */ `void main(){ vQ=position.xy*2.2; vA=a1; vB=a0; vB.y=step(a1.y,0.0); float c=cos(a0.w), s=sin(a0.w); vec2 p=vQ*a1.x; vB.w=a1.x;
        vA.x=abs(a1.y); gl_Position=projectionMatrix*viewMatrix*vec4(a0.xyz+vec3(p.x*c+p.y*s,0.15,-p.x*s+p.y*c),1.); }`,
      /* glsl */ `void main(){ float r=length(vQ); if(r>1.1) discard; float a=atan(vQ.x,vQ.y), seed=fract(vA.w), wide=floor(vA.w)/100.0, R=vB.w;
        vec2 w=vB.xz+vQ*R; float n=texture2D(uNoise, w*0.16+vec2(uTime*0.03,-uTime*0.02)+seed).r-0.5, m=texture2D(uNoise, w*0.45-uTime*0.05+seed).g-0.5;
        float slats=0.5+0.5*cos(a*7.0+seed*6.0+sin(uTime*0.7+seed*9.0)*0.35), e=r+n*0.22; // the lamp's ribs throw soft shadows that swing with it
        float body=(1.0-smoothstep(0.55,1.02,e))*(0.30+0.70*exp(-r*r*2.6))*(1.0-0.42*slats*smoothstep(0.12,0.45,r))*(0.88+m*0.55);
        body+=vB.y*0.18*(1.0-smoothstep(0.90,0.95,r+n*0.13+m*0.05))*smoothstep(0.35,0.90,r); // as far as it reaches
        float f=vA.z, ring=f<0.0?0.0:exp(-pow((r+n*0.10-f)/(0.05+0.10*f),2.0))*(1.0-f)*1.5+smoothstep(f+0.04,f*0.5,r)*(1.0-f)*(1.0-f)*0.9;
        float cone=wide<=0.0?1.0:smoothstep(wide*1.12,wide*0.55,abs(a))*smoothstep(0.02,0.12,r);
        float flick=0.94+0.06*sin(uTime*8.0+seed*40.0+sin(uTime*5.1)*2.0);
        gl_FragColor=vec4((warm(0.95-r*0.9)*body*vA.x*0.40+warm(0.7)*ring*0.42*abs(vA.x))*cone*flick*over(),1.0); }`);
    // in the air. vA: strength, shape (0 round, 1 a small spark)
    this.glows = new Layer(pipe, 180, 2, 3, /* glsl */ `void main(){ vQ=position.xy*2.0; vA=a1; vB=a0; vec4 v=viewMatrix*vec4(a0.xyz,1.); v.xyz-=normalize(v.xyz)*0.25; v.xy+=position.xy*a0.w; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `void main(){ float r=length(vQ), f=0.93+0.07*sin(uTime*9.0+vA.z*30.0+sin(uTime*5.3+vA.z*9.0)*2.0);
        float soft=pow(max(0.,1.-r),2.6)*0.34+exp(-r*r*26.0)*0.62, spark=exp(-r*r*14.0)*1.3+pow(max(0.,1.-r),3.0)*0.35;
        gl_FragColor=vec4(warm(mix(1.0-r*1.1,0.95-r*0.6,vA.y))*mix(soft,spark,vA.y)*vA.x*f*softDepth(0.12),1.0); }`);
    // from a to b, always turned to the camera. a0: from and its width, a1: to and its width, a2: strength, how fast it streams, seed, fade at the far end
    this.shafts = new Layer(pipe, 64, 3, 2, /* glsl */ `void main(){ float y=position.y+0.5; vec4 p=viewMatrix*vec4(mix(a0.xyz,a1.xyz,y),1.), d=viewMatrix*vec4(a1.xyz-a0.xyz,0.); vec2 u=length(d.xy)>1e-4?normalize(d.xy):vec2(0.,1.);
        float w=mix(a0.w,a1.w,y); vQ=vec2(position.x*2.0,y); vA=a2; vB=vec4(length(a1.xyz-a0.xyz),a0.w,a1.w,w); p.xy+=vec2(u.y,-u.x)*position.x*w; gl_Position=projectionMatrix*p; }`,
      /* glsl */ `void main(){ float x=vQ.x, y=vQ.y, l=y*vB.x; // threads of light, and dust drifting through them
        float n=texture2D(uNoise, vec2(x*0.34+vA.z*7.0, l*0.055-uTime*0.22*vA.y+vA.z)).r, m=texture2D(uNoise, vec2(x*0.9-vA.z*5.0, l*0.16-uTime*0.6*vA.y)).g;
        float side=pow(max(0.0,1.0-x*x),1.5), core=exp(-x*x*9.0)*exp(-y*2.2), ends=smoothstep(0.0,0.06,y)*mix(1.0,1.0-smoothstep(0.25,1.0,y),vA.w);
        gl_FragColor=vec4((warm(0.75-abs(x)*0.6)*side*(0.35+0.9*smoothstep(0.32,0.72,n))*0.62+warm(1.0)*core*0.8+warm(1.0)*smoothstep(0.66,0.8,m)*side*0.5)*ends*vA.x*0.75*softDepth(0.35),1.0); }`);
    this.group.add(this.pools.mesh, this.shafts.mesh, this.glows.mesh);
  }

  /** A glow of `size` metres in the air. `spark`: small and sharp instead of soft. */
  glow(at: THREE.Vector3, size: number, strength: number, seed = 0, spark = false) { if (strength > 0.004) this.glows.put(at.x, at.y, at.z, size, strength, +spark, seed, 0); }

  /** Light on the ground, `radius` metres around a point. */
  pool(at: { x: number; y: number; z: number }, radius: number, strength: number, o: PoolShape = {}) {
    if (strength > 0.004) this.pools.put(at.x, at.y, at.z, o.heading ?? 0, radius, o.edge ? -strength : strength, o.front ?? -1, Math.round((o.spread ?? 0) * 100) + ((o.seed ?? 0.3) % 1) * 0.99);
  }

  /** A shaft from `a` to `b` with a width at each end. `stream` is how fast dust drifts along it, `fade` how much of it is gone at `b`. */
  shaft(a: THREE.Vector3, b: THREE.Vector3, wa: number, wb: number, strength: number, o: { stream?: number; seed?: number; fade?: number } = {}) {
    if (strength > 0.004) this.shafts.put(a.x, a.y, a.z, wa, b.x, b.y, b.z, wb, strength, o.stream ?? 1, o.seed ?? 0, o.fade ?? 1);
  }

  /** Call once a frame, after everyone asked. */
  flush() { this.pools.flush(); this.glows.flush(); this.shafts.flush(); }
}
