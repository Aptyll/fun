import type { Rarity } from '../world/combatfx';
import type { Gear, Stock } from './gear';
import { makeItem, type Item, type Slot } from './items';

// What the trader in town sells. Everything is shown before it is bought, nothing is left to luck, and nothing is as good as the best finds.

/** In embers. Five times what the item melts for, so buying to melt never pays. */
export const PRICE: Partial<Record<Rarity, number>> = { common: 5, magic: 15, rare: 40 };
export const priceOf = (i: Item) => PRICE[i.rarity] ?? 100;

const SHELF: [Slot, Rarity][] = [['blade', 'rare'], ['cloak', 'rare'], ['mail', 'rare'], ['keepsake', 'rare'], ['blade', 'magic'], ['keepsake', 'magic']];
/** Foes beaten, or levels of finds gained, before new goods are out. */
const BUSY = 40, BETTER = 2;

/** The goods of today: one good thing for every place, at the level of the hero's own finds. */
export function goods(gear: Gear, r: () => number = Math.random): Stock {
  const old = gear.stock;
  if (old && old.beaten < BUSY && gear.reach < old.reach + BETTER) return old;
  gear.stock = { items: SHELF.map(([slot, rarity]) => makeItem(gear.reach, rarity, slot, r)), beaten: 0, reach: gear.reach };
  gear.changed();
  return gear.stock;
}
