import * as THREE from 'three';
import type { Assets, Kit } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, rimDist as edgeDist, heightAt, pathDist, TELEPORTER } from '../../world/layout';
import { shelfHead } from './shelfplan';
import { place } from '../../world/scatter';
import { at, BRIDGE, GATE, WHEEL, BRINKS, FOUNTAIN, inCourt, LAMPS, LOWER, MILLSTONES, POOLS, RUNS, STAIRS, TURN, UPPER, URNS, uv } from './plan';

/** Everything hard: cliff rim, terrace walls, stairs, pool rims, aqueducts and garden pieces. */
export function buildProps(A: Assets): THREE.Group {
  const D = new Dresser(A, 4711), { r } = D, G = A.own.garden, W = A.own.waterworks, M = A.machines, [tx, tz] = TELEPORTER;
  /** Stands a model at garden coordinates. */
  const set = (k: Kit, n: string, u: number, v: number, y: number, turn = 0, s: number | [number, number, number] = 1, tint = 1) => { const [x, z] = at(u, v); D.put(k, n, place(x, y, z, TURN + turn, s), (0.9 + r() * 0.16) * tint); };
  const stop = (u: number, v: number, rad: number, low = false) => { const [x, z] = at(u, v); block(x, z, rad, low); };
  const dry = (u: number, v: number) => { const [x, z] = at(u, v); return edgeDist(x, z) > 0.2; };

  D.skirt((x, z) => { const [u, v] = uv(x, z); return BRINKS.some((b) => Math.abs(u - b.u) < b.w * 0.5 + 0.9 && Math.abs(v - b.v) < 3); }, (x, z) => shelfHead(x, z) > 0.3);
  const ty = D.terrace();
  D.put(M, 'rail', place(tx - 4.2, ty - 0.05, tz - 3.4, 1.9, 1.15)); D.put(M, 'rail', place(tx - 2.0, ty - 0.05, tz - 4.1, 1.6, 1.1));
  D.put(M, 'handles', place(tx + 0.6, ty - 0.4, tz + 4.2, 0.5, 1.2));

  // --- terrace walls, with balustrades along the lower ones where people would stand
  for (const w of RUNS) {
    const along = w.a[1] === w.b[1], L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), n = Math.max(1, Math.round(L / 2.4)), step = L / n;
    const turn = w.face === 'v' ? 0 : w.face === '+u' ? Math.PI / 2 : -Math.PI / 2;
    const open = (c: number) => w.gaps?.some(([p, q]) => c > p - 0.3 && c < q + 0.3);
    const spills = (w.spills ?? []).map((s) => Math.round((s - w.a[0]) / step - 0.5));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, u = w.a[0] + (w.b[0] - w.a[0]) * t, v = w.a[1] + (w.b[1] - w.a[1]) * t;
      const gap = w.gaps?.find(([p, q]) => (along ? u : v) > p - 1.1 && (along ? u : v) < q + 1.1);
      if (!dry(u, v)) continue;
      if (open(along ? u : v) && gap) continue;
      const spilling = spills.includes(i);
      if (spilling) { const s = w.spills![spills.indexOf(i)]; set(G, 'ret_spill', s, v, w.top, turn, [1.05, 1, 1]); } else set(G, D.pick('ret', 3), u, v, w.top, turn, [step / 2.4, 1, 1]);
      for (let q = -1; q <= 1; q++) { const o = (q * step) / 3; stop(u + (along ? o : 0), v + (along ? 0 : o), 0.55); }
      const lean = r();
      if (!spilling && w.top === 0 && along && lean < 0.72) set(G, lean < 0.5 ? 'balus0' : 'balus1', u, v, w.top + 0.13, turn, [step / 2.4, 1, 1]);
    }
    for (const e of [w.a, w.b]) if (dry(...e)) set(G, 'post', e[0], e[1], w.top, turn);
    for (const g of w.gaps ?? []) for (const e of g) { set(G, 'post', e, w.a[1] - 0.1, w.top, turn); stop(e, w.a[1], 0.6); }
  }
  for (const s of STAIRS) {
    set(G, 'stairs', s.u, s.v + 1.0, s.low, 0, [1, s.rise / 1.3, 1]);
    for (const e of [-2.05, 2.05]) for (const v of [0.4, 1.1, 1.8, 2.4]) stop(s.u + e, s.v + v, 0.3);
  }

  for (const u of [-52.7, -53.4, -54.1, -54.8]) stop(u, 9, 0.55), stop(u, -9.5, 0.55); // no stepping down where a wall meets the cliff

  // --- stone rims round the built pools; gone in places
  for (const p of POOLS) {
    if (!p.built) continue;
    const run = (a: number, b: number, fix: number, alongU: boolean) => {
      const n = Math.round((b - a) / 1.6), st = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const c = a + (i + 0.5) * st, u = alongU ? c : fix, v = alongU ? fix : c;
        if (Math.abs(u - BRIDGE.u) < 3.4 && Math.abs(v - BRIDGE.v) < 2.3) continue;
        if (r() < 0.06) { set(A.stone, D.pick('block', 5), u + r() * 0.4, v + 0.4, p.y - 0.5, r() * 6, 0.6); continue; }
        set(G, D.pick('rim', 3), u, v, p.y + r() * 0.03, (alongU ? 0 : Math.PI / 2) + (r() - 0.5) * 0.03, [st / 1.6, 1, 1]);
      }
    };
    const [u0, u1] = p.u, [v0, v1] = p.v, o = 0.12;
    run(u0, u1, v1 - o, true); run(v0, v1, u0 + o, false); run(v0, v1, u1 - o, false);
    if (v0 > -7.2) run(u0, u1, v0 + o, true);
    for (const u of [u0 + o, u1 - o]) if (Math.abs(p.v[1] - 6.6) > 0.1 && u0 > -40) set(G, 'urn', u, v1 - o, p.y + 0.12, 0, 0.95), stop(u, v1 - o, 0.4);
  }

  // --- the aqueduct: strides in from the far crags over the drop and breaks off above the canal
  const BAY = 5.2, end = -8.8;
  set(G, 'aq_end', -20, end, UPPER, -Math.PI / 2);
  for (let i = 1; i <= 7; i++) {
    const v = end - BAY * i;
    set(G, i % 3 === 2 ? 'aq_bay1' : 'aq_bay0', -20, v, UPPER, -Math.PI / 2);
    const foot = v - BAY / 2;
    if (dry(-20, foot)) stop(-20, foot, 0.95);
    else for (let k = 0; k < 4; k++) set(G, 'aq_leg', -20, foot, UPPER + 0.4 - k * 8.6, (k % 2) * Math.PI, 1 + k * 0.08);
  }
  stop(-20, end - BAY / 2, 0.95);
  // an older line across the west end, mostly fallen
  for (const [n, u, v, turn] of [['aq_bay1', -47.4, -13.4, 0.0], ['aq_end', -42.2, -13.4, 0.0], ['aq_stump', -36.6, -16.4, 0.4], ['aq_stump', -52.4, -13.0, 0.2]] as const) { set(G, n, u, v, UPPER, turn); stop(u - (n.startsWith('aq_b') || n === 'aq_end' ? 2.6 : 0), v, 0.95); }
  set(W, 'ruin_arch', -0.4, 12.9, LOWER - 0.1, Math.PI + 0.1); stop(2.2, 12.7, 1.0); stop(-1.7, 13.4, 0.6); stop(-2.7, 12.3, 0.5);
  set(W, 'ruin_ring', -5.6, 15.4, LOWER - 0.25, 0.5); stop(-5.8, 14.6, 0.9); stop(-4.6, 15.3, 0.7);

  // --- centrepieces
  set(W, 'wheel_frame', WHEEL.u, WHEEL.v, 0);
  for (const s of [-2.42, 2.42]) for (const q of [-1.1, 0, 1.1]) stop(WHEEL.u + s, WHEEL.v + q, 0.6);
  stop(WHEEL.u + 3.3, WHEEL.v + 0.2, 0.7);
  for (let k = -3; k <= 3; k++) stop(WHEEL.u + k * 0.35, WHEEL.v + 2.3, 0.4), stop(WHEEL.u, WHEEL.v + k * 0.8, 1.1); // no wading under it
  set(W, 'moon_gate', GATE.u, GATE.v, UPPER);
  for (const s of [-1, 1]) for (const q of [2.6, 3.4, 4.0]) stop(GATE.u + s * q, GATE.v, 0.6);
  set(G, 'bridge', BRIDGE.u, BRIDGE.v, 0);
  for (let k = -3; k <= 3; k++) for (const s of [-1.75, 1.75]) stop(BRIDGE.u + k * 1.05, BRIDGE.v + s, 0.42, true);
  D.put(G, 'fountain', place(FOUNTAIN[0], heightAt(...FOUNTAIN) + 0.04, FOUNTAIN[1], TURN)); block(...FOUNTAIN, 2.75);
  set(G, 'pergola', -11.2, -14.9, UPPER, Math.PI / 2 - 0.12);
  for (const [du, dv] of [[-1.5, -1.95], [1.5, -1.95], [-1.5, 1.95], [1.5, 1.95]]) stop(-11.2 + du, -14.9 + dv, 0.3);
  for (const [u, v] of URNS) { set(G, 'urn', u, v, 0, 0, 1.15); stop(u, v, 0.45); }
  // stones to cross the drowned lawn
  for (let i = 0; i < 13; i++) set(G, D.pick('stepstone', 3), -12.4 + i * 1.05 + (r() - 0.5) * 0.4, 17.0 + Math.sin(i * 0.9) * 0.7 - i * 0.1, LOWER - 0.10 + r() * 0.03, r() * 6, 0.9 + r() * 0.3, 0.55 + r() * 0.2);
  for (let i = 0; i < 7; i++) set(G, D.pick('stepstone', 3), -3.6 + Math.sin(i * 1.3) * 0.35, 8.9 + i * 1.12, LOWER - 0.08, r() * 6, 0.9 + r() * 0.3, 0.55 + r() * 0.2);

  for (const [i, s] of MILLSTONES.entries()) set(A.own.millstone, 'millstone', s.u, s.v, s.h, i * 1.9);

  // --- fallen stone, thickest near old walls
  for (let i = 0; i < 230; i++) {
    const u = -54 + r() * 62, v = -19 + r() * 39, [x, z] = at(u, v), p = pathDist(x, z);
    if (edgeDist(x, z) < 0.8 || BRINKS.some((b) => Math.hypot(u - b.u, v - b.v) < 4) || p < 0.25 || r() > 0.55 / (1 + p * 0.35) || (Math.abs(u - BRIDGE.u) < 4 && Math.abs(v) < 2.4) || STAIRS.some((s) => Math.hypot(u - s.u, v - s.v) < 3.2)) continue;
    const big = r() < 0.16, s = big ? 0.75 + r() * 0.45 : 0.3 + r() * 0.35;
    const what = r() < 0.55 ? D.pick('block', 5) : D.pick('rock', 5), turn = r() * 6.28;
    if (!inCourt(u, v, 0.6) && shelfHead(x, z) < 0.2) D.ruin(what, x, z, turn, s, -0.2 * s, big ? 0.65 : 0);
  }
  for (const l of LAMPS) D.machine('lamp', l[0], l[1], l[2], 1.05, -0.05, 0.45);
  D.machine('pod', ...at(-24.4, 4.8), 0.4, 1.1, -0.05, 1.2);
  return D.build();
}

/** The wheel itself, which turns: everything else on this map stands still. */
export function buildWheel(A: Assets): THREE.Mesh {
  const { geo, mat } = A.own.waterworks, m = new THREE.Mesh(geo.wheel, mat), [x, z] = at(WHEEL.u, WHEEL.v);
  m.position.set(x, WHEEL.axle, z);
  m.rotation.set(0.1, TURN, 0, 'YXZ');
  m.castShadow = m.receiveShadow = true;
  return m;
}
