import * as THREE from 'three';
import { openModel } from '../world/model';
import { patch } from '../render/material';

/** What villagers carry, from tools/blender/things.py. Give one to somebody with `villager.carry(thing, how)`. */
export type Thing = 'duck' | 'lantern' | 'basket' | 'rib' | 'needle' | 'board' | 'dough';
let load: Promise<Record<string, THREE.Mesh>> | undefined;

/** A new one each time; the model is fetched once. The lantern glows by itself and is no light of its own: `lit(lantern, false)` puts it out. */
export async function thing(name: Thing) {
  const parts = await (load ??= openModel('folk/things', true).then((g) => {
    const all: Record<string, THREE.Mesh> = {};
    g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { all[o.name] = o; patch(o.material as THREE.MeshStandardMaterial); } });
    return all;
  }).catch((e) => { load = undefined; throw e; }));
  const whole = new THREE.Group();
  for (const n of [name, `${name}_lit`]) {
    if (!parts[n]) continue;
    const m = new THREE.Mesh(parts[n].geometry, parts[n].material);
    m.name = n; m.castShadow = n === name; m.receiveShadow = true;
    whole.add(m);
  }
  return whole;
}
/** Lights a lantern or puts it out. */
export const lit = (lantern: THREE.Object3D, on: boolean) => { const m = lantern.getObjectByName('lantern_lit'); if (m) m.visible = on; };
