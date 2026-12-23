import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

const DROPS = 420, SHEETS = 10, STEPS = 18;
const CLEAR = new THREE.Color(0.42, 0.78, 1.0);

/** Water in the air: the jet from the heron's bill, drops, and crowns where something heavy meets the flood. Three draw calls, only while in use. */
export class Spray {
  readonly group = new THREE.Group();
  /** The jet: from the bill to the ground, and how strong, 0 to 1. `arch` lifts its middle, in metres. */
  readonly from = new THREE.Vector3(); readonly to = new THREE.Vector3(); jet = 0; arch = 0; wide = 0.34;
  /** 0 clear water, 1 water full of the Glare. */
  readonly glare = { value: 1 };
  private uFrom = { value: this.from }; private uTo = { value: this.to }; private uJet = { value: 0 }; private uArch = { value: 0 }; private uWide = { value: 0.3 };
  private drops: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private crowns: typeof this.drops; private stream: THREE.Mesh;
  private aFrom = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4).fill(-99), 4); private aVel = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4);
  private aCrown = new THREE.InstancedBufferAttribute(new Float32Array(SHEETS * 4).fill(-99), 4); private aSize = new THREE.InstancedBufferAttribute(new Float32Array(SHEETS), 1);
  private next = 0; private nextCrown = 0; private until = 0; private untilCrown = 0;

  constructor(pipe: Pipeline, tint: THREE.Color) {
    const tints = { uGlare: this.glare, uTint: { value: tint }, uClear: { value: CLEAR } };
    const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('aFrom', this.aFrom.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aVel', this.aVel.setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = DROPS;
    // each drop is drawn out along the way it flies
    this.drops = new THREE.Mesh(g, additive(pipe, /* glsl */ `
      attribute vec4 aFrom, aVel; varying vec2 vUv; varying float vA; uniform float uTime;
      void main(){
        float t = uTime - aFrom.w, life = abs(aVel.w); vUv = position.xy; vA = smoothstep(1.0, 0.6, t/life);
        if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 p = aFrom.xyz + aVel.xyz*t - vec3(0.0, 5.2*t*t, 0.0), v = aVel.xyz - vec3(0.0, 10.4*t, 0.0);
        vec4 c = viewMatrix*vec4(p, 1.0); vec2 d = (viewMatrix*vec4(v, 0.0)).xy; float s = length(d); d = s > 0.01 ? d/s : vec2(0.0, 1.0);
        float size = 0.026 + 0.032*fract(aFrom.x*7.3 + aFrom.z*3.1);
        c.xy += d*position.y*size*(1.0 + min(s*0.35, 3.0)) + vec2(-d.y, d.x)*position.x*size; gl_Position = projectionMatrix*c;
      }`, /* glsl */ `
      varying vec2 vUv; varying float vA; uniform float uGlare; uniform vec3 uTint, uClear;
      void main(){ float r = length(vUv), v = pow(max(0.0, 1.0 - r), 1.4); gl_FragColor = vec4((mix(uClear, mix(uClear, uTint, 0.55), uGlare)*0.8 + 0.5*exp(-r*r*8.0))*v*vA*1.1*softDepth(0.04), 1.0); }`, tints));

    const q = new THREE.InstancedBufferGeometry(), ring = new THREE.CylinderGeometry(1, 1, 1, 40, 5, true).translate(0, 0.5, 0);
    q.index = ring.index; q.setAttribute('position', ring.getAttribute('position')); q.setAttribute('uv', ring.getAttribute('uv'));
    q.setAttribute('aCrown', this.aCrown.setUsage(THREE.DynamicDrawUsage)); q.setAttribute('aSize', this.aSize.setUsage(THREE.DynamicDrawUsage)); q.instanceCount = SHEETS;
    // a wall of water that rises, leans outward and tears
    this.crowns = new THREE.Mesh(q, additive(pipe, /* glsl */ `
      attribute vec4 aCrown; attribute float aSize; varying vec2 vUv; varying float vK, vSeed; uniform float uTime;
      void main(){
        float t = (uTime - aCrown.w)/(0.55 + aSize*0.10); vK = t; vUv = uv; vSeed = fract(aCrown.x*0.37 + aCrown.z*0.71);
        if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float h = aSize*1.15*4.0*t*(1.0 - t)*(0.75 + 0.35*sin(uv.x*44.0 + vSeed*9.0) *sin(uv.x*19.0)), r = aSize*(0.45 + 0.75*sqrt(t)) + uv.y*aSize*0.30*t;
        gl_Position = projectionMatrix*viewMatrix*vec4(aCrown.xyz + vec3(position.x*r, position.y*h, position.z*r), 1.0);
      }`, /* glsl */ `
      varying vec2 vUv; varying float vK, vSeed; uniform float uGlare; uniform vec3 uTint, uClear;
      void main(){
        float n = texture2D(uNoise, vec2(vUv.x*2.0 + vSeed, vUv.y*0.35 - uTime*0.5)).r, m = texture2D(uNoise, vec2(vUv.x*5.0 - vSeed, vUv.y*0.8 - uTime*0.9)).g;
        float tear = smoothstep(vK*0.75 + vUv.y*0.30, vK*0.75 + vUv.y*0.30 + 0.28, n*0.6 + m*0.5 + 0.12), edge = smoothstep(0.7, 1.0, vUv.y);
        vec3 c = mix(uClear, mix(uClear, uTint, 0.6), uGlare);
        gl_FragColor = vec4(c*tear*(0.20 + 0.5*edge + 0.35*m)*(1.0 - vK)*1.1*softDepth(0.2), 1.0);
      }`, tints));

    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= STEPS; i++) for (const s of [-1, 1]) for (const k of [0, 1]) pos.push(s, i / STEPS, k);
    for (let i = 0; i < STEPS; i++) for (const k of [0, 1]) { const a = i * 4 + k, b = a + 2, c = a + 4, d = a + 6; idx.push(a, c, b, b, c, d); }
    const j = new THREE.BufferGeometry(); j.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); j.setIndex(idx);
    this.stream = new THREE.Mesh(j, additive(pipe, /* glsl */ `
      uniform vec3 uFrom, uTo; uniform float uJet, uArch, uWide; varying vec3 vQ;
      void main(){
        float t = position.y; vec3 a = uFrom, b = uTo, p = mix(a, b, t) + vec3(0.0, uArch*4.0*t*(1.0 - t), 0.0), d = normalize(b - a + vec3(0.0, uArch*4.0*(1.0 - 2.0*t), 0.0));
        vec3 side = normalize(cross(d, cameraPosition - p)); float w = uWide*(position.z > 0.5 ? 0.45 : 1.0)*(0.35 + 1.0*t)*(0.6 + 0.4*uJet);
        vQ = vec3(position.x, t*length(b - a), position.z); gl_Position = projectionMatrix*viewMatrix*vec4(p + side*position.x*w, 1.0);
      }`, /* glsl */ `
      varying vec3 vQ; uniform float uJet, uGlare; uniform vec3 uTint, uClear;
      void main(){
        float x = abs(vQ.x), n = texture2D(uNoise, vec2(vQ.x*0.22 + vQ.z*0.5, vQ.y*0.16 - uTime*2.6)).r, m = texture2D(uNoise, vec2(vQ.x*0.5, vQ.y*0.4 - uTime*4.0)).g;
        float body = smoothstep(1.0, 0.2, x)*(0.35 + 0.9*smoothstep(0.35, 0.75, n*0.6 + m*0.4));
        vec3 c = mix(uClear, mix(uClear, uTint, 0.55), uGlare);
        gl_FragColor = vec4((c*body*0.85 + vec3(0.8, 0.95, 1.0)*exp(-x*x*9.0)*0.35*vQ.z)*uJet*softDepth(0.08), 1.0);
      }`, { ...tints, uFrom: this.uFrom, uTo: this.uTo, uJet: this.uJet, uArch: this.uArch, uWide: this.uWide }));
    for (const [i, o] of [this.crowns, this.stream, this.drops].entries()) { o.frustumCulled = false; o.renderOrder = 2 + i; this.group.add(o); }
  }

  /** One drop. */
  drop(at: THREE.Vector3, v: THREE.Vector3, life: number, t: number) {
    const i = this.next = (this.next + 1) % DROPS;
    this.aFrom.setXYZW(i, at.x, at.y, at.z, t); this.aVel.setXYZW(i, v.x, v.y, v.z, life);
    this.until = Math.max(this.until, t + life);
    this.aFrom.needsUpdate = this.aVel.needsUpdate = true;
  }

  /** Something meets water at `at`: a crown of about `size` metres and a shower of drops. */
  splash(at: THREE.Vector3, size: number, t: number) {
    const i = this.nextCrown = (this.nextCrown + 1) % SHEETS, v = new THREE.Vector3(), p = new THREE.Vector3(), r = Math.random;
    this.aCrown.setXYZW(i, at.x, at.y, at.z, t); this.aSize.setX(i, size);
    this.aCrown.needsUpdate = this.aSize.needsUpdate = true;
    this.untilCrown = Math.max(this.untilCrown, t + 0.6 + size * 0.1);
    for (let n = Math.round(14 + size * 22); n > 0; n--) {
      const a = r() * 6.283, s = 0.5 + r() * 1.6 * Math.sqrt(size), up = (2 + r() * 3.6) * Math.sqrt(size);
      this.drop(p.set(at.x + Math.cos(a) * size * 0.5, at.y + 0.05, at.z + Math.sin(a) * size * 0.5), v.set(Math.cos(a) * s, up, Math.sin(a) * s), Math.min(1.4, up / 4.6), t);
    }
  }

  update(t: number) {
    this.uJet.value = this.jet; this.uArch.value = this.arch; this.uWide.value = this.wide;
    this.stream.visible = this.jet > 0.01;
    this.drops.visible = t < this.until; this.crowns.visible = t < this.untilCrown;
  }

  dispose() { this.group.removeFromParent(); for (const o of [this.drops, this.crowns, this.stream]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }
}
