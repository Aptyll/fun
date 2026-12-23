import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0), CELLS = 40;

/**
 * Finds what a falling pebble would hit first on a still model, many times over. Triangles are sorted into squares seen from above, and only those under
 * the pebble are tested, by three's own test, so the answer is the same as asking the whole model. `at` may turn the model about y, scale and move it.
 */
export function pebbles(geo: THREE.BufferGeometry, at = new THREE.Matrix4()): (x: number, y: number, z: number) => THREE.Intersection | undefined {
  const P = geo.getAttribute('position'), index = geo.index, n = index ? index.count : P.count, back = at.clone().invert();
  geo.boundingBox ?? geo.computeBoundingBox();
  geo.boundingSphere ?? geo.computeBoundingSphere();
  const { min, max } = geo.boundingBox!, sx = Math.max(1e-6, max.x - min.x) / CELLS, sz = Math.max(1e-6, max.z - min.z) / CELLS;
  const bins = new Map<number, number[]>(), cell = (v: number, from: number, step: number) => Math.min(CELLS - 1, Math.max(0, Math.floor((v - from) / step)));
  const X = new Float32Array(P.count), Z = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) { X[i] = P.getX(i); Z[i] = P.getZ(i); }
  for (let t = 0; t < n; t += 3) {
    const a = index ? index.getX(t) : t, b = index ? index.getX(t + 1) : t + 1, c = index ? index.getX(t + 2) : t + 2, e = 1e-3; // a little spare for rounding
    const i0 = cell(Math.min(X[a], X[b], X[c]) - e, min.x, sx), i1 = cell(Math.max(X[a], X[b], X[c]) + e, min.x, sx), j0 = cell(Math.min(Z[a], Z[b], Z[c]) - e, min.z, sz), j1 = cell(Math.max(Z[a], Z[b], Z[c]) + e, min.z, sz);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * CELLS + j, l = bins.get(k); if (l) l.push(a, b, c); else bins.set(k, [a, b, c]); }
  }
  const mat = new THREE.MeshBasicMaterial(), made = new Map<number, THREE.Mesh>(), ray = new THREE.Raycaster(), from = new THREE.Vector3(), p = new THREE.Vector3();
  return (x, y, z) => {
    p.set(x, y, z).applyMatrix4(back);
    const k = cell(p.x, min.x, sx) * CELLS + cell(p.z, min.z, sz), tris = bins.get(k);
    if (!tris) return undefined;
    let m = made.get(k);
    if (!m) {
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
      g.setIndex(tris);
      g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox;
      m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.matrixWorld.copy(at);
      made.set(k, m);
    }
    ray.set(from.set(x, y, z), DOWN);
    return ray.intersectObject(m)[0];
  };
}
