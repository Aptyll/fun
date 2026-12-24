import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { openModel } from '../world/model';
import { patch } from '../render/material';

/** What villagers carry, from tools/blender/things.py or made below. Give one to somebody with `villager.carry(thing, how)`. */
export type Thing = 'duck' | 'lantern' | 'basket' | 'rib' | 'needle' | 'board' | 'dough' | Made;
let load: Promise<Record<string, THREE.Mesh>> | undefined;

type Made = 'letter' | 'broom' | 'bowl' | 'cord';
const STRAW = new THREE.Color(0xb48c50), WOOD = new THREE.Color(0x70492c), PAPER = new THREE.Color(0xe6d3aa), BATTER = new THREE.Color(0xe2c48e);
/** One colour for a whole part, so that a thing stays a single draw. */
function dyed(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.getAttribute('position').count, all = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(all, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(all, 3));
  return g;
}
const rope = (points: [number, number, number][], r: number) => dyed(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 20, r, 6), STRAW);
/** Small things that are made here, each no more than a few dozen triangles. */
const MADE: Record<Made, () => THREE.BufferGeometry[]> = {
  /** Held up to whoever reads it, and curling away at both ends. */
  letter: () => {
    const g = new THREE.PlaneGeometry(0.17, 0.22, 4, 6), at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setZ(i, 1.1 * at.getY(i) ** 2 - 0.6 * at.getX(i) ** 2);
    g.rotateY(Math.PI).rotateX(-0.65).translate(0, 0.07, 0).computeVertexNormals();
    return [dyed(g, PAPER)];
  },
  /** Its straw stands on 0, the stick goes up. */
  broom: () => [
    dyed(new THREE.CylinderGeometry(0.014, 0.017, 1.05, 7).translate(0, 0.72, 0), WOOD),
    dyed(new THREE.CylinderGeometry(0.03, 0.11, 0.3, 10, 2).scale(1, 1, 0.55).translate(0, 0.15, 0), STRAW),
    dyed(new THREE.TorusGeometry(0.034, 0.011, 5, 10).rotateX(Math.PI / 2).translate(0, 0.27, 0), WOOD),
  ],
  bowl: () => [
    dyed(new THREE.LatheGeometry([[0, -0.07], [0.07, -0.07], [0.12, -0.02], [0.14, 0.05], [0.127, 0.05], [0.108, -0.01], [0, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 16), WOOD),
    dyed(new THREE.CircleGeometry(0.12, 16).rotateX(-Math.PI / 2).translate(0, 0.022, 0), BATTER),
    dyed(new THREE.CylinderGeometry(0.009, 0.012, 0.26, 6).rotateZ(0.5).translate(-0.06, 0.11, 0.01), STRAW),
  ],
  /** Two strands on their way to be one: from hand to hand, and down over the knees. */
  cord: () => [rope([[-0.2, -0.3, 0.05], [-0.13, -0.09, 0.05], [0, 0.01, 0.02], [0.13, -0.09, 0.05], [0.18, -0.34, 0.06]], 0.013), rope([[-0.17, -0.27, 0.08], [-0.10, -0.07, 0.06], [0, 0.0, 0.04], [0.10, -0.08, 0.07], [0.21, -0.29, 0.08]], 0.011)],
};
let plain: THREE.MeshStandardMaterial | undefined;
const made: Partial<Record<Made, THREE.BufferGeometry>> = {};
function make(name: Made) {
  plain ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }));
  const m = new THREE.Mesh((made[name] ??= mergeGeometries(MADE[name]())), plain);
  m.name = name; m.castShadow = m.receiveShadow = true;
  return new THREE.Group().add(m);
}

/** A new one each time; the model is fetched once. The lantern glows by itself and is no light of its own: `lit(lantern, false)` puts it out. */
export async function thing(name: Thing) {
  if (name in MADE) return make(name as Made);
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
