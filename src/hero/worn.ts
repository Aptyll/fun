import * as THREE from 'three';
import { forget, kit, type Kit } from '../world/assets';
import { additive } from '../world/fx';
import { url } from '../world/files';
import type { Pipeline } from '../render/pipeline';
import { U } from '../render/material';
import type { Cloth } from './cloth';
import type { Rig, RigData } from './rig';

// Gear on the hero's body. Models come from tools/blender/worn.py, one small file for each look, downloaded when it is first worn.

/** A cloak hangs in place of the cape, mail replaces plates, coat tails and tabard, and a charm swings from the belt. */
export type WornSlot = 'cloak' | 'mail' | 'charm';
export interface Sheet { cloth: Cloth; bone: string }
type Rest = RigData['cloth'][string];
interface Piece { id: string; hides: string[]; body?: THREE.SkinnedMesh; sheets: Record<string, Sheet>; charm?: THREE.Mesh }
/** What the hero looks like with nothing on: the parts gear can take the place of. */
export interface Bare { plates: THREE.Mesh; sheets: Record<string, Sheet> }
export interface Tailor {
  body(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.SkinnedMesh;
  /** Makes a new material behave like the hero's own, down to the same shader, so putting gear on never stalls the game. */
  treat(mat: THREE.Material): void;
  sheet(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, rest: Rest): Sheet;
}

const HIDES: Record<WornSlot, string[]> = { cloak: ['cape'], mail: ['plates', 'tailL', 'tailR', 'tabard'], charm: [] };
/** How brightly a lantern of each rarity burns. */
const FLAME: Record<string, number> = { common: 0.55, magic: 0.8, rare: 1.05, legendary: 1.5 };
/** Blue and violet cloth is dyed wool, not plastic: a third of the strength goes, and it deepens toward the hem. Steel, gold and red keep their paint. */
const DYED = /* glsl */ `{
  vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), cold = smoothstep(0.35, 0.65, (c.b - min(c.r, c.g))/max(top, 0.001))*step(c.r, c.b)*step(c.g, c.b);
  float low = 1.0 - smoothstep(0.35, 1.25, vWPos.y - uHero.y);
  diffuseColor.rgb = mix(c, mix(c, vec3(dot(c, vec3(0.30, 0.55, 0.15))), 0.34)*mix(vec3(1.0), vec3(0.56, 0.52, 0.66), low), cold);
}`;
const KEEP = 6; // looks kept in memory after they come off
const SWAY = 0.75; // tangent of the widest swing
const HOOK: [number, number, number] = [0.275, 0.0, 0.015], DROP = 0.2, WICK = 0.21; // where a charm hangs from the hips, its swing length, and its flame below the hook

let rests: Promise<Record<string, Rest>> | undefined;
const restShapes = () => {
  rests ??= fetch(url('models/worn/cloth.json')).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
  rests.catch(() => { rests = undefined; });
  return rests;
};
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), one = new THREE.Vector3();

export class Worn {
  /** Halo of a lantern's flame. Belongs with the see-through effects. */
  readonly halo: THREE.Mesh;
  private on: Partial<Record<WornSlot, Piece>> = {};
  private asked: Partial<Record<WornSlot, string>> = {};
  private turns: Partial<Record<WornSlot, number>> = {};
  private kept: string[] = [];
  private flame = { value: 0 };
  private bob = new THREE.Vector3(); private was = new THREE.Vector3(); private hung = false;
  private pools: boolean | null = null;

  constructor(pipe: Pipeline, private root: THREE.Object3D, private rig: Rig, private bare: Bare, private tailor: Tailor) {
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(pipe,
      /* glsl */ `varying vec2 vQ; uniform float uFlame; void main(){ vQ=position.xy*2.0; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xyz-=normalize(v.xyz)*0.12;
        v.xy+=position.xy*(0.75+0.75*uFlame); gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; uniform float uFlame; void main(){ float r=length(vQ), f=0.92+0.08*sin(uTime*9.0+sin(uTime*5.3)*2.0);
        gl_FragColor=vec4(vec3(1.0,0.58,0.20)*(exp(-r*r*30.0)*0.55+pow(max(0.,1.-r),2.6)*0.22)*uFlame*f*softDepth(0.10),1.0); }`, { uFlame: this.flame }));
    this.halo.frustumCulled = false;
    this.halo.visible = false;
  }

  /** Every sheet that hangs on the hero now. */
  get sheets(): Sheet[] {
    const hidden = this.hidden();
    return [...Object.entries(this.bare.sheets).filter(([k]) => !hidden.has(k)).map(([, s]) => s), ...Object.values(this.on).flatMap((p) => Object.values(p.sheets))];
  }
  /** How much stronger the hero's own light is after dark, thanks to a lantern. */
  get light() { return 1 + this.flame.value * 0.75; }
  /** Look on each place right now, for tests. */
  get looks() { return Object.fromEntries(Object.entries(this.on).map(([k, p]) => [k, p.id])); }

  private hidden() { return new Set(Object.values(this.on).flatMap((p) => p.hides)); }

  /**
   * Puts a look on, such as 'mail-magic', or takes it off with undefined. What was there stays until the new one has arrived.
   * Resolves to true once the hero wears it, and to false if a later call overtook this one or the file could not be fetched.
   */
  async wear(slot: WornSlot, look?: string): Promise<boolean> {
    if (this.asked[slot] === look) return this.on[slot]?.id === look;
    this.asked[slot] = look;
    const turn = (this.turns[slot] = (this.turns[slot] ?? 0) + 1);
    if (!look) { this.swap(slot); return true; }
    try {
      const [k, rest] = await Promise.all([kit(`worn/${look}`, { abyss: true, hero: true, color: DYED }, 4, true), restShapes()]);
      if (this.turns[slot] !== turn) { k.mat.dispose(); this.keep(look); return false; }
      this.tailor.treat(k.mat);
      this.swap(slot, this.cut(slot, look, k, rest));
      return true;
    } catch (e) {
      console.warn('Could not fetch', look, e); // he keeps what he had on, and the next change of gear tries again
      if (this.turns[slot] === turn) this.asked[slot] = this.on[slot]?.id;
      return false;
    }
  }

  private cut(slot: WornSlot, id: string, k: Kit, rest: Record<string, Rest>): Piece {
    const p: Piece = { id, hides: HIDES[slot], sheets: {} };
    for (const [name, geo] of Object.entries(k.geo)) {
      if (name === 'shell') p.body = this.tailor.body(geo, k.mat);
      else if (name === 'charm') {
        p.charm = new THREE.Mesh(geo, k.mat);
        p.charm.castShadow = p.charm.receiveShadow = true;
        p.charm.frustumCulled = p.charm.matrixAutoUpdate = false;
      } else p.sheets[name] = this.tailor.sheet(name, geo, k.mat, rest[`${id}/${name}`]);
    }
    return p;
  }

  /** Files of looks tried on lately stay in memory, so comparing gear is instant. The oldest make room. */
  private keep(look: string) {
    this.kept = [...this.kept.filter((l) => l !== look), look];
    const used = new Set([...Object.values(this.on).map((p) => p.id), ...Object.values(this.asked)]);
    for (const l of this.kept.slice(0, -KEEP)) if (!used.has(l)) forget(`worn/${l}`);
    this.kept = this.kept.filter((l, i, all) => i >= all.length - KEEP || used.has(l));
  }

  private parts(p: Piece) { return [p.body, p.charm, ...Object.values(p.sheets).map((s) => s.cloth.mesh)].filter((m) => m !== undefined); }

  private swap(slot: WornSlot, piece?: Piece) {
    const old = this.on[slot];
    if (old) {
      const parts = this.parts(old);
      this.root.remove(...parts);
      for (const m of parts) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      this.keep(old.id);
    }
    if (piece) { this.on[slot] = piece; this.root.add(...this.parts(piece)); } else delete this.on[slot];
    const hidden = this.hidden();
    this.bare.plates.visible = !hidden.has('plates');
    for (const [k, s] of Object.entries(this.bare.sheets)) {
      const show = !hidden.has(k);
      if (show && !s.cloth.mesh.visible) s.cloth.reset(); // it has not followed him while hidden
      s.cloth.mesh.visible = show;
    }
    if (slot === 'charm') {
      const [kind, rarity] = (piece?.id ?? '').split('-');
      this.flame.value = kind === 'lantern' ? FLAME[rarity] : 0;
      this.halo.visible = this.flame.value > 0;
      this.hung = false;
    }
  }

  /** After the skeleton is posed: lets the charm swing. */
  update(dt: number, reset: boolean, floor: number) {
    const pools = U.uGlowMap.value !== null;
    if (this.pools !== pools) { this.pools = pools; for (const m of this.root.children) if (m instanceof THREE.Mesh) m.material.needsUpdate = true; } // a map with light pools needs the other shader
    const charm = this.on.charm?.charm;
    if (!charm) return;
    const { rig, bob, was } = this, s = rig.scale, hips = rig.joints.hips.bone.matrixWorld, hook = rig.point('hips', a, ...HOOK), len = DROP * s;
    if (reset || !this.hung) { bob.copy(hook).setY(hook.y - len); was.copy(bob); this.hung = true; }
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), go = b.copy(bob).sub(was).multiplyScalar(Math.exp(-4 * h)).clampLength(0, 0.06);
      was.copy(bob);
      bob.add(go);
      bob.y -= 9.8 * h * h;
      // it rests against the hip and thigh instead of passing through them
      const out = c.setFromMatrixColumn(hips, 0).normalize(), deep = b.copy(bob).sub(hook).dot(out);
      if (deep < -0.01) bob.addScaledVector(out, -0.01 - deep);
      bob.y = Math.max(bob.y, floor + 0.1);
      // a short strap: it never swings further than SWAY from the way the hips hang
      bob.sub(hook);
      const down = one.setFromMatrixColumn(hips, 1).normalize().negate(), along = bob.dot(down), wide = bob.addScaledVector(down, -along).length(), most = Math.max(0.05, along) * SWAY;
      if (wide > most) bob.multiplyScalar(most / wide);
      bob.addScaledVector(down, Math.max(0.05, along)).setLength(len).add(hook);
    }
    const up = b.copy(hook).sub(bob).normalize(), face = c.setFromMatrixColumn(hips, 0).normalize(), side = one.crossVectors(up, face).normalize();
    face.crossVectors(side, up);
    charm.matrix.makeBasis(side.multiplyScalar(s), up.clone().multiplyScalar(s), face.multiplyScalar(s)).setPosition(hook);
    charm.matrixWorldNeedsUpdate = true;
    this.halo.position.copy(hook).addScaledVector(up, -WICK * s);
  }
}
