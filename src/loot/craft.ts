import type { Stat } from '../game/stats';
import { bonusesFor, liftWorks, type Item } from './items';

// Reworking a worn item with embers: swapping one of its bonuses for another, or bringing it up to the level of newer finds.
// The player always sees the result before paying. Nothing here is left to chance, and a swapped bonus is exactly as good as the one it replaces.

export interface Rework { what: 'bonus' | 'level'; cost: number; /** The item as it would be. */ after: Item; /** For a bonus: which one goes, and what comes. */ at?: number; stat?: Stat }

const SWAP: Record<Item['rarity'], number> = { common: 0, magic: 6, rare: 12, legendary: 20 };
const PER_LEVEL = 10; // for a favourite: a new find should usually be the cheaper way up

/** Everything that can be done to an item. `reach` is the highest level of anything the player has found. */
export function reworks(item: Item, reach: number): Rework[] {
  const level: Rework[] = reach > item.level && liftWorks(item) ? [{ what: 'level', cost: (reach - item.level) * PER_LEVEL, after: { ...item, level: reach } }] : [];
  return [...level, ...item.extra.flatMap(([, roll], at) => bonusesFor(item).map((stat): Rework => ({
    what: 'bonus', cost: SWAP[item.rarity], at, stat, after: { ...item, extra: item.extra.map((e, n) => (n === at ? [stat, roll] : e)) },
  })))];
}
