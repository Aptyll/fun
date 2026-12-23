import * as THREE from 'three';
import { kit, type Kit } from '../world/assets';

// Item art by look id, which is kind and rarity: 'greatsword-rare'.
// Blades are made by tools/blender/weapons.py, bows by bows.py, everything else by tools/blender/wear.py.

/** How each kind comes to rest on the ground: how far it leans back to face the high camera, and how much larger than life it is, to be found in the light of a beam. */
const REST: Record<string, { lean: number; size: number }> = {
  greatsword: { lean: 1.27, size: 1.25 }, cleaver: { lean: 1.27, size: 1.25 }, longblade: { lean: 1.27, size: 1.25 },
  longbow: { lean: 1.2, size: 1.2 }, shortbow: { lean: 1.2, size: 1.45 }, greatbow: { lean: 1.2, size: 1.15 },
  cloak: { lean: 0.95, size: 1.3 }, mail: { lean: 0.6, size: 1.55 }, lantern: { lean: 0.3, size: 1.75 }, acorn: { lean: 0.65, size: 1.9 }, leaf: { lean: 0.95, size: 1.75 },
};
const MADE = new Set(Object.keys(REST).flatMap((k) => ['common', 'magic', 'rare', 'legendary'].map((r) => `${k}-${r}`)));

/** Address of an item's picture, square and clear behind, or undefined if that look is not drawn yet. */
export const iconUrl = (id: string) => (MADE.has(id) ? `${import.meta.env.BASE_URL}icons/${id}.webp` : undefined);

const ready: Record<string, Kit> = {}, loading: Record<string, Promise<Kit> | undefined> = {};
/** Items are lit the way the hero is, so they stay readable in shade both when worn and on the ground. */
function load(name: string): Promise<Kit> {
  const p = (loading[name] ??= kit(name, { hero: true }, 4).then((k) => (ready[name] = k)));
  p.catch(() => { loading[name] = undefined; }); // a dropped connection should not stick
  return p;
}
/** Downloads every blade, once. `geo[id]` with `mat` goes straight into the hero's hand: grip at the origin, point 1.66 up. */
export const loadBlades = () => load('weapons');
/** Downloads every bow, once. Held like blades, but in the left hand and by the middle. */
export const loadBows = () => load('bows');
/** Downloads cloaks, mail and keepsakes, once. */
export const loadWear = () => load('wear');

/** An item at rest on the ground, above the origin, facing the camera. Undefined until the file it is in has loaded. */
export function lying(id: string): THREE.Object3D | undefined {
  const from = Object.values(ready).find((k) => k.geo[id]);
  if (!from) return;
  const m = new THREE.Mesh(from.geo[id], from.mat), o = new THREE.Group(), { lean, size } = REST[id.split('-')[0]], blade = from === ready.weapons, bow = from === ready.bows;
  m.castShadow = m.receiveShadow = true;
  o.scale.setScalar(size);
  // blades lie along X, propped on one arm of the guard; the rest leans back
  if (blade) {
    m.quaternion.setFromEuler(new THREE.Euler(-lean, 0, -Math.PI / 2 + 0.35, 'YXZ'));
    m.position.set(0, 0.62, 0).applyQuaternion(m.quaternion).negate();
  } else if (bow) m.quaternion.setFromEuler(new THREE.Euler(-lean, 0, -Math.PI / 2 + 0.35, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -1.35)); // its curve lies flat to the camera
  else m.quaternion.setFromEuler(new THREE.Euler(-lean, 0.3, 0, 'YXZ'));
  o.add(m);
  o.updateMatrixWorld(true);
  m.position.y -= new THREE.Box3().setFromObject(o, true).min.y / size; // nothing sinks into the paving
  return o;
}
