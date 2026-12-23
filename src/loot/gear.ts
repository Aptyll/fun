import { read, write } from '../game/save';
import type { Stats } from '../game/stats';
import { bonus, KINDS, MAX_TEMPER, meltValue, revive, SLOTS, slotOf, temperCost, type Item, type Slot } from './items';
import { ORDERS, sorted, type Order } from './tidy';

export const BAG = 18;

/** What the hero wears and carries, kept in this browser between visits. Changes reach the hero's stats at once. */
export class Gear {
  worn: Partial<Record<Slot, Item>> = {};
  bag: Item[] = [];
  /** From melted gear; spent to strengthen what is worn. */
  embers = 0;
  /** Luck that builds up: foes beaten since something dropped, and drops since a rare one. */
  sinceDrop = 0; sinceRare = 0;
  /** Items picked up and not looked at yet. */
  readonly fresh = new Set<string>();
  /** True once the gear screen has been opened, so the hint about it can stop. */
  known = false;
  /** How the player likes the bag sorted. */
  order: Order = 'best';
  private watchers: (() => void)[] = [];

  /** `keep` false plays without reading or changing what is stored. */
  constructor(private stats: Stats, private keep = true) { if (keep) this.load(); this.changed(false); }

  watch(run: () => void) { this.watchers.push(run); }

  /** Takes an item in: worn at once if that place is empty, otherwise into the bag. Tells what happened. */
  take(item: Item): 'worn' | 'bag' | 'full' {
    const slot = slotOf(item);
    if (!this.worn[slot]) { this.worn[slot] = item; this.changed(); return 'worn'; }
    if (this.bag.length >= BAG) return 'full';
    this.bag.push(item);
    this.fresh.add(item.id);
    this.changed();
    return 'bag';
  }

  /** Wears an item from the bag; what was worn goes back to the same place in it. */
  wear(item: Item) {
    const at = this.bag.indexOf(item), slot = slotOf(item), old = this.worn[slot];
    if (at < 0) return;
    if (old) this.bag[at] = old; else this.bag.splice(at, 1);
    this.worn[slot] = item;
    this.fresh.delete(item.id);
    this.changed();
  }

  /** Turns items from the bag into embers. */
  melt(...items: Item[]) {
    const gone = items.filter((i) => this.bag.includes(i));
    if (!gone.length) return;
    this.bag = this.bag.filter((i) => !gone.includes(i));
    gone.forEach((i) => this.fresh.delete(i.id));
    this.gain(gone.reduce((n, i) => n + meltValue(i), 0));
  }

  /** Puts the bag in the order chosen on the gear screen. */
  sort(order = this.order) {
    this.order = order;
    this.bag = sorted(this, this.stats, order);
    this.changed();
  }

  gain(embers: number) { this.embers += embers; this.changed(); }

  canTemper(item: Item) { return item.temper < MAX_TEMPER && this.embers >= temperCost(item); }
  /** Strengthens a worn item: its numbers rise by a tenth each time. Always works. */
  temper(item: Item) {
    if (this.worn[slotOf(item)] !== item || !this.canTemper(item)) return false;
    this.embers -= temperCost(item);
    item.temper++;
    this.changed();
    return true;
  }

  /** Back to nothing, for a new game. */
  reset() {
    this.worn = {}; this.bag = []; this.embers = this.sinceDrop = this.sinceRare = 0; this.known = false;
    this.fresh.clear();
    this.changed();
  }

  /** Applies and stores the current state. Call after changing the public fields directly. */
  changed(store = true) {
    for (const s of SLOTS) { const i = this.worn[s]; this.stats.set(`gear.${s}`, i && bonus(i)); }
    if (store) this.save();
    this.watchers.forEach((w) => w());
  }

  save() {
    const { worn, bag, embers, sinceDrop, sinceRare, known, order } = this;
    if (this.keep) write('gear', { version: 1, worn, bag, embers, sinceDrop, sinceRare, known, order });
  }

  private load() {
    const o = read('gear') as Record<string, unknown> | null, count = (n: unknown) => Math.max(0, Math.floor(Number(n)) || 0);
    if (!o || typeof o !== 'object') return;
    for (const s of SLOTS) { const i = revive((o.worn as Record<string, unknown> | undefined)?.[s]); if (i && KINDS[i.kind].slot === s) this.worn[s] = i; }
    this.bag = (Array.isArray(o.bag) ? o.bag : []).map(revive).filter((i): i is Item => !!i).slice(0, BAG);
    this.embers = count(o.embers); this.sinceDrop = count(o.sinceDrop); this.sinceRare = count(o.sinceRare); this.known = o.known === true;
    if (typeof o.order === 'string' && Object.hasOwn(ORDERS, o.order)) this.order = o.order as Order;
  }
}
