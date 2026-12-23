import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Assets } from '../../world/assets';
import { canopy, col, grassMaterial, leafMaterial, type Pad, type Palette, tagged, tuft } from '../../world/foliage';
import { rng } from '../../world/layout';
import { instanced, place, type Placement } from '../../world/scatter';
import { CRAGS, SPRINGS } from './plan';
import { BLOSSOM, strands } from './plants';

/**
 * What grows on the crags close to the garden, at true size: long grass on their tops, ivy hanging over their edges, and a
 * blossom tree by the nearest spring. Kept apart from the garden's own plants because the water never needs to mirror it.
 */
const IVY: Palette = { gap: col('#050f12'), deep: col('#123a3a'), mid: col('#2a6a58'), top: col('#63a886'), accent: col('#b4e4c4') };
/** Which crag, where on it (metres from its middle), size and turn. */
const TREES: { crag: number; k: 'treeB' | 'treeC'; x: number; z: number; s: number; ry: number }[] = [
  { crag: 0, k: 'treeC', x: -4.2, z: -0.4, s: 0.95, ry: 2.0 },
];
const NEAR = [0, 1], STEP = 0.8;

export function buildCragPlants(A: Assets): THREE.Group {
  const root = new THREE.Group(), r = rng(909), open = { open: true }, leaves = leafMaterial(A, open), blades = grassMaterial(open);
  const grass: Placement[] = [], ivy: Placement[] = [], ray = new THREE.Raycaster(), from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  const c1 = col('#3c7f74'), c2 = col('#6fae8e');
  for (const i of NEAR) {
    const c = CRAGS[i], rock = new THREE.Mesh(A.canyon.geo[c.k], new THREE.MeshBasicMaterial()), spring = SPRINGS.find(([k]) => k === i);
    rock.matrixAutoUpdate = false;
    rock.matrixWorld.copy(place(c.x, c.y, c.z, c.ry, c.s ?? 1));
    const probe = (x: number, z: number) => { ray.set(from.set(c.x + x, 40, c.z + z), down); const h = ray.intersectObject(rock)[0]; return h?.face ? { y: h.point.y, flat: h.face.normal.y > 0.8 } : null; };
    const wet = (x: number, z: number, more: number) => !!spring && Math.abs(x - spring[1]) < spring[2] * 0.5 + more && z > -1.5;
    for (let x = -15; x < 15; x += STEP) for (let z = -11; z < 13; z += STEP) {
      const px = x + (r() - 0.5) * STEP, pz = z + (r() - 0.5) * STEP, p = probe(px, pz);
      if (!p?.flat || p.y < c.y - 16 || wet(px, pz, 0.1)) continue;
      // the edge is where the rock drops away toward the camera or to either side
      let drop = 0, edge = 0;
      for (const a of [0, 0.8, -0.8, 1.6, -1.6]) { const q = probe(px + Math.sin(a) * 0.75, pz + Math.cos(a) * 0.75), d = p.y - (q?.y ?? c.y - 30); if (d > drop + 0.4) { drop = d; edge = a; } }
      if (drop > 1.6 && !wet(px, pz, 0.7)) {
        if (r() < 0.34) {
          const s = 0.7 + r() * 0.6, m = place(c.x + px + Math.sin(edge) * 0.3, p.y - 0.12, c.z + pz + Math.cos(edge) * 0.3, edge, [s * 1.25, s * 0.8, s]);
          ivy.push({ m });
        }
      } else for (let k = 0; k < 2; k++) if (r() < 0.5) grass.push({ m: place(c.x + px + r() * 0.4, p.y - 0.05, c.z + pz + r() * 0.4, r() * 6.28, 1.0 + r() * 0.8), c: c1.clone().lerp(c2, r()).multiplyScalar(0.8 + r() * 0.35) });
    }
    for (const t of TREES) if (t.crag === i) {
      const p = probe(t.x, t.z);
      if (!p) continue;
      const m = place(c.x + t.x, p.y - 0.2, c.z + t.z, t.ry, t.s);
      root.add(instanced(A.trees.geo[t.k], A.trees.mat, [{ m }], { cast: false }), instanced(canopy(A.pads[t.k], BLOSSOM, 47, 26, 0.62), leaves, [{ m }], { cast: false }));
    }
  }
  const mound: Pad[] = [[0, 0.1, 0, 0.8, 0.42]], fringe: Pad[] = [[0, 0.1, 0.25, 0.62, 0.3]];
  const far = { cast: false, cell: 60, order: 3 };
  root.add(instanced(mergeGeometries([canopy(mound, IVY, 81, 42, 0.48), strands(fringe, IVY, 82, 9, [0.9, 2.8], 0.17, 0.2)])!, leaves, ivy, far));
  root.add(tagged(instanced(tuft(83, 7, 0.6, 0.06, 0.26), blades, grass, far)));
  return root;
}
