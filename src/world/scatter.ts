import * as THREE from 'three';
import { settled } from '../render/shadow';

export interface Placement { m: THREE.Matrix4; c?: THREE.Color }

const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export function place(x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0): THREE.Matrix4 {
  _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, sc);
}

/** Splits instances into map tiles so off-screen tiles are culled as a unit. */
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Placement[], opt: { cell?: number; cast?: boolean; receive?: boolean; order?: number } = {}): THREE.Group {
  const { cell = 18, cast = true, receive = true, order = 0 } = opt;
  const tiles = new Map<string, Placement[]>();
  for (const it of items) {
    const k = `${Math.floor(it.m.elements[12] / cell)},${Math.floor(it.m.elements[14] / cell)}`;
    let t = tiles.get(k);
    if (!t) tiles.set(k, (t = []));
    t.push(it);
  }
  const g = new THREE.Group();
  for (const t of tiles.values()) {
    const im = new THREE.InstancedMesh(geo, mat, t.length);
    t.forEach((it, i) => {
      im.setMatrixAt(i, it.m);
      if (it.c) im.setColorAt(i, it.c);
    });
    im.castShadow = cast;
    im.renderOrder = order; // what hides most is drawn first, what lies underneath last
    settled(im);
    im.receiveShadow = receive;
    im.computeBoundingSphere();
    g.add(im);
  }
  return g;
}
