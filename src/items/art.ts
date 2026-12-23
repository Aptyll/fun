import * as THREE from 'three';
import { MAKES } from '../loot/maketable';
import { kit, type Kit } from '../world/assets';

// Item art by look id, which is kind and rarity: 'greatsword-rare'.
// Blades are made by tools/blender/weapons.py, bows by bows.py, staves and their lamps by crooks.py, gear that belongs to one map by finds.py, everything else by wear.py.

/** How each kind comes to rest on the ground: how far it leans back to face the high camera, and how much larger than life it is, to be found in the light of a beam. */
const REST: Record<string, { lean: number; size: number }> = {
  greatsword: { lean: 1.27, size: 1.25 }, cleaver: { lean: 1.27, size: 1.25 }, longblade: { lean: 1.27, size: 1.25 },
  longbow: { lean: 1.2, size: 1.2 }, shortbow: { lean: 1.2, size: 1.45 }, greatbow: { lean: 1.2, size: 1.15 },
  crook: { lean: 1.2, size: 1.2 }, hoopstaff: { lean: 1.2, size: 1.2 }, lamppost: { lean: 1.2, size: 1.15 },
  cloak: { lean: 0.95, size: 1.3 }, mail: { lean: 0.6, size: 1.55 }, lantern: { lean: 0.3, size: 1.75 }, acorn: { lean: 0.65, size: 1.9 }, leaf: { lean: 0.95, size: 1.75 },
  millblade: { lean: 1.27, size: 1.25 }, icebreaker: { lean: 1.27, size: 1.25 }, heronblade: { lean: 1.27, size: 1.25 }, duneblade: { lean: 1.27, size: 1.25 }, shardblade: { lean: 1.27, size: 1.25 },
  weathervane: { lean: 0.5, size: 1.6 }, driftcloak: { lean: 0.95, size: 1.3 }, moonshell: { lean: 0.8, size: 1.7 }, hourglass: { lean: 0.4, size: 1.6 }, geodemail: { lean: 0.6, size: 1.5 },
};
/** File of each look that belongs to one map. All of a map's looks are in one file. */
const HOME = new Map(Object.entries(MAKES).flatMap(([make, { finds }]) => finds.map((f) => [f.look, `finds/${make}`] as const)));
const BLADES = new Set(['greatsword', 'cleaver', 'longblade', ...Object.values(MAKES).map(({ finds }) => finds[0].look)]); // each place makes its blade first
const BOWS = new Set(['longbow', 'shortbow', 'greatbow']);
/** Where the lamp of each staff hangs, from the middle of the grip (HOOKS in tools/blender/crooks.py). */
const HOOKS: Record<string, [number, number, number]> = { crook: [0.4, 1.15, 0], hoopstaff: [0, 1.475, 0], lamppost: [0.35, 1.26, 0] };
const kindOf = (id: string) => id.split('-')[0];
const MADE = new Set(Object.keys(REST).flatMap((k) => ['common', 'magic', 'rare', 'legendary'].filter((r) => r !== 'common' || !HOME.has(k)).map((r) => `${k}-${r}`)));

/** Address of an item's picture, square and clear behind, or undefined if that look is not drawn yet. */
export const iconUrl = (id: string) => (MADE.has(id) ? `${import.meta.env.BASE_URL}icons/${id}.webp` : undefined);

const ready: Record<string, Kit> = {}, loading: Record<string, Promise<Kit> | undefined> = {};
/** Items are lit the way the hero is, so they stay readable in shade both when worn and on the ground. */
function load(name: string): Promise<Kit> {
  const p = (loading[name] ??= kit(name, { hero: true }, 4).then((k) => {
    if (name === 'crooks') for (const [id, geo] of Object.entries(k.geo)) if (k.geo[`${id}-lamp`]) geo.userData = { lamp: k.geo[`${id}-lamp`], hook: HOOKS[kindOf(id)] }; // for the hand it goes into
    return (ready[name] = k);
  }));
  p.catch(() => { loading[name] = undefined; }); // a dropped connection should not stick
  return p;
}
/** Downloads cloaks, mail and keepsakes, once. */
export const loadWear = () => load('wear');

/** Downloads the file a look is in, once. `geo[id]` with `mat` is the look. A blade goes straight into the hero's hand: grip at the origin, point 1.66 up. A bow is held by its middle, in the left hand. */
export const loadLook = (id: string) => load(HOME.get(kindOf(id)) ?? (BLADES.has(kindOf(id)) ? 'weapons' : BOWS.has(kindOf(id)) ? 'bows' : HOOKS[kindOf(id)] ? 'crooks' : 'wear'));

/** An item at rest on the ground, above the origin, facing the camera. `stands`: upright, a blade planted by its point, for finds that deserve a stage. Undefined until the file it is in has loaded. */
export function lying(id: string, stands = false): THREE.Object3D | undefined {
  const from = Object.values(ready).find((k) => k.geo[id]);
  if (!from) return;
  const m = new THREE.Mesh(from.geo[id], from.mat), o = new THREE.Group(), { lean: rest, size } = REST[kindOf(id)], blade = BLADES.has(kindOf(id)), bow = BOWS.has(kindOf(id)), staff = HOOKS[kindOf(id)], lean = stands ? rest * 0.45 : rest;
  m.castShadow = m.receiveShadow = true;
  o.scale.setScalar(size);
  // blades lie along X, propped on one arm of the guard; the rest leans back
  if (stands && blade) m.quaternion.setFromEuler(new THREE.Euler(-0.30, 0.25, Math.PI - 0.16, 'YXZ'));
  else if (stands && (bow || staff)) {
    m.quaternion.setFromEuler(new THREE.Euler(-0.25, 0, 0.14, 'YXZ'));
    if (bow) m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -1.35));
    else m.add(lampOf(m, from.mat, staff));
  } else if (blade) {
    m.quaternion.setFromEuler(new THREE.Euler(-lean, 0, -Math.PI / 2 + 0.35, 'YXZ'));
    m.position.set(0, 0.62, 0).applyQuaternion(m.quaternion).negate();
  } else if (bow) m.quaternion.setFromEuler(new THREE.Euler(-lean, 0, -Math.PI / 2 + 0.35, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -1.35)); // its curve lies flat to the camera
  else if (staff) { // along X like a blade, its lamp tipped over beside it
    m.quaternion.setFromEuler(new THREE.Euler(-lean, 0, -Math.PI / 2 + 0.35, 'YXZ'));
    m.position.set(0, 0.35, 0).applyQuaternion(m.quaternion).negate();
    m.add(lampOf(m, from.mat, staff)).children[0].rotation.z = 0.5;
  } else m.quaternion.setFromEuler(new THREE.Euler(-lean, 0.3, 0, 'YXZ'));
  o.add(m);
  o.updateMatrixWorld(true);
  m.position.y -= new THREE.Box3().setFromObject(o, true).min.y / size + (stands && blade ? 0.26 : 0); // nothing sinks into the paving, but a planted blade stands in it
  return o;
}
function lampOf(m: THREE.Mesh, mat: THREE.Material, at: [number, number, number]) {
  const l = new THREE.Mesh(m.geometry.userData.lamp, mat);
  l.castShadow = l.receiveShadow = true; l.position.set(...at);
  return l;
}
