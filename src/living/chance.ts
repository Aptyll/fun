import type { Living } from './state';

const text = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
const known = new Map<string, number>();

/**
 * A chance from 0 to 1 that depends only on the world, the day, the matter and whom it concerns. It is not drawn from a running sequence,
 * so one small change never reshuffles luck everywhere else: whatever turns out differently does so because of that change.
 */
export function chance(w: Living, matter: string, a = 0, b = 0) {
  let m = known.get(matter);
  if (m === undefined) known.set(matter, m = text(matter));
  let h = Math.imul(w.seed ^ m, 0x9e3779b1) ^ Math.imul(w.day + 1, 0x85ebca6b) ^ Math.imul(a + 7, 0xc2b2ae35) ^ Math.imul(b + 13, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
