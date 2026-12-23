import { read, whenLeaving, write } from '../game/save';
import type { Stats } from '../game/stats';
import { bonus, MAX_TEMPER, meltValue, revive, SLOTS, slotOf, temperCost, type Item, type Slot } from './items';
import type { Rework } from './craft';
import { setBonus } from './sets';
import { ORDERS, sorted, type Order } from './tidy';

export const BAG = 18;
/** Room for gear kept in town. */
export const STORE = 48;

/** What a trader has out, and foes beaten since it was put there. New goods come when the hero has been busy or has found better things. */
export interface Stock { items: Item[]; beaten: number; reach: number }

/** What the hero wears and carries, kept in this browser between visits. Changes reach the hero's stats at once. */
export class Gear {
  worn: Partial<Record<Slot, Item>> = {};
  bag: Item[] = [];
  /** Left with the storekeeper. */
  stored: Item[] = [];
  /** The trader's goods. Kept, so that coming back does not change them. */
  stock: Stock | null = null;
  /** Dropped or promised, and not picked up yet. Stored too, so closing the game never costs a find. */
  ground: Item[] = [];
  /** Items this version does not know or has no room for. Kept for a visit that does. */
  private aside: unknown[] = [];
  /** From melted gear; spent to strengthen what is worn. */
  embers = 0;
  /** Highest level of anything found so far. Older gear can be raised to it. */
  reach = 1;
  /** Times each place was strengthened. It stays when what is worn there changes, so a new find never starts behind. */
  steps: Record<Slot, number> = { blade: 0, cloak: 0, mail: 0, keepsake: 0 };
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
  constructor(private stats: Stats, private keep = true) {
    if (keep) {
      const nothing = this.text();
      this.load();
      whenLeaving(() => { if (this.text() !== nothing) this.save(); }); // looking at the title is not a game begun
    }
    this.changed(false);
  }

  watch(run: () => void) { this.watchers.push(run); }

  /** Takes an item in: worn at once if that place is empty, otherwise into the bag. Tells what happened. */
  take(item: Item): 'worn' | 'bag' | 'full' {
    const slot = slotOf(item);
    if (this.worn[slot] && this.bag.length >= BAG) return 'full';
    this.reach = Math.max(this.reach, item.level);
    this.ground = this.ground.filter((i) => i !== item);
    if (!this.worn[slot]) { this.worn[slot] = item; this.changed(); return 'worn'; }
    this.bag.push(item);
    this.fresh.add(item.id);
    this.changed();
    return 'bag';
  }

  /** Something now lies on the ground, or is about to. */
  lay(item: Item) { if (!this.ground.includes(item)) { this.ground.push(item); this.save(); } }
  /** It is gone from there. */
  lift(item: Item) { if (this.ground.includes(item)) { this.ground = this.ground.filter((i) => i !== item); this.save(); } }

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

  /** Leaves items from the bag in town, as many as there is room for. Tells how many. */
  stow(...items: Item[]) {
    const go = items.filter((i) => this.bag.includes(i)).slice(0, STORE - this.stored.length);
    if (!go.length) return 0;
    this.bag = this.bag.filter((i) => !go.includes(i));
    this.stored.push(...go);
    go.forEach((i) => this.fresh.delete(i.id));
    this.changed();
    return go.length;
  }

  /** Takes a kept item back into the bag. */
  fetch(item: Item) {
    if (!this.stored.includes(item) || this.bag.length >= BAG) return false;
    this.stored = this.stored.filter((i) => i !== item);
    this.bag.push(item);
    this.changed();
    return true;
  }

  /** Pays for an item and puts it in the bag. `from` is the list it leaves, in the same breath, so no moment has it twice. */
  buy(item: Item, price: number, from: Item[]) {
    const at = from.indexOf(item);
    if (at < 0 || this.embers < price || this.bag.length >= BAG) return false;
    from.splice(at, 1);
    this.embers -= price;
    this.reach = Math.max(this.reach, item.level);
    this.bag.push(item);
    this.fresh.add(item.id);
    this.changed();
    return true;
  }

  /** Puts the bag in the order chosen on the gear screen. */
  sort(order = this.order) {
    this.order = order;
    this.bag = sorted(this, this.stats, order);
    this.changed();
  }

  gain(embers: number) { this.embers += embers; this.changed(); }

  canTemper(item: Item) { return item.temper < MAX_TEMPER && this.embers >= temperCost(item); }
  /** Strengthens the place of a worn item: numbers there rise by a tenth each time, for whatever is worn. Always works. */
  temper(item: Item) {
    if (this.worn[slotOf(item)] !== item || !this.canTemper(item)) return false;
    this.embers -= temperCost(item);
    this.steps[slotOf(item)]++;
    this.changed();
    return true;
  }

  /** Changes a worn item as the player chose from `reworks` in craft.ts. */
  rework(item: Item, { cost, after }: Rework) {
    if (this.worn[slotOf(item)] !== item || this.embers < cost) return false;
    this.embers -= cost;
    Object.assign(item, { extra: after.extra, level: after.level });
    this.changed();
    return true;
  }

  /** Back to nothing, for a new game. */
  reset() {
    this.worn = {}; this.bag = []; this.stored = []; this.stock = null; this.ground = []; this.aside = []; this.embers = this.sinceDrop = this.sinceRare = 0; this.reach = 1; this.known = false;
    for (const s of SLOTS) this.steps[s] = 0;
    this.fresh.clear();
    this.changed();
  }

  /** Applies and stores the current state. Call after changing the public fields directly. */
  changed(store = true) {
    for (const i of [...Object.values(this.worn), ...this.bag, ...this.stored, ...(this.stock?.items ?? [])]) i.temper = this.steps[slotOf(i)];
    for (const s of SLOTS) { const i = this.worn[s]; this.stats.set(`gear.${s}`, i && bonus(i)); }
    this.stats.set('gear.sets', setBonus(this.worn));
    if (store) this.save();
    this.watchers.forEach((w) => w());
  }

  save() { if (this.keep) write('gear', this.state()); }

  private state() {
    const { worn, bag, stored, stock, ground, aside, embers, steps, reach, sinceDrop, sinceRare, known, order } = this;
    return { version: 1, worn, bag, stored, stock, ground, aside, embers, steps, reach, sinceDrop, sinceRare, known, order };
  }
  private text() { return JSON.stringify(this.state()); }

  private load() {
    const o = read('gear', [(o) => o]) as Record<string, unknown> | null, count = (n: unknown) => Math.max(0, Math.floor(Number(n)) || 0);
    if (!o || Array.isArray(o)) return;
    const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []), ids = new Set<string>();
    /** Each item once, wherever it is listed. What makes no sense here is set aside if it could be an item at all. */
    const known = (x: unknown): Item | null => {
      const id = (x as Item | null)?.id, i = revive(x);
      if (typeof id !== 'string' || ids.has(id)) return null;
      ids.add(id);
      if (!i) this.aside.push(x);
      return i;
    };
    const worn = (o.worn ?? {}) as Record<string, unknown>, loose: Item[] = [];
    for (const s of SLOTS) { const i = known(worn[s]); if (i && slotOf(i) === s) this.worn[s] = i; else if (i) loose.push(i); }
    const stow = (i: Item | null) => { if (i) (this.bag.length < BAG ? this.bag : this.aside).push(i); };
    list(o.bag).forEach((x) => stow(known(x)));
    loose.forEach(stow);
    list(o.stored).forEach((x) => { const i = known(x); if (i) (this.stored.length < STORE ? this.stored : this.aside).push(i); });
    list(o.aside).forEach((x) => stow(known(x)));
    this.ground = list(o.ground).map(known).filter((i): i is Item => !!i);
    const stock = o.stock as Partial<Stock> | null | undefined;
    if (stock && typeof stock === 'object') this.stock = { items: list(stock.items).map(revive).filter((i): i is Item => !!i && !ids.has(i.id)), beaten: count(stock.beaten), reach: count(stock.reach) };
    this.embers = count(o.embers); this.reach = Math.max(1, count(o.reach), ...[...Object.values(this.worn), ...this.bag, ...this.stored].map((i) => i.level)); // not stored before there was crafting
    const steps = o.steps as Record<string, unknown> | undefined;
    if (steps && typeof steps === 'object') for (const s of SLOTS) this.steps[s] = Math.min(MAX_TEMPER, count(steps[s]));
    else { // from when each item had steps of its own: the worn ones pass to their place, and embers spent on the rest come back
      for (const s of SLOTS) this.steps[s] = this.worn[s]?.temper ?? 0;
      this.embers += this.bag.reduce((n, i) => n + 2 * i.temper * (i.temper + 1), 0);
    }
    this.sinceDrop = count(o.sinceDrop); this.sinceRare = count(o.sinceRare); this.known = o.known === true;
    if (typeof o.order === 'string' && Object.hasOwn(ORDERS, o.order)) this.order = o.order as Order;
  }
}
