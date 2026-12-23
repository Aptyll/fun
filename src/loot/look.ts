import * as THREE from 'three';
import { iconUrl, loadBlades, loadWear, lying } from '../items/art';
import { patch } from '../render/material';
import type { Assets } from '../world/assets';
import type { Rarity } from '../world/combatfx';
import { slotOf, type Item, type Slot } from './items';

// How gear looks: on the ground, on the hero and as a picture. Everything that turns an item into something visible is here.

type Tint = [number, number, number];
const hex = (h: string): Tint => new THREE.Color(h).toArray() as Tint;
/** Cloth colours by rarity, as in the pictures of the cloaks. The hood is never dyed: deep crimson is who the hero is. */
const DYE: Record<Rarity, Tint> = { common: hex('#7d6450'), magic: hex('#2f5fae'), rare: hex('#7040b0'), legendary: hex('#e0342c') };
/** Multiplies the pale plates: dull iron, blue steel, bright silver, gold. */
const PLATE: Record<Rarity, Tint> = { common: [0.50, 0.50, 0.53], magic: [0.62, 0.72, 0.95], rare: [0.95, 0.98, 1.12], legendary: [1.25, 0.90, 0.42] };

const DYE_GLSL = /* glsl */ `{ vec3 d = diffuseColor.rgb; float hi = max(d.r, max(d.g, d.b)), k = smoothstep(0.55, 0.78, (d.r-max(d.g,d.b))/max(hi, 1e-3));
  diffuseColor.rgb = mix(d, uDye.rgb*(d.r*1.9+0.04), k*uDye.a); }`;
const PLATE_GLSL = /* glsl */ `{ vec3 d = diffuseColor.rgb; float hi = max(d.r, max(d.g, d.b)), lo = min(d.r, min(d.g, d.b)), k = (1.0-smoothstep(0.50, 0.66, (hi-lo)/max(hi, 1e-3)))*smoothstep(0.07, 0.20, hi);
  diffuseColor.rgb = mix(d, d*uPlate.rgb, k*uPlate.a); }`;

interface Paint { uDye: { value: THREE.Vector4 }; uPlate: { value: THREE.Vector4 } }
const paint = (): Paint => ({ uDye: { value: new THREE.Vector4(1, 1, 1, 0) }, uPlate: { value: new THREE.Vector4(1, 1, 1, 0) } });
function set(p: Paint, slot: Slot, rarity?: Rarity) {
  if (slot === 'cloak') p.uDye.value.set(...(rarity ? DYE[rarity] : [0, 0, 0] as Tint), rarity ? 1 : 0);
  if (slot === 'mail') p.uPlate.value.set(...(rarity ? PLATE[rarity] : [1, 1, 1] as Tint), rarity ? 1 : 0);
}

/** A copy of a material that can be dyed on its own. `opts` are the options the original was patched with. */
function dyeable(mat: THREE.MeshStandardMaterial, p: Paint, what: 'dye' | 'plate', opts: object) {
  const m = mat.clone();
  patch(m, { ...opts, fragHead: 'uniform vec4 uDye, uPlate;', color: what === 'dye' ? DYE_GLSL : PLATE_GLSL });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { base.call(m, sh, r); Object.assign(sh.uniforms, p); };
  return m;
}

/** What the hero needs to change clothes. */
export interface Outfit { blade(geo: THREE.BufferGeometry, mat: THREE.Material): void; cloth: THREE.Mesh[]; plates: THREE.Mesh[] }

const id = (i: Item) => `${i.kind}-${i.rarity}`;
const isBlade = (i: Item) => slotOf(i) === 'blade';
/** The models are large, so each file is only downloaded once something in it turns up. */
const models = (i: Item) => (isBlade(i) ? loadBlades() : loadWear());

export class Look {
  private paint = paint();
  private wanted = ''; // the blade that should be in the hand once its model is here

  constructor(private A: Assets, private outfit: Outfit) {
    const opts = { abyss: true, hero: true }, cloth = dyeable(A.hero.mat, this.paint, 'dye', opts), plate = dyeable(A.hero.mat, this.paint, 'plate', opts);
    outfit.cloth.forEach((m) => { m.material = cloth; });
    outfit.plates.forEach((m) => { m.material = plate; });
  }

  /** Shows what the hero wears. Without a blade of their own they hold the ember sword. */
  wear(worn: Partial<Record<Slot, Item>>) {
    const { A, outfit } = this, { blade } = worn;
    set(this.paint, 'cloak', worn.cloak?.rarity);
    set(this.paint, 'mail', worn.mail?.rarity);
    if (this.wanted === (this.wanted = blade ? id(blade) : 'none')) return;
    if (!blade) { outfit.blade(A.hero.geo.sword, A.hero.mat); return; }
    const want = this.wanted;
    loadBlades().then((k) => { if (this.wanted === want) outfit.blade(k.geo[want], k.mat); }, (e) => { this.wanted = ''; console.warn('Blade could not load', e); });
  }

  /** A model to lie on the ground. It appears once its file is here; until then the light marks the spot. */
  lying(item: Item): THREE.Object3D {
    const g = new THREE.Group();
    models(item).then(() => { const o = lying(id(item)); if (o) g.add(o); }, () => {});
    return g;
  }

  /** The small lamp that keeps the hero company. Its model arrives the first time it is shown. */
  companion() {
    const o = new THREE.Group();
    o.scale.setScalar(0.62);
    return Object.assign(o, { light: () => {
      if (!o.children.length) loadWear().then((k) => { if (o.children.length) return; const m = new THREE.Mesh(k.geo['lantern-rare'], k.mat); m.castShadow = true; o.add(m); }, () => {});
    } });
  }

  /** Address of a square picture of the item. */
  picture(item: Item) { return iconUrl(id(item)) ?? ''; }
}
