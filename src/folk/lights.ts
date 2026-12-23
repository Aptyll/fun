import * as THREE from 'three';
import { openModel } from '../world/model';
import { patch } from '../render/material';

/** What the people of the road and the later lands hold or hang up, from tools/blender/lights.py. A lamp and Ansel's bell hang from their origin, the pipe starts in the hand, the rest stands on the ground. */
export type Light = 'lamp' | 'stick' | 'handbell' | 'crook' | 'signal' | 'pipe';
let load: Promise<Record<string, THREE.Mesh>> | undefined;

/** A new one each time; the model is fetched once. `lamp_lit` and `pipe_lit` are what glows, and share their material until given one of their own. */
export async function part(name: Light | 'lamp_lit' | 'pipe_lit') {
  const all = await (load ??= openModel('folk/lights', true).then((g) => {
    const found: Record<string, THREE.Mesh> = {};
    g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { found[o.name] = o; patch(o.material as THREE.MeshStandardMaterial, { hero: true }); } });
    return found;
  }).catch((e) => { load = undefined; throw e; }));
  const m = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(all[name].geometry, all[name].material as THREE.Material);
  m.castShadow = !name.endsWith('_lit'); m.receiveShadow = true;
  return m;
}
