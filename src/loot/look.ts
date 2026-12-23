import * as THREE from 'three';
import { iconUrl, loadLook, loadWear, lying } from '../items/art';
import type { Worn } from '../hero/worn';
import { prepare } from '../render/usher';
import type { Assets } from '../world/assets';
import { lookOf as id, type Item, type Slot } from './items';

// How gear looks: on the ground, on the hero and as a picture. Everything that turns an item into something visible is here.

const SIDES = 6;
const STILL = new THREE.InstancedBufferAttribute(new Float32Array(16 * SIDES).map((_, i) => (i % 16 % 5 ? 0 : 1)), 16); // the same for every find, so nothing is left behind when one is picked up
let blue: THREE.Material | undefined;
/**
 * Draws a thin line of steady blue around a magic find, which has no column of light to be spotted by: flat copies just behind it, each moved a little to
 * another side. Unlike a copy grown along its normals, this also surrounds thin sheets such as leaves and cloaks.
 */
function edged(o: THREE.Object3D) {
  if (!blue) {
    blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.42, 1.35), side: THREE.DoubleSide });
    blue.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      float way = float(gl_InstanceID)*${(6.2832 / SIDES).toFixed(4)}; mvPosition.xy += vec2(cos(way), sin(way))*0.032; gl_Position = projectionMatrix*mvPosition;
      vec4 back = projectionMatrix*vec4(mvPosition.xyz + normalize(mvPosition.xyz)*0.06, 1.0); gl_Position.z = back.z/back.w*gl_Position.w;`); };
    blue.customProgramCacheKey = () => 'magic find';
  }
  const solid: THREE.Mesh[] = [];
  o.traverse((m) => { if (m instanceof THREE.Mesh) solid.push(m); });
  for (const m of solid) { const line = new THREE.InstancedMesh(m.geometry, blue, SIDES); line.instanceMatrix = STILL; m.add(line); }
}

/** What the hero needs to change clothes. */
export interface Outfit { blade(geo: THREE.BufferGeometry, mat: THREE.Material): void; worn: Pick<Worn, 'wear'> }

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
    loadLook(want).then((k) => { if (this.wanted === want) outfit.blade(k.geo[want], k.mat); }, (e) => { this.wanted = ''; console.warn('Blade could not load', e); });
  }

  /** A model to lie on the ground. It appears once its file is here; until then the light marks the spot. */
  lying(item: Item): THREE.Object3D {
    const g = new THREE.Group();
    loadLook(id(item)).then(async () => { const o = lying(id(item), item.rarity === 'rare' || item.rarity === 'legendary'); if (!o) return; if (item.rarity === 'magic') edged(o); await prepare([o]); g.add(o); }).catch(() => {});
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
