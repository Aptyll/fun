import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

const BEAMS = 6, MOTES = 56, LENGTH = 12;

/** Light the lamp throws: beams through its open shutters, and the sparks it gathers. One draw call each, only while in use. */
export class LampLight {
  readonly group = new THREE.Group();
  /** Where sparks are drawn to, and how strongly, 0 to 1. */
  readonly mouth = new THREE.Vector3(); pull = 0;
  /** Sparks circling the flame, 0 to 1. */
  hoard = 1;
  readonly heart = new THREE.Vector3();
  private beams: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private motes: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private shots: { at: THREE.Vector3; heading: number; start: number }[] = [];
  private aBeam = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS * 6 * 4), 4); private aStart = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS * 6), 1);

  constructor(pipe: Pipeline, tint: THREE.Color) {
    const quad = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), build = () => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); return g; };
    const b = build();
    b.setAttribute('aBeam', this.aBeam.setUsage(THREE.DynamicDrawUsage)); b.setAttribute('aStart', this.aStart.setUsage(THREE.DynamicDrawUsage));
    // two sheets for each beam: one on the floor, one from the lamp down to the floor's far end, turned to the camera
    this.beams = new THREE.Mesh(b, additive(pipe, /* glsl */ `
      attribute vec4 aBeam; attribute float aStart; varying vec2 vUv; varying float vAge, vAir; uniform float uTime;
      void main(){
        float up = step(0.0, aStart), s = sin(aBeam.w), c = cos(aBeam.w); vAge = uTime - abs(aStart); vAir = up;
        vec3 way = vec3(s, 0.0, c), a = aBeam.xyz, w; vUv = vec2(position.x, position.y*2.0);
        if (up > 0.5) {
          vec3 p = a + vec3(0.0, 3.3, 0.0), q = a + way*${(LENGTH * 0.62).toFixed(1)} + vec3(0.0, 0.2, 0.0), d = normalize(q - p), side = normalize(cross(d, cameraPosition - mix(p, q, 0.5)));
          w = mix(p, q, position.x) + side*position.y*mix(0.7, 2.2, position.x);
        } else w = a + way*position.x*${LENGTH.toFixed(1)} + vec3(c, 0.0, -s)*position.y*2.1 + vec3(0.0, 0.22, 0.0);
        gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.0);
      }`, /* glsl */ `
      varying vec2 vUv; varying float vAge, vAir; uniform vec3 uTint;
      void main(){
        float on = smoothstep(0.0, 0.04, vAge)*pow(max(0.0, 1.0 - vAge/0.55), 1.5), y = abs(vUv.y);
        float n = texture2D(uNoise, vec2(vUv.x*0.9 - uTime*1.6, vUv.y*0.35)).r, wide = 1.0 - vAge*0.8;
        float body = smoothstep(wide, wide*0.35, y), core = exp(-y*y*26.0/(wide*wide));
        float v = (body*(0.35 + 0.8*n) + core*1.1)*smoothstep(1.0, 0.7, vUv.x)*mix(1.0, 0.5, vAir);
        gl_FragColor = vec4((uTint*v*2.2 + vec3(1.0, 0.8, 0.85)*core*0.9)*on*softDepth(0.12), 1.0);
      }`, { uTint: { value: tint } }));
    const m = build(), seed = new THREE.InstancedBufferAttribute(new Float32Array(MOTES * 4).map(() => Math.random()), 4);
    m.setAttribute('aSeed', seed); m.instanceCount = MOTES;
    this.motes = new THREE.Mesh(m, additive(pipe, /* glsl */ `
      attribute vec4 aSeed; varying vec2 vUv; varying float vK; uniform vec3 uHeart, uMouth; uniform float uPull, uHoard, uTime;
      void main(){
        vUv = vec2(position.x*2.0 - 1.0, position.y*2.0);
        // half of them circle the flame, the rest stream in from all over the cave while the horn draws
        float a = aSeed.x*6.2832, size; vec3 p;
        if (aSeed.w < 0.4) {
          a += uTime*(0.8 + aSeed.y); float r = 0.32 + 0.38*aSeed.z;
          p = uHeart + vec3(cos(a)*r, (aSeed.y - 0.5)*1.1 + sin(uTime*1.7 + a)*0.1, sin(a)*r); vK = uHoard*(0.6 + 0.4*sin(uTime*5.0 + aSeed.x*40.0)); size = 0.055;
        } else {
          float k = fract(uTime*(0.45 + 0.3*aSeed.y) + aSeed.z), far = (3.0 + 7.0*aSeed.y)*(1.0 - k*k); a += k*k*2.4;
          vec3 from = uMouth + vec3(cos(a)*far, (0.3 + 2.4*aSeed.x)*(1.0 - k) - 1.2*(1.0-k), sin(a)*far); p = from; vK = uPull*smoothstep(0.0, 0.15, k)*smoothstep(1.0, 0.9, k)*1.4; size = 0.10*(1.0 - 0.5*k);
        }
        vec4 v = viewMatrix*vec4(p, 1.0); v.xy += vUv*size*step(0.01, vK); gl_Position = projectionMatrix*v;
      }`, /* glsl */ `
      varying vec2 vUv; varying float vK; uniform vec3 uTint;
      void main(){ float r = length(vUv), v = pow(max(0.0, 1.0-r), 2.0) + exp(-r*r*22.0)*1.6; gl_FragColor = vec4(mix(uTint, vec3(1.0, 0.86, 0.6), exp(-r*r*14.0)*0.8)*v*vK*1.6*softDepth(0.05), 1.0); }`,
      { uTint: { value: tint }, uHeart: { value: this.heart }, uMouth: { value: this.mouth }, uPull: { value: 0 }, uHoard: { value: 1 } }));
    for (const o of [this.beams, this.motes]) { o.frustumCulled = false; o.renderOrder = 2; this.group.add(o); }
    b.instanceCount = 0;
  }

  /** One beam from the lamp standing at `at`, straight along `heading`. */
  shoot(at: THREE.Vector3, heading: number, t: number) { this.shots.push({ at: at.clone(), heading, start: t }); }

  update(t: number) {
    this.shots = this.shots.filter((s) => t - s.start < 0.55).slice(-BEAMS * 3);
    this.shots.forEach((s, i) => { for (const air of [0, 1]) { const n = i * 2 + air; this.aBeam.setXYZW(n, s.at.x, s.at.y, s.at.z, s.heading); this.aStart.setX(n, air ? s.start : -s.start); } });
    this.beams.geometry.instanceCount = this.shots.length * 2;
    this.beams.visible = this.shots.length > 0;
    if (this.shots.length) this.aBeam.needsUpdate = this.aStart.needsUpdate = true;
    const u = this.motes.material.uniforms;
    u.uPull.value = this.pull; u.uHoard.value = this.hoard;
    this.motes.visible = this.pull > 0.01 || this.hoard > 0.01;
  }

  dispose() { this.group.removeFromParent(); for (const o of [this.beams, this.motes]) { o.geometry.dispose(); o.material.dispose(); } }
}
