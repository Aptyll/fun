import * as THREE from 'three';
import { patch } from '../../render/material';
import { castOnly } from '../../render/shadow';
import type { Village } from '../../village/village';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, heightAt, pathDist, rng } from '../../world/layout';
import { instanced, place, welded } from '../../world/scatter';
import { isMade, onSill, raise } from './holds';
import { at, BENCHES, BOARD, FIRE, FORGE, type Hold, HOLDS, home, type House, house, HOUSES, LAMPS, LANTERNS, LINES, LOGS, OVEN, POLES, POSTBOX, STALLS, SUPPER_BLOCKS, TABLES, WAY, WELL } from './plan';

type Spot = { x: number; z: number; ry: number };
const stand = (s: Spot, y = 0) => place(s.x, heightAt(s.x, s.z) + y, s.z, s.ry);

/** Keeps the hero out of a box that stands turned: x and z are its middle in the building's own metres. */
function solid(s: Spot, x: number, z: number, w: number, d: number, r = 0.55) {
  const nx = Math.max(1, Math.ceil(w / (r * 1.5))), nz = Math.max(1, Math.ceil(d / (r * 1.5)));
  const step = (i: number, n: number, size: number) => (n === 1 ? 0 : -size / 2 + r + (i / (n - 1)) * (size - 2 * r));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (i && j && i < nx - 1 && j < nz - 1) continue; // the inside is out of reach anyway
    const [px, pz] = at(s, x + step(i, nx, w), z + step(j, nz, d));
    block(px, pz, r);
  }
}

/** A closed roof: the models leave out what the camera cannot see, and the sun would shine through there. */
function gable(half: number, length: number, eaves: number, ridge: number): THREE.BufferGeometry {
  const s = new THREE.Shape([new THREE.Vector2(-half, eaves), new THREE.Vector2(half, eaves), new THREE.Vector2(0, ridge)]);
  return new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
}

const plain = new THREE.MeshBasicMaterial();
/** The shadow of a house. It lies just inside the walls and roof, so it never darkens them. */
function shade(h: House): THREE.Mesh[] {
  const m = stand(h), cast = (g: THREE.BufferGeometry) => { const o = new THREE.Mesh(g, plain); o.applyMatrix4(m); return castOnly(o); };
  return [
    ...h.walls.map(([x, z, w, d, y]) => cast(new THREE.BoxGeometry(w - 0.1, y + 0.4, d - 0.1).translate(x, y / 2 - 0.2, z))),
    ...h.roofs.map(([x, z, half, length, eaves, ridge, across]) => { const g = gable(half - 0.1, length - 0.1, eaves - 0.12, ridge - 0.16); if (across) g.rotateY(Math.PI / 2); return cast(g.translate(x, 0, z)); }),
  ];
}

// --- plain stand-ins for the homes, until the finished ones arrive

const straw = patch(new THREE.MeshStandardMaterial({ color: '#c9a55c', roughness: 0.95, side: THREE.DoubleSide }), { rim: 0.3 }), wood = patch(new THREE.MeshStandardMaterial({ color: '#7a5236', roughness: 0.9 }), { rim: 0.3 });
const amber = patch(new THREE.MeshStandardMaterial({ color: '#f0b45c', emissive: '#ff9a34', emissiveIntensity: 1.6 }), { hearth: true });

/** Half a ribbed dome, open towards the way, bending over it like a hand round a flame. */
function hood(wide: number, deep: number, high: number, side: number) {
  const g = new THREE.SphereGeometry(1, 48, 14, Math.PI / 2, Math.PI, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rib = 1 + 0.035 * Math.abs(Math.sin(Math.atan2(z, x) * 9)), lean = y * y * 0.7;
    p.setXYZ(i, side * (WAY / 2 + 0.2 + x * wide * rib - lean), y * high * rib, z * deep * rib);
  }
  g.computeVertexNormals();
  return g;
}

function standIn(h: Hold, out: Map<THREE.Material, { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[]>) {
  const m = stand(h), add = (geo: THREE.BufferGeometry, mat: THREE.Material) => { out.set(mat, [...(out.get(mat) ?? []), { geo, m }]); };
  const tall = 3.9;
  if (h.id !== 'unfinished') for (const s of [1, -1]) {
    const warm = s === h.warm, wide = (h.w / 2 - WAY / 2 - 0.2) * (warm ? 1 : 0.85), deep = (h.d / 2) * (warm ? 1 : 0.8);
    add(hood(wide, deep, warm ? tall : 2.9, s), straw);
    if (warm) add(new THREE.BoxGeometry(0.1, 2, 1.1).translate(s * (WAY / 2 + 0.9), 1, 0), amber);
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; block(...at(h, s * (WAY / 2 + 0.55 + Math.sin(a) * (wide - 0.55)), Math.cos(a) * (deep - 0.4)), 0.55); if (i > 1 && i < 7) block(...at(h, s * (WAY / 2 + 0.65), Math.cos(a) * (deep - 0.4)), 0.5); }
  }
  // the board, leaning back to face the lamp, with the family's mark cut in it
  const back = -h.d / 2 - 0.2, lean = (g: THREE.BufferGeometry) => g.rotateX(-0.42).translate(0, 2.1, back);
  add(lean(new THREE.BoxGeometry(2.3, 1.7, 0.12)), wood); add(lean(new THREE.CircleGeometry(0.62, 24).scale(1.2, 0.8, 1).translate(0, 0, 0.08)), amber);
  for (const x of [-1.25, 1.25]) { add(new THREE.CylinderGeometry(0.09, 0.12, 3.5, 7).rotateX(-0.2).translate(x, 1.7, back), wood); block(...at(h, x, back), 0.3); }
}

/** Things that change as the village wakes. */
interface Waking { doors: { m: THREE.Mesh; x: number; z: number; ry: number }[]; covers: { m: THREE.Mesh; x: number; z: number }[]; left: THREE.Object3D[]; wick: THREE.Mesh; feast: THREE.Mesh; fires: THREE.Object3D[] }
let waking: Waking | null = null;

export function buildTown(A: Assets): THREE.Group {
  const root = new THREE.Group(), { town, homes, market, supper } = A.own, D = new Dresser(A, 77), r = rng(5);
  const kits = { town, homes }, single = (geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, cast = true) => { const o = new THREE.Mesh(geo, mat); o.applyMatrix4(m); o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  waking = { doors: [], covers: [], left: [], wick: null!, feast: null!, fires: [] };

  // --- houses. The same model twice is still one draw call
  for (const id of new Set(HOUSES.map((h) => h.model))) {
    const all = HOUSES.filter((h) => h.model === id), k = kits[all[0].kit];
    root.add(instanced(k.geo[id], k.mat, all.map((h) => ({ m: stand(h) })), { cast: false }));
  }
  for (const h of HOUSES) {
    root.add(...shade(h));
    if (h.id !== 'smithy') solid(h, 0, 0, h.w, h.d);
    if (!h.door) continue;
    const [x, z, w, tall, leaf] = h.door, [hx, hz] = at(h, x - w / 2, z + 0.02), g = homes.geo[leaf], chapel = leaf === 'leaf_chapel';
    const m = single(g, homes.mat, place(hx, heightAt(h.x, h.z), hz, h.ry, chapel ? 1 : [w / 1.1, tall / 2.15, 1]), false);
    waking.doors.push({ m, x: hx, z: hz, ry: h.ry });
  }
  const plainHomes = new Map<THREE.Material, { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[]>();
  for (const h of HOLDS) {
    if (!isMade(h)) { standIn(h, plainHomes); continue; }
    const { still, door } = raise(A, h);
    root.add(...still);
    if (door) { root.add(door.m); waking.doors.push(door); }
  }
  for (const [mat, parts] of plainHomes) root.add(welded(parts, mat));
  const smithy = house('smithy');
  solid(smithy, 0, -1.2, 6.6, 2.4); for (const x of [-3.1, 0.1, 3.1]) block(...at(smithy, x, 1.95), 0.28);
  D.put(town, 'forge', stand(FORGE)); solid(FORGE, 0, 0, 2.4, 1.9); block(...at(FORGE, 1.95, 0), 0.5);

  // --- the market and what stands about
  const put = (n: string, s: Spot, y = 0) => D.put(market, n, stand(s, y));
  put('greatlamp', { x: 0, z: 0, ry: 0.26 }); block(0, 0, 2);
  waking.wick = single(market.geo.wick, market.mat, place(0, heightAt(0, 0) + 4.98, 0), false);
  for (const s of STALLS) {
    put(`stall${s.k}`, s); solid(s, 0, 0.1, 3.2, 1.7, 0.5);
    waking.covers.push({ m: single(market.geo.shut, market.mat, stand(s), false), x: s.x, z: s.z });
  }
  for (const b of BENCHES) { put('bench', b); for (const x of [-0.6, 0, 0.6]) block(...at(b, x, -0.1), 0.35, true); }
  for (const t of TABLES) { put('table', t); block(t.x, t.z, 1.15, true); }
  // supper for forty, laid on the night the lamp went out
  const middle = place(0, heightAt(0, 0), 0), loaf = home('loaf');
  single(supper.geo.supper, supper.mat, middle); for (const [x, z] of SUPPER_BLOCKS) block(x, z, 0.42, true);
  waking.left.push(single(supper.geo.leaves, supper.mat, middle, false));
  waking.feast = single(supper.geo.feast, supper.mat, middle, false);
  single(supper.geo.loaves, supper.mat, onSill(loaf));
  for (const l of LOGS) { put('log', l); for (const x of [-0.5, 0.5]) block(...at(l, x, 0), 0.3, true); }
  put('board', BOARD); solid(BOARD, 0, 0, 2, 0.5, 0.35); put('postbox', POSTBOX); block(POSTBOX.x, POSTBOX.z, 0.35);
  put('well', WELL); block(WELL.x, WELL.z, 1.15); put('oven', OVEN); solid(OVEN, 0, 0, 2.1, 1.9);
  for (const [x, z, ry] of [...LAMPS, ...LANTERNS]) { put('street', { x, z, ry }); block(x, z, 0.35); }
  for (const [x, z] of POLES) { put('pole', { x, z, ry: 0 }); block(x, z, 0.3); }
  for (const [a, b] of LINES) { const [ax, az] = POLES[a], [bx, bz] = POLES[b], L = Math.hypot(bx - ax, bz - az); D.put(market, 'garland', place(ax, heightAt(ax, az), az, Math.atan2(-(bz - az), bx - ax), [L / 8, 1, 1])); }
  for (const [h, x, z] of [[house('keep'), -2.2, 3.2]] as const) { const [bx, bz] = at(h, x, z); put('planter', { x: bx, z: bz, ry: h.ry }); block(bx, bz, 0.45, true); }

  // the small fire burns whether or not the village sleeps
  put('fire', { ...FIRE, ry: 0 }); block(FIRE.x, FIRE.z, 0.75, true);
  const awake = patch(market.mat.clone(), { rim: 0.2 });
  waking.fires.push(single(market.geo.flames, awake, place(FIRE.x, heightAt(FIRE.x, FIRE.z), FIRE.z, 0, 1.25), false));

  // left where they were dropped on the night the lamp went out
  const drop = (n: string, x: number, z: number, ry: number, y = 0) => waking!.left.push(single(market.geo[n], market.mat, place(x, heightAt(x, z) + y, z, ry), true));
  drop('toy', ...at(loaf, -0.5, 4.6), 0.7); drop('toy', ...at(home('hare'), 0.6, 4.4), 2.4); drop('shawl', ...at(BENCHES[1], 0.3, 0), BENCHES[1].ry); drop('basket', -6.9, 6.3, 0.4); drop('basket', 11.4, 7.4, 1.2);

  // firewood, crates and barrels against the walls
  const P = A.props, has = (n: string) => !!P.geo[n];
  for (const [n, h, x, z] of [['crate', house('keep'), 3.9, 1.6], ['barrel', house('keep'), 3.8, 0.4], ['barrel', smithy, 3.9, 0.6]] as const) {
    if (!has(n)) continue;
    const [x1, z1] = at(h, x, z); D.put(P, n, place(x1, heightAt(x1, z1), z1, r() * 6)); block(x1, z1, 0.5);
  }

  // --- the cliff the town stands on
  D.skirt((x, z) => pathDist(x, z) < 1.4);
  D.terrace();
  root.add(D.build([market, town]));
  return root;
}

const turned = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Doors open, stalls uncover and forgotten things are picked up as the light comes past. */
export function wake(v: Village | null, t: number) {
  if (!waking) return;
  const lit = v?.lit ?? true;
  for (const d of waking.doors) d.m.quaternion.copy(turned.setFromAxisAngle(UP, d.ry - 1.75 * (v ? v.doorAt(d.x, d.z) : 1)));
  for (const c of waking.covers) {
    const up = v ? v.wokenAt(c.x, c.z) : 1; // rolled up under the awning
    c.m.visible = up < 1; c.m.scale.y = 1 - 0.98 * up; c.m.position.y = heightAt(c.x, c.z) + 2.13 * up;
  }
  for (const o of waking.left) o.visible = !!v && v.wokenAt(o.position.x, o.position.z) < 1;
  waking.wick.visible = lit || (v?.now ?? 0) >= 0;
  waking.feast.visible = !v || v.awake;
  for (const f of waking.fires) f.scale.set(1.25 + 0.06 * Math.sin(t * 11), 1.25 + 0.14 * Math.sin(t * 7.3 + 1), 1.25 + 0.06 * Math.cos(t * 9));
}
