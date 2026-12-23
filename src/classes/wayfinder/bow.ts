import * as THREE from 'three';
import type { Hero } from '../../hero/hero';
import { AT } from '../../hero/pose';
import { patch } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

// What moves about a bow: its string of light, limbs that bend, and every arrow there is, on the string, in the air or stuck in the ground.

const GOLD = new THREE.Color(1.0, 0.5, 0.13), MOST = 160;
/** Metres from the nock to the point. */
export const SHAFT = 0.84;

/** One arrow pointing along +z, its nock at the middle of the world. A little thicker than life, so it reads from the camera. */
function arrow() {
  const at: number[] = [], normal: number[] = [], color: number[] = [], idx: number[] = [], c = new THREE.Color();
  const add = (g: THREE.BufferGeometry, hex: string) => {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), from = at.length / 3;
    c.set(hex);
    for (let i = 0; i < P.count; i++) { at.push(P.getX(i), P.getY(i), P.getZ(i)); normal.push(N.getX(i), N.getY(i), N.getZ(i)); color.push(c.r, c.g, c.b); }
    for (const i of g.index!.array) idx.push(i + from);
  };
  const along = (g: THREE.BufferGeometry, z: number) => g.rotateX(Math.PI / 2).translate(0, 0, z);
  add(along(new THREE.CylinderGeometry(0.013, 0.013, SHAFT - 0.08, 6), SHAFT / 2 - 0.03), '#a8784a');
  add(along(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6), SHAFT - 0.12), '#e8b04a');
  add(along(new THREE.CylinderGeometry(0, 0.04, 0.14, 4), SHAFT - 0.06), '#ffcf70');
  for (let i = 0; i < 3; i++) { // three leaves for feathers
    const g = new THREE.PlaneGeometry(0.075, 0.2, 1, 2), p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) p.setX(k, p.getY(k) > 0.09 ? 0 : p.getX(k) > 0 ? (p.getY(k) < -0.09 ? 0.06 : 0.07) : 0);
    add(g.rotateX(Math.PI / 2).translate(0.008, 0, 0.12).rotateZ((i * Math.PI * 2) / 3 + 0.5), i ? '#7f9a45' : '#d98a3f');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g.setIndex(idx);
}

/** All arrows in one draw call, and the glow at their points in another. Told anew every frame. */
export class Arrows {
  readonly mesh: THREE.InstancedMesh; readonly glow: THREE.Mesh;
  private tips = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private n = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  private static ahead = new THREE.Vector3(0, 0, 1);

  constructor(pipe: Pipeline) {
    this.mesh = new THREE.InstancedMesh(arrow(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), { lit: 0.6, hero: true }), MOST);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aTip', this.tips);
    this.glow = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aTip; varying vec2 vQ; void main(){ vQ=position.xy*2.0; vec4 v=viewMatrix*vec4(aTip.xyz,1.); v.xyz-=normalize(v.xyz)*0.12; v.xy+=position.xy*aTip.w; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; void main(){ float r=length(vQ); gl_FragColor=vec4((vec3(1.0,0.42,0.09)*pow(max(0.,1.-r),2.4)*0.7+vec3(1.0,0.82,0.5)*exp(-r*r*46.0)*1.6)*softDepth(0.1),1.0); }`));
    this.glow.frustumCulled = false; this.glow.renderOrder = 3;
    this.start(); this.done();
  }

  start() { this.n = 0; }
  /** `nock` is its tail end. `glow` is how many metres its point shines, `size` less than 1 while it goes. */
  put(nock: THREE.Vector3, dir: THREE.Vector3, glow = 0.3, size = 1) {
    if (this.n >= MOST || size <= 0) return;
    const i = this.n++;
    this.q.setFromUnitVectors(Arrows.ahead, this.v.copy(dir).normalize());
    this.mesh.setMatrixAt(i, this.m.compose(nock, this.q, this.s.setScalar(size)));
    this.v.multiplyScalar((SHAFT - 0.03) * size).add(nock);
    if (dir.y < -0.8 && glow < 0.3) this.v.copy(nock); // planted in the ground, it shines at the end that is seen
    this.tips.setXYZW(i, this.v.x, this.v.y, this.v.z, glow);
  }
  done() {
    this.mesh.count = (this.glow.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
    this.mesh.visible = this.glow.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.tips.needsUpdate = true;
  }
}

/** The string, drawn as light from tip to tip, and the bending of the bow it pulls on. */
export class Bowstring {
  readonly mesh: THREE.Mesh;
  /** Where the bow is held, where it shoots, and where the string is pulled to, in the world. */
  readonly grip = new THREE.Vector3(); readonly way = new THREE.Vector3(0, 0, 1); readonly nock = new THREE.Vector3();
  /** 0 to 1: how far it is drawn, and how much the hand has hold of it. */
  drawn = 0; held = 0;
  /** Tips of the bow from the grip: up along the limbs, and back. */
  tip = { up: 0.985, back: 0.236 };
  private hum = 0; private hummed = 0; private was = 0;
  private pos: THREE.BufferAttribute; private dirs: THREE.BufferAttribute;
  private hand: THREE.Vector3; private v = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private rest = new THREE.Vector3();
  private heat: { value: number } = { value: 1 };

  constructor(pipe: Pipeline, private hero: Hero) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(24), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute('aDir', (this.dirs = new THREE.BufferAttribute(new Float32Array(32), 4).setUsage(THREE.DynamicDrawUsage)));
    g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
    this.mesh = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute vec4 aDir; varying float vS; void main(){ vS=sign(aDir.w); vec4 v=viewMatrix*vec4(position,1.); vec2 d=(viewMatrix*vec4(aDir.xyz,0.)).xy; d=length(d)>1e-4?normalize(d):vec2(1.,0.);
        v.xyz-=normalize(v.xyz)*0.03; v.xy+=vec2(-d.y,d.x)*aDir.w; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying float vS; uniform float uHeat; void main(){ float x=abs(vS); gl_FragColor=vec4((vec3(1.0,0.40,0.08)*pow(1.0-x,2.0)*0.55*uHeat+vec3(1.0,0.78,0.42)*exp(-x*x*30.0)*(0.12+0.72*uHeat))*softDepth(0.03),1.0); }`, { uHeat: this.heat }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    const { at } = hero.rig.joints.handR; // the middle of the fist lies past the wrist
    this.hand = at.clone().normalize().multiplyScalar(0.107);
  }

  /** The string has just been let go. */
  twang() { this.hum = Math.max(0.05, this.drawn * 0.11); this.hummed = 0; this.was = 0; }

  update(dt: number) {
    const { hero, grip, way, nock, v, a, b, rest, tip } = this, m = hero.weapon.matrix, s = hero.rig.scale, two = hero.stance[AT.two];
    grip.setFromMatrixPosition(m);
    way.setFromMatrixColumn(m, 2).normalize();
    const fist = hero.rig.point('handR', v, this.hand.x, this.hand.y, this.hand.z);
    this.held = THREE.MathUtils.smoothstep(two, 0.55, 0.9);
    if (this.held === 0 && this.was > 0 && !this.hum) this.twang();
    this.was = this.held;
    this.hummed += dt;
    const shake = this.hum * Math.cos(this.hummed * 95) * Math.exp(-this.hummed * 13);
    if (this.hummed > 0.4) this.hum = 0;
    rest.copy(grip).addScaledVector(way, -(tip.back * s) + shake);
    const pull = Math.max(0, rest.distanceTo(fist)) * this.held;
    this.drawn = Math.min(1, pull / 0.5);
    // the limbs give: drawn out in depth and shorter from tip to tip, which is what bending looks like
    const deep = 1 + 0.75 * this.drawn - shake * 1.5, tall = 1 - 0.085 * this.drawn;
    m.scale(b.set(1, tall, deep));
    hero.weapon.matrixWorldNeedsUpdate = true;
    rest.copy(grip).addScaledVector(way, -(tip.back * s * deep) + shake);
    nock.lerpVectors(rest, fist, this.held);
    for (const [i, up] of [[0, 1], [4, -1]] as const) {
      a.set(0, tip.up * up, -tip.back).applyMatrix4(m);
      b.subVectors(nock, a);
      for (const [k, p] of [[0, a], [2, nock]] as const) for (const side of [0, 1]) {
        this.pos.setXYZ(i + k + side, p.x, p.y, p.z);
        this.dirs.setXYZW(i + k + side, b.x, b.y, b.z, (side ? 1 : -1) * 0.034);
      }
    }
    this.pos.needsUpdate = this.dirs.needsUpdate = true;
    this.heat.value = (0.16 + 1.3 * this.drawn + (this.hum ? Math.exp(-this.hummed * 9) : 0)) * hero.life;
  }
}

export const EMBER = GOLD;
