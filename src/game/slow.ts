import type { Fighter } from './combat';

// Several things can slow the same fighter at once: frost on a blade, a hold, deep snow. Each has a name here, the strongest counts, and none ends another's.

const reasons = new WeakMap<Fighter, Map<string, number>>();

/** Slows `f` for the reason named, by `share` (0 to 1, where 1 cannot take a step). 0 takes that reason back. */
export function slow(f: Fighter, why: string, share: number) {
  const all = reasons.get(f) ?? new Map<string, number>();
  if (share > 0) all.set(why, share); else all.delete(why);
  reasons.set(f, all);
  f.slowed = Math.max(0, ...all.values());
}

/** Seconds a hold keeps its target from taking a step, and how much slower it walks after that. Bosses and elites are only slowed. */
export const HOLD = { stop: 1.1, after: 0.45, elite: 0.5, boss: 0.25 };

/** Holds `f`, `age` seconds after it was caught. It can still strike whoever is next to it. The one place that knows what a hold does to whom. */
export function hold(f: Fighter, age: number) {
  const share = f.weight === Infinity ? HOLD.boss : (f as Fighter & { elite?: boolean }).elite ? HOLD.elite : age < HOLD.stop ? 1 : HOLD.after;
  slow(f, 'hold', share);
}
export const letGo = (f: Fighter) => slow(f, 'hold', 0);
