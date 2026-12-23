import * as THREE from 'three';
import { kit, type Kit } from '../world/assets';

// Item art by look id, which is kind and rarity: 'greatsword-rare'. Made by tools/blender/weapons.py.

const KINDS = ['greatsword', 'cleaver', 'longblade'], RARITIES = ['common', 'magic', 'rare', 'legendary'];
const MADE = new Set(KINDS.flatMap((k) => RARITIES.map((r) => `${k}-${r}`)));

/** Address of an item's picture, square and clear behind, or undefined if that look is not drawn yet. */
export const iconUrl = (id: string) => (MADE.has(id) ? `${import.meta.env.BASE_URL}icons/${id}.webp` : undefined);

let blades: Kit | undefined, loading: Promise<Kit> | undefined;

/**
 * Downloads every blade, once. `geo[id]` with `mat` goes straight into the hero's hand: grip at the origin, point 1.66 up.
 * They are lit the way the hero is, so a blade stays readable in shade both in the hand and on the ground.
 */
export function loadBlades(): Promise<Kit> {
  loading ??= kit('weapons', { hero: true }, 4).then((k) => (blades = k));
  loading.catch(() => { loading = undefined; }); // a dropped connection should not stick
  return loading;
}

/** A blade at rest on the ground, centred on the origin with its face to the sky. Undefined until `loadBlades` is done. */
export function lying(id: string): THREE.Object3D | undefined {
  const geo = blades?.geo[id];
  if (!geo) return;
  const m = new THREE.Mesh(geo, blades!.mat), o = new THREE.Group();
  m.castShadow = m.receiveShadow = true;
  o.scale.setScalar(1.25); // a little larger than life, to be found among leaves and light
  // along X, propped on one arm of the guard so the face leans to the camera
  m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.3, 0, -Math.PI / 2 + 0.35, 'YXZ'));
  m.position.set(0, 0.62, 0).applyQuaternion(m.quaternion).negate();
  o.add(m);
  o.updateMatrixWorld(true);
  m.position.y -= new THREE.Box3().setFromObject(o, true).min.y; // nothing sinks into the paving
  return o;
}
