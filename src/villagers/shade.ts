import * as THREE from 'three';

/** Shape kept for shadows: points closer together than this, in metres, become one. A shadow never shows more. */
const GRAIN = 0.065;

/**
 * Adds a plainer version of the skin behind the full one in the same index, and draws only that into shadows. Costs no memory for points and no
 * extra draw, and a full square of people casts a third of the triangles.
 */
export function shadeOf(geo: THREE.BufferGeometry) {
  const at = geo.getAttribute('position'), index = geo.index!, full = index.count, key = new Map<string, { n: number; x: number; y: number; z: number; best: number; d: number }>(), cell: typeof key extends Map<string, infer C> ? C[] : never = [];
  const bone = geo.getAttribute('skinIndex'), hold = geo.getAttribute('skinWeight'), v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    let most = 0;
    for (let k = 1; k < 4; k++) if (hold.getComponent(i, k) > hold.getComponent(i, most)) most = k;
    v.fromBufferAttribute(at, i);
    // points of different limbs stay apart, or a hand would hang on to a hip
    const id = `${bone.getComponent(i, most)},${Math.round(v.x / GRAIN)},${Math.round(v.y / GRAIN)},${Math.round(v.z / GRAIN)}`;
    let c = key.get(id);
    if (!c) key.set(id, (c = { n: 0, x: 0, y: 0, z: 0, best: i, d: Infinity }));
    c.n++; c.x += v.x; c.y += v.y; c.z += v.z;
    cell[i] = c;
  }
  // the point nearest to the middle stands for all of them
  for (let i = 0; i < at.count; i++) { const c = cell[i], d = (at.getX(i) - c.x / c.n) ** 2 + (at.getY(i) - c.y / c.n) ** 2 + (at.getZ(i) - c.z / c.n) ** 2; if (d < c.d) { c.d = d; c.best = i; } }
  const plain: number[] = [], had = new Set<string>();
  for (let i = 0; i < full; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => cell[index.getX(i + k)].best);
    if (a === b || b === c || a === c) continue;
    const id = [a, b, c].sort((p, q) => p - q).join();
    if (had.has(id)) continue;
    had.add(id); plain.push(a, b, c);
  }
  const all = new (at.count > 65535 ? Uint32Array : Uint16Array)(full + plain.length);
  for (let i = 0; i < full; i++) all[i] = index.getX(i);
  all.set(plain, full);
  geo.setIndex(new THREE.BufferAttribute(all, 1));
  geo.setDrawRange(0, full);
  geo.userData.shade = plain.length;
}

/** Makes `mesh`, whose shape went through `shadeOf`, cast the plainer version. */
export function castPlain(mesh: THREE.Mesh) {
  const g = mesh.geometry, { count } = g.drawRange, shade = g.userData.shade as number;
  mesh.onBeforeShadow = () => g.setDrawRange(count, shade);
  mesh.onAfterShadow = () => g.setDrawRange(0, count);
}
