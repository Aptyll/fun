/** What gear and upgrades can change about a fighter. Values are totals, not percentages, unless noted. */
export interface StatTable {
  health: number;
  /** Damage of a plain sword blow; abilities multiply it. */
  damage: number;
  /** Blows cut by 100 / (100 + armour). */
  armour: number;
  /** 1 is normal; 1.2 swings 20% faster. */
  attackSpeed: number;
  moveSpeed: number;
  /** Chance from 0 to 1, and how much a critical blow multiplies damage. */
  critChance: number; critDamage: number;
  /** Health regained for each enemy beaten, and for each blow that lands. */
  healthOnKill: number; healthOnHit: number;
  /** 1 is normal; 1.2 makes abilities ready 20% sooner. */
  haste: number;
  /** 1 is normal; 1.2 reaches 20% further with every swing, slam and spin. */
  reach: number;
  /** Seconds between dodges. */
  dodgeWait: number;
}
export type Stat = keyof StatTable;
/** `add` is summed first, then the total is multiplied by 1 + the sum of `more` (0.1 is +10%), and last by every `times` (1.1 is 10% more).
 *  `times` is for the nature of a thing, such as a slow, heavy weapon: added up in `more`, it would count for less with every level. */
export interface Bonus { add?: Partial<StatTable>; more?: Partial<StatTable>; times?: Partial<StatTable> }

export const HERO_BASE: StatTable = {
  health: 100, damage: 12, armour: 0, attackSpeed: 1, moveSpeed: 1, critChance: 0.08, critDamage: 1.8, healthOnKill: 0, healthOnHit: 0, haste: 1, reach: 1, dodgeWait: 0.7,
};

/** Base values plus named bonuses. Each source (an item slot, a level, a buff) owns one name, so setting it again replaces it. */
export class Stats {
  private sources = new Map<string, Bonus>();
  private watchers: (() => void)[] = [];
  private total: StatTable;

  constructor(readonly base: StatTable) { this.total = { ...base }; }

  /** Current totals. Read them each time they are needed instead of keeping a copy. */
  get now(): Readonly<StatTable> { return this.total; }

  /** Adds or replaces the bonus from one source; leave `bonus` out to remove it. */
  set(source: string, bonus?: Bonus) {
    if (bonus) this.sources.set(source, bonus); else this.sources.delete(source);
    this.total = this.with();
    this.watchers.forEach((w) => w());
  }

  /** Totals as they would be with some sources swapped, for comparing an item before wearing it. */
  with(swap: Record<string, Bonus | undefined> = {}): StatTable {
    const all = new Map<string, Bonus | undefined>(this.sources), out = { ...this.base };
    for (const [k, b] of Object.entries(swap)) all.set(k, b);
    for (const k of Object.keys(out) as Stat[]) {
      let more = 1, times = 1;
      for (const b of all.values()) { out[k] += b?.add?.[k] ?? 0; more += b?.more?.[k] ?? 0; times *= b?.times?.[k] ?? 1; }
      out[k] = Math.max(0, out[k] * more * times);
    }
    return out;
  }

  /** Runs `w` after every change. */
  watch(w: () => void) { this.watchers.push(w); }
}
