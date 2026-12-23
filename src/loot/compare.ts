import type { Stat, Stats, StatTable } from '../game/stats';
import { bonus, MAX_TEMPER, slotOf, STATS, total, type Item, type Slot } from './items';
import type { PowerId } from './powertable';

// Is this better for me? Answers in one word, and in the hero's own numbers. No page elements here.

export type Verdict = 'better' | 'worse' | 'trade' | 'same';
export interface Change { stat: Stat; from: string; to: string; good: boolean }
export interface Comparison {
  verdict: Verdict; says: string;
  /** How much stronger the hero gets, as a natural logarithm: 0.1 is about a tenth. Powers are not in it. */
  gain: number;
  changes: Change[];
  /** A power that would be gone. */
  lost?: PowerId;
}
type Worn = Partial<Record<Slot, Item>>;

const EVEN = 0.03; // closer than this, nobody would feel the difference

/** One number for how strong a hero is. Damage dealt and damage survived count in full; how much the comforts count is a judgement. */
export function might(s: Readonly<StatTable>) {
  const log = (n: number) => Math.log(Math.max(n, 0.01));
  return log(s.damage * s.attackSpeed * (1 + s.critChance * (s.critDamage - 1))) + log(s.health * (1 + s.armour / 100))
    + 0.5 * log(s.moveSpeed) + 0.4 * log(s.reach) + 0.35 * log(s.haste) - 0.2 * log(s.dodgeWait) + 0.012 * s.healthOnKill + 0.04 * s.healthOnHit;
}

/** The hero's numbers that would read differently, gains first. */
function changes(stats: Stats, after: StatTable): Change[] {
  return (Object.keys(STATS) as Stat[]).map((stat) => {
    const a = stats.now[stat], b = after[stat], fine = STATS[stat].show === 'number' && Math.abs(a - b) > 0.05 && total(stat, a) === total(stat, b); // too small to see in whole numbers
    return { stat, from: fine ? a.toFixed(1) : total(stat, a), to: fine ? b.toFixed(1) : total(stat, b), good: b > a !== !!STATS[stat].less };
  }).filter((c) => c.from !== c.to).sort((a, b) => +b.good - +a.good);
}

/** An item from the bag against what is worn in its place. */
export function compare(item: Item, worn: Worn, stats: Stats): Comparison {
  const slot = slotOf(item), old = worn[slot], after = stats.with({ [`gear.${slot}`]: bonus(item) }), gain = might(after) - might(stats.now);
  const lost = old?.power && old.power !== item.power ? old.power : undefined, won = item.power && item.power !== old?.power ? item.power : undefined;
  const step = gain > EVEN ? 1 : gain < -EVEN ? -1 : 0, power = lost && won ? 0 : won ? 1 : lost ? -1 : 0;
  const verdict: Verdict = step * power < 0 || (!step && lost && won) ? 'trade' : step + power > 0 ? 'better' : step + power < 0 ? 'worse' : 'same';
  const how = step > 0 ? 'Stronger' : step < 0 ? 'Weaker' : 'About as strong';
  const twist = lost && won ? ', with another power' : won ? (step < 0 ? ', but adds a power' : ', and adds a power') : lost ? (step < 0 ? ', and loses a power' : ', but loses a power') : '';
  return { verdict, says: how + twist, gain, changes: changes(stats, after), lost };
}

/** What strengthening a worn item once would change. */
export function strengthened(item: Item, stats: Stats): Change[] {
  return item.temper >= MAX_TEMPER ? [] : changes(stats, stats.with({ [`gear.${slotOf(item)}`]: bonus({ ...item, temper: item.temper + 1 }) }));
}
