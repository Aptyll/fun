import * as THREE from 'three';
import { settings } from '../game/settings';

const MAX = 64;
/** An arrow points at an enemy, two at a strong one. Diamonds count an item's rarity. */
const SHAPE = { arrow: 0, diamond: 1 } as const;

/**
 * Plain white shapes with a dark edge, for players who can't rely on colour. Shown only with the `marks` setting.
 * Each frame: `clear`, `add` for everything that needs one, then `show`.
 */
export class Marks {
  private geo = new THREE.InstancedBufferGeometry();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); // place, shape*10 + how many
  private mesh: THREE.Mesh;
  private n = 0;
  private size = { value: 1 };

  constructor(scene: THREE.Object3D) {
    const q = new THREE.PlaneGeometry(2, 2);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.geo.setAttribute('aAt', this.at);
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: { uSize: this.size },
      vertexShader: /* glsl */ `attribute vec4 aAt; uniform float uSize; varying vec2 vQ; flat varying float vShape, vN; void main(){
        vShape = floor(aAt.w/10.0); vN = aAt.w - vShape*10.0; vec2 cells = vShape < 0.5 ? vec2(1.0, vN) : vec2(vN, 1.0);
        vQ = position.xy*cells; vec4 v = viewMatrix*vec4(aAt.xyz,1.0); v.xy += (vQ + vec2(0.0, vShape < 0.5 ? cells.y : 0.0))*(vShape < 0.5 ? 0.20 : 0.15)*uSize; gl_Position = projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `varying vec2 vQ; flat varying float vShape, vN; void main(){
        float along = vShape < 0.5 ? vQ.y : vQ.x, c = fract((along + vN)*0.5)*2.0 - 1.0; vec2 q = vShape < 0.5 ? vec2(vQ.x, c) : vec2(c, vQ.y);
        float d = vShape < 0.5 ? max(q.y - 0.62, abs(q.x)*0.86 - (q.y + 0.94)*0.51) : (abs(q.x) + abs(q.y) - 0.94)*0.71; // outside is positive
        float px = max(fwidth(vQ.x), fwidth(vQ.y)), body = smoothstep(px, -px, d), in_ = smoothstep(px, -px, d + 0.20);
        gl_FragColor = vec4(mix(vec3(0.012,0.008,0.016), vec3(1.0,0.98,0.94), in_), body); }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  clear() { this.n = 0; }

  add(shape: keyof typeof SHAPE, x: number, y: number, z: number, count = 1) {
    if (settings.marks && this.n < MAX && count > 0) this.at.setXYZW(this.n++, x, y, z, SHAPE[shape] * 10 + count);
  }

  show() {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.geo.instanceCount = this.n;
    this.at.needsUpdate = true;
    this.size.value = settings.textSize;
  }
}
