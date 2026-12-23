import * as THREE from 'three';
import { iconUrl, loadBlades, loadBows, loadWear, lying } from '../items/art';
import type { Worn } from '../hero/worn';
import type { Assets } from '../world/assets';
import { slotOf, type Item, type Slot } from './items';

// How gear looks: on the ground, on the hero and as a picture. Everything that turns an item into something visible is here.

/** What the hero needs to change clothes. */
export interface Outfit { blade(geo: THREE.BufferGeometry, mat: THREE.Material): void; worn: Pick<Worn, 'wear'> }

const id = (i: Item) => `${i.kind}-${i.rarity}`;
const isBlade = (i: Item) => slotOf(i) === 'blade';
/** The models are large, so each file is only downloaded once something in it turns up. */
const held = (i: Item) => (i.kind.endsWith('bow') ? loadBows() : loadBlades());
const models = (i: Item) => (isBlade(i) ? held(i) : loadWear());

export class Look {
  private wanted = ''; // the blade that should be in the hand once its model is here

  constructor(private A: Assets, private outfit: Outfit) {}

  /** Shows what the hero wears. Without a blade of their own they hold the ember sword. */
  wear(worn: Partial<Record<Slot, Item>>) {
    const { A, outfit } = this, { blade } = worn;
    for (const [place, item] of [['cloak', worn.cloak], ['mail', worn.mail], ['charm', worn.keepsake]] as const) void outfit.worn.wear(place, item && id(item));
    if (this.wanted === (this.wanted = blade ? id(blade) : 'none')) return;
    if (!blade) { outfit.blade(A.hero.geo.sword, A.hero.mat); return; }
    const want = this.wanted;
    held(blade).then((k) => { if (this.wanted === want) outfit.blade(k.geo[want], k.mat); }, (e) => { this.wanted = ''; console.warn('Blade could not load', e); });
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
