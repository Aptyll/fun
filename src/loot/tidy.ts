import type { Stats } from '../game/stats';
import { RARITY } from '../world/combatfx';
import { compare } from './compare';
import type { Gear } from './gear';
import { SLOTS, slotOf, type Item } from './items';

// Keeping the bag in order: sorting it, and picking out what is no longer needed.

export type Order = 'best' | 'place';
export const ORDERS: Record<Order, string> = { best: 'best first', place: 'by kind' };

const RANK = { better: 0, trade: 1, same: 2, worse: 3 };

/** The bag in the given order. Best first puts what would make the hero stronger at the front. */
export function sorted({ bag, worn }: Gear, stats: Stats, order: Order): Item[] {
  const seen = new Map(bag.map((i) => { const c = compare(i, worn, stats); return [i, { rank: RANK[c.verdict], gain: c.gain, place: SLOTS.indexOf(slotOf(i)) }]; }));
  return [...bag].sort((a, b) => { const x = seen.get(a)!, y = seen.get(b)!; return (order === 'place' ? x.place - y.place : 0) || x.rank - y.rank || y.gain - x.gain; });
}

/** Good items ask before they are melted. */
export const precious = (i: Item) => RARITY[i.rarity].tier >= 2;

/** What nobody would miss: no better than what is worn, no power, and nothing precious or strengthened. */
export const spare = ({ bag, worn }: Gear, stats: Stats): Item[] => bag.filter((i) => !precious(i) && !i.power && !i.temper && ['worse', 'same'].includes(compare(i, worn, stats).verdict));
