import * as THREE from 'three';
import type { Village } from '../../village/village';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import type { Pieces } from '../../world/land';
import { block, heightAt, pathDist, rng } from '../../world/layout';
import { instanced, place } from '../../world/scatter';
import { onSill, raise } from './holds';
import { ANVIL, at, BENCHES, BOARD, FIRE, FORGE, HOLDS, home, house, HOUSES, LAMPS, LANTERNS, LINES, LOGS, POLES, POSTBOX, STALLS, SUPPER_BLOCKS, TABLES, TROUGH, WELL } from './plan';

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

/** Things that change as the village wakes. */
interface Waking { doors: { m: THREE.Mesh; x: number; z: number; ry: number }[]; covers: { m: THREE.Mesh; x: number; z: number }[]; left: THREE.Object3D[]; wick: THREE.Mesh; feast: THREE.Mesh; hammer: THREE.Mesh }
let waking: Waking | null = null;

export function* buildTown(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), { town, market, supper } = A.own, D = new Dresser(A, 77), r = rng(5);
  const single = (geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, cast = true) => { const o = new THREE.Mesh(geo, mat); o.applyMatrix4(m); o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  waking = { doors: [], covers: [], left: [], wick: null!, feast: null!, hammer: new THREE.Mesh(market.geo.hammer, market.mat) };
  waking.hammer.castShadow = true;

  // --- what belongs to everybody, then the homes
  for (const h of HOUSES) {
    yield;
    const { geo, mat } = A.own[h.kit], m = stand(h);
    root.add(instanced(geo[h.model], mat, [{ m }]));
    if (geo[`${h.model}_rope`]) root.add(instanced(geo[`${h.model}_rope`], A.own.rope.mat, [{ m }]));
    for (const [x, z, w, d] of h.id === 'smithy' ? [] : h.walls) solid(h, x, z, w, d);
    if (!h.door) continue;
    const [x, z, w, , leaf] = h.door, [hx, hz] = at(h, x - w / 2, z + 0.02);
    waking.doors.push({ m: single(geo[leaf], mat, place(hx, heightAt(h.x, h.z), hz, h.ry), false), x: hx, z: hz, ry: h.ry });
  }
  for (const h of HOLDS) {
    yield;
    const { still, door } = raise(A, h);
    root.add(...still);
    if (door) { root.add(door.m); waking.doors.push(door); }
  }
  const smithy = house('smithy');
  solid(smithy, 0, -1.2, 6.6, 2.4); for (const x of [-3.1, 0.1, 3.1]) block(...at(smithy, x, 1.95), 0.28);
  D.put(town, 'forge', stand(FORGE)); solid(FORGE, 0, 0, 2.4, 1.9); block(...at(FORGE, 1.95, 0), 0.5);

  yield;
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
  yield;
  // supper for forty, laid on the night the lamp went out
  const middle = place(0, heightAt(0, 0), 0), loaf = home('loaf');
  single(supper.geo.supper, supper.mat, middle); for (const [x, z] of SUPPER_BLOCKS) block(x, z, 0.42, true);
  waking.left.push(single(supper.geo.leaves, supper.mat, middle, false));
  waking.feast = single(supper.geo.feast, supper.mat, middle, false);
  single(supper.geo.loaves, supper.mat, onSill(loaf));
  for (const l of LOGS) { put('log', l); for (const x of [-0.5, 0.5]) block(...at(l, x, 0), 0.3, true); }
  put('board', BOARD); solid(BOARD, 0, 0, 2, 0.5, 0.35); put('postbox', POSTBOX); block(POSTBOX.x, POSTBOX.z, 0.35);
  put('anvil', ANVIL); block(ANVIL.x, ANVIL.z, 0.5, true);
  put('well', WELL); block(WELL.x, WELL.z, 1.15);
  for (const [x, z, ry] of [...LAMPS, ...LANTERNS]) { put('street', { x, z, ry }); block(x, z, 0.35); }
  for (const [x, z] of POLES) { put('pole', { x, z, ry: 0 }); block(x, z, 0.3); }
  for (const [a, b] of LINES) { const [ax, az] = POLES[a], [bx, bz] = POLES[b], L = Math.hypot(bx - ax, bz - az); D.put(market, 'garland', place(ax, heightAt(ax, az), az, Math.atan2(-(bz - az), bx - ax), [L / 8, 1, 1])); }
  for (const [h, x, z] of [[house('keep'), -2.2, 3.2]] as const) { const [bx, bz] = at(h, x, z); put('planter', { x: bx, z: bz, ry: h.ry }); block(bx, bz, 0.45, true); }

  // the small fire burns whether or not the village sleeps; its flames are in the map's air
  put('fire', { ...FIRE, ry: 0 }); block(FIRE.x, FIRE.z, 0.75, true);

  // left where they were dropped on the night the lamp went out
  const drop = (n: string, x: number, z: number, ry: number, y = 0) => waking!.left.push(single(market.geo[n], market.mat, place(x, heightAt(x, z) + y, z, ry), true));
  drop('toy', ...at(loaf, -0.5, 4.6), 0.7); drop('toy', ...at(home('hare'), 0.6, 4.4), 2.4); drop('shawl', ...at(BENCHES[1], 0.3, 0), BENCHES[1].ry); drop('basket', -6.9, 6.3, 0.4); drop('basket', 11.4, 7.4, 1.2);

  // firewood, crates and barrels against the walls
  const P = A.props, has = (n: string) => !!P.geo[n];
  for (const [n, h, x, z] of [['crate', house('keep'), 3.9, 1.6], ['barrel', house('keep'), 3.8, 0.4], ['barrel', smithy, 3.9, 0.6]] as const) {
    if (!has(n)) continue;
    const [x1, z1] = at(h, x, z); D.put(P, n, place(x1, heightAt(x1, z1), z1, r() * 6)); block(x1, z1, 0.5);
  }

  if (has('crate')) D.put(P, 'crate', place(TROUGH.x, heightAt(TROUGH.x, TROUGH.z), TROUGH.z, TROUGH.ry, [0.72, TROUGH.h / 0.94, 0.46])); // squat enough to knead on
  for (const x of [-0.18, 0.18]) block(...at(TROUGH, x, 0), 0.26, true);

  // --- the cliff the town stands on
  D.skirt((x, z) => pathDist(x, z) < 1.4);
  yield;
  D.terrace();
  yield;
  root.add(D.build([market, town]));
  return root;
}

/** For the smith's hand. */
export const hammer = () => waking!.hammer;

const turned = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Doors open, stalls uncover and forgotten things are picked up as the light comes past. */
export function wake(v: Village | null) {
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
}
