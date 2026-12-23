import * as THREE from 'three';
import type { TracePlan } from '../../lore/traces';
import type { Assets, Kit } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, heightAt, type P2, smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';
import { instanced, place, type Placement } from '../../world/scatter';

/**
 * What people left behind on the Amber Cliffs. Three still scenes, four things to read among them (src/lore/pages.ts), and a board by the shelter that says nothing:
 * a house south of the pillars where nobody sat down to supper, what the forty were carrying when the gate stayed shut,
 * and the chair by the first lamp where the keeper sat up. Nothing here stands on a road or in a fight.
 */
const HOUSE = { x: -35.7, z: 17.0, ry: 0.05 };
/** From the middle of the house's front wall: to the right, up, and out into the yard. */
const yard = (dx: number, dz: number): P2 => [HOUSE.x + dx * Math.cos(HOUSE.ry) + dz * Math.sin(HOUSE.ry), HOUSE.z + dz * Math.cos(HOUSE.ry) - dx * Math.sin(HOUSE.ry)];
const TABLE = yard(0.75, 2.75), LINE = yard(4.9, 1.0), WALL = 0.95, SILL = 0.96, TOP = 0.75;
const CHAIR: P2 = [2.2, -4.9], CRATE: P2 = [3.1, -4.75], STONE: P2 = [-28.4, -19.4], BOARD: P2 = [-28.7, 26.3];
/** The line before the gate: first comes who stood closest to it. They had been picking apples up here all day. The duck looks at the gate. */
const QUEUE: [model: string, x: number, z: number, ry: number, s?: number][] = [
  ['sack2', -44.1, 10.0, 0.4, 1.3], ['apples', -43.2, 9.75, 1.0, 1.2], ['sack1', -42.4, 9.4, 2.0, 1.4], ['basket', -41.6, 9.15, 0.5, 1.3], ['apples', -40.85, 8.7, 4.0, 1.25],
  ['sack0', -42.9, 10.6, 5.1, 1.1], ['apples', -41.95, 10.15, 2.2, 1.1], ['sack1', -40.9, 9.65, 0.7, 1.2],
  ['cart', -39.3, 8.35, 1.95, 1.15], ['sack0', -37.7, 7.5, 1.0, 1.15], ['duck', -43.5, 8.55, -1.5, 1.7], ['letter', -42.5, 8.4, 0.3, 1.3],
];
/** Where somebody put down a basket on the way home and never came back for it. */
const DROPPED: typeof QUEUE = [['apples', -6.3, -1.5, 0.6, 1.2], ['fallen', -6.0, -0.8, 0.4, 1.2], ['apples', -17.6, 2.0, 2.1, 1.2], ['apples', -27.4, 2.4, 1.2, 1.2], ['basket', -26.7, 2.0, 0.2, 1.2], ['fallen', -27.2, 3.1, 2.6, 1.2]];
const LEFT = [...QUEUE, ...DROPPED];
/** Baskets on the cart, from its middle. */
const LOAD: [x: number, z: number, ry: number][] = [[-0.23, -0.44, 0.3], [0.24, -0.42, 2.3], [-0.22, 0.08, 4.4], [0.23, 0.1, 1.2]];

/** Trodden ground, from 0 to 1: the yard, the way to it from the road, and small clearings round the rest. */
const WAY: P2[] = [[-38.4, 9.0], [-39.6, 12.4], [-39.6, 16.4], [-38.4, 18.8], TABLE];
export function kept(x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < WAY.length; i++) { const [a, b] = [WAY[i - 1], WAY[i]], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); }
  const round = ([a, b]: P2, r: number) => smooth(r, r * 0.55, Math.hypot(x - a, z - b)), [hx, hz] = [x - HOUSE.x, z - HOUSE.z];
  return Math.max(smooth(1.0, 0.4, d) * 0.9, round(TABLE, 2.7), round(LINE, 1.3) * 0.7, Math.abs(hx) < 2.9 && hz > -3.5 && hz < 0.8 ? 1 : 0, round([2.5, -4.6], 1.6), round(STONE, 1.5), ...LEFT.map(([, a, b]) => round([a, b], 0.95)));
}
export const TRACE_POOLS: SunPool[] = [[...yard(0.2, 2.6), 3.6, 0.98], [-39.6, 13.4, 2.4, 0.8], [-41.4, 9.7, 2.8, 0.9], [2.5, -4.6, 1.9, 0.9], [STONE[0], STONE[1] + 0.3, 2.0, 0.95]];

let K: Kit; // kept from the build, for what `settle` adds
const on = (x: number, z: number, up = 0) => heightAt(x, z) + up;
const group = (list: [model: string, m: THREE.Matrix4][]) => {
  const root = new THREE.Group(), by: Record<string, Placement[]> = {};
  for (const [n, m] of list) (by[n] ??= []).push({ m });
  for (const [n, p] of Object.entries(by)) root.add(instanced(K.geo[n], K.mat, p));
  return root;
};

/** What stays the same whoever is home. */
export function buildTraces(A: Assets): THREE.Group {
  K = A.own.traces;
  const D = new Dresser(A, 5150), { x, z, ry } = HOUSE, put = (n: string, [a, b]: P2, turn = 0, s = 1, up = -0.02) => D.put(K, n, place(a, on(a, b, up), b, turn, s));
  const foot = Math.min(...[[-2.4, 0], [2.4, 0], [-2.4, -3], [2.4, -3]].map(([a, b]) => on(...yard(a, b)))) + 0.05;
  D.put(K, 'house', place(x, foot, z, ry));
  for (let dx = -2.4; dx <= 2.41; dx += 0.6) for (const dz of [-0.3, -1.6, -3.0]) block(...yard(dx, dz), 0.45);
  block(...yard(2.35, 0.5), 0.36);
  D.put(K, 'picture', place(...(([a, b]) => [a, foot + 1.02, b] as const)(yard(-2.12, 0.16)), ry, 1.05));
  put('table', TABLE, ry); for (const k of [-0.95, 0, 0.95]) block(TABLE[0] + k, TABLE[1], 0.5);
  put('rag', LINE, ry + 0.25, 0.9); for (const s of [-1, 1]) block(LINE[0] + s * 1.98 * Math.cos(ry + 0.25), LINE[1] - s * 1.98 * Math.sin(ry + 0.25), 0.12);
  put('chair', CHAIR, 0.35); block(...CHAIR, 0.38);
  put('crate', CRATE, -0.25); block(...CRATE, 0.38);
  D.put(K, 'diary', place(CHAIR[0] + 0.02, on(...CHAIR, 0.53), CHAIR[1] + 0.03, 0.55));
  put('hook', [1.35, -5.3], -0.5); block(1.35, -5.3, 0.12);
  put('firststone', STONE, 0.12, 1.1, -0.06); block(...STONE, 0.65);
  D.put(K, 'heights', place(BOARD[0], on(...BOARD, 0.02), BOARD[1], 0.06)); block(...BOARD, 0.2);
  return D.build();
}

export const TRACES: TracePlan = {
  finds: [
    { page: 'autumn/diary', at: [CHAIR[0], CHAIR[1] + 0.05], height: 0.68, label: 'Read the diary' },
    { page: 'autumn/drawing', at: yard(-2.1, 0.3), height: 1.25, label: 'Look at the drawing' },
    { page: 'autumn/letter', at: [-42.5, 8.4], height: 0.15, label: 'Read the letter' },
    { page: 'autumn/stone', at: [STONE[0], STONE[1] + 0.3], height: 1.05, label: 'Read the stone', reach: 2.2 },
  ],
  settle(home) {
    const [tx, tz] = TABLE, y = on(tx, tz, -0.02), ry = HOUSE.ry, [wx, wz] = yard(WALL, 0.24), foot = Math.min(...[[-2.4, 0], [2.4, 0], [-2.4, -3], [2.4, -3]].map(([a, b]) => on(...yard(a, b)))) + 0.05;
    const niche = place(STONE[0], on(...STONE, 0.89), STONE[1] - 0.02, 0.6);
    const sit = (dx: number, dz: number, turn: number, n = 'stool', tip = 0): [string, THREE.Matrix4] => { const a = tx + dx, b = tz + dz; return [n, place(a, on(a, b, tip ? 0.17 : -0.01), b, turn, 1, tip)]; };
    if (home) return {
      solid: group([['cleared', place(tx, y, tz, ry)], ['candle_lit', place(wx, foot + SILL, wz, 0.4)], ['candle_lit', niche], sit(0, -0.78, ry, 'bench'), sit(0.05, 0.78, ry, 'bench'), sit(1.65, 0.1, 0.3)]),
      candles: [[tx, TOP + 0.3, tz], [wx, foot - on(wx, wz) + SILL + 0.33, wz], [STONE[0], 1.25, STONE[1] - 0.02]],
    };
    const queue = LEFT.map(([n, a, b, turn, s = 1]): [string, THREE.Matrix4] => [n, place(a, on(a, b, -0.01), b, turn, s)]), [, cart] = queue.find(([n]) => n === 'cart')!;
    const loaded = LOAD.map(([a, b, turn]): [string, THREE.Matrix4] => ['apples', cart.clone().multiply(place(a, 0.55, b, turn, 0.84))]);
    return {
      // nobody sat down: one bench pushed back, a stool knocked over in the hurry
      solid: group([['supper', place(tx, y, tz, ry)], ['candle', place(wx, foot + SILL, wz, 0.4)], ['candle', niche], sit(0.1, -0.78, ry, 'bench'), sit(-0.25, 1.25, ry + 0.35, 'bench'), sit(1.75, 0.55, 0.9, 'stool', 1.5), ...queue, ...loaded]),
      stops: LEFT.filter(([n]) => !['duck', 'letter', 'fallen'].includes(n)).map(([n, a, b]) => ({ x: a, z: b, r: n === 'cart' ? 0.85 : 0.34 })),
    };
  },
};
