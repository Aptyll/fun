import * as THREE from 'three';
import { additive } from '../world/fx';
import type { Pipeline } from '../render/pipeline';

const SEG = 72, LIFE = 0.17;

/** Ember ribbon that follows the cutting edge through a swing. */
export class SwordTrail {
  private rows: { a: THREE.Vector3; b: THREE.Vector3; t: number; k: number }[] = [];
  private pos = new THREE.BufferAttribute(new Float32Array(SEG * 6), 3).setUsage(THREE.DynamicDrawUsage);
  private info = new THREE.BufferAttribute(new Float32Array(SEG * 6), 3).setUsage(THREE.DynamicDrawUsage); // across, age, strength
  readonly mesh: THREE.Mesh;

  constructor(pipe: Pipeline) {
    const g = new THREE.BufferGeometry(), index: number[] = [];
    for (let i = 0; i < SEG - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index); g.setAttribute('position', this.pos); g.setAttribute('aInfo', this.info);
    this.mesh = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec3 aInfo; varying vec3 vI; void main(){ vI=aInfo; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      /* glsl */ `varying vec3 vI; void main(){
        float x=vI.x, age=vI.y; float body=smoothstep(0.0,0.75,x)*smoothstep(1.0,0.95,x), edge=smoothstep(0.90,0.975,x)*smoothstep(1.0,0.98,x);
        float n=texture2D(uNoise, vec2(x*0.55, age*0.5+uTime*0.15)).r;
        float fade=pow(1.0-age,1.6); body*=mix(1.0, smoothstep(0.25,0.75,n), min(1.0,age*1.6));
        vec3 c=vec3(1.0,0.22,0.03)*body*0.85 + vec3(1.0,0.50,0.16)*edge*2.2 + vec3(1.0,0.42,0.10)*body*pow(1.0-age,6.0)*1.1;
        gl_FragColor=vec4(c*fade*vI.z*softDepth(0.08),1.0); }`));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  add(a: THREE.Vector3, b: THREE.Vector3, t: number, k: number) {
    if (k > 0.02 || (this.rows.length && this.rows[this.rows.length - 1].k > 0.02)) this.rows.push({ a: a.clone(), b: b.clone(), t, k });
  }

  update(t: number) {
    const R = (this.rows = this.rows.filter((r) => t - r.t < LIFE && r.t <= t + 1e-4)), n = R.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    const p = new THREE.Vector3();
    for (let i = 0; i < SEG; i++) {
      const f = (i / (SEG - 1)) * (n - 1), j = Math.min(n - 2, Math.floor(f)), u = f - j;
      const [r0, r1, r2, r3] = [R[Math.max(0, j - 1)], R[j], R[j + 1], R[Math.min(n - 1, j + 2)]];
      const age = (t - (r1.t + (r2.t - r1.t) * u)) / LIFE, k = r1.k + (r2.k - r1.k) * u;
      (['a', 'b'] as const).forEach((s, c) => {
        for (let q = 0; q < 3; q++) {
          const [y0, y1, y2, y3] = [r0, r1, r2, r3].map((r) => r[s].getComponent(q));
          p.setComponent(q, 0.5 * (2 * y1 + (y2 - y0) * u + (2 * y0 - 5 * y1 + 4 * y2 - y3) * u * u + (3 * y1 - y0 - 3 * y2 + y3) * u * u * u));
        }
        this.pos.setXYZ(i * 2 + c, p.x, p.y, p.z);
        this.info.setXYZ(i * 2 + c, c, Math.max(0, age), k);
      });
    }
    this.pos.needsUpdate = this.info.needsUpdate = true;
  }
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

  fire(at: THREE.Vector3, t: number) { this.group.position.copy(at); this.start = t; }

  update(t: number) {
    this.age.value = t - this.start;
    this.group.visible = this.age.value >= 0 && this.age.value < 0.85;
  }
}
