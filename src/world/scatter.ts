import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { castOnly } from '../render/shadow';
import { Herd, type Placement } from './herd';

export type { Placement };

const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export function place(x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0): THREE.Matrix4 {
  _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, sc);
}

/** A group whose children never move by themselves. Their places are worked out once, and again only if the group or its parent has moved: a map has hundreds of them. */
class Planted extends THREE.Group {
  private own = new THREE.Matrix4(); private above = new THREE.Matrix4(); private known = false;
  override add(...o: THREE.Object3D[]) { this.known = false; return super.add(...o); }
  override updateMatrixWorld(force?: boolean) {
    const { parent, own, above } = this;
    this.updateMatrix();
    if (this.known && own.equals(this.matrix) && (!parent || above.equals(parent.matrixWorld))) return;
    own.copy(this.matrix); if (parent) above.copy(parent.matrixWorld);
    this.known = true;
    super.updateMatrixWorld(force);
  }
}

/**
 * Places many still copies of a model. What is seen comes from a herd, which draws only the copies in view. What casts
 * comes from map tiles that only the sun sees, so the kept shadows do not change as the camera moves.
 * `cell` is the size of those tiles in metres.
 */
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Placement[], opt: { cell?: number; cast?: boolean; receive?: boolean; order?: number } = {}): THREE.Group {
  const { cell = 18, cast = true, receive = true, order = 0 } = opt, g = new Planted();
  if (!items.length) return g;
  const herd = new Herd(geo, mat, items, order === 0) /* what has a later place lies flat or far below, and hides little */;
  g.userData.herd = herd;
  for (const m of herd.meshes) {
    m.renderOrder = order; // what hides most is drawn first, what lies underneath last
    m.receiveShadow = receive;
    g.add(m);
  }
  if (herd.first.length) g.add(...herd.first);
  if (!cast) return g;
  const tiles = new Map<string, Placement[]>();
  for (const it of items) {
    const k = `${Math.floor(it.m.elements[12] / cell)},${Math.floor(it.m.elements[14] / cell)}`;
    let t = tiles.get(k);
    if (!t) tiles.set(k, (t = []));
    t.push(it);
  }
  for (const t of tiles.values()) {
    const im = new THREE.InstancedMesh(geo, mat, t.length);
    t.forEach((it, i) => im.setMatrixAt(i, it.m));
    im.computeBoundingSphere();
    g.add(castOnly(im));
  }
  return g;
}

/** Welds models that never move into one, so that a street full of single things costs one draw. All must share a material. */
export function welded(parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[], mat: THREE.Material): THREE.Mesh {
  const all = parts.map(({ geo, m }) => {
    const g = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(geo.attributes)) { // packed numbers cannot hold a place in the world, so they are unpacked first
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize));
    }
    g.setIndex(geo.index);
    return g.applyMatrix4(m);
  });
  const o = new THREE.Mesh(mergeGeometries(all), mat);
  o.castShadow = o.receiveShadow = true;
  return o;
}
