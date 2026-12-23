import type { Bonus, Stat } from '../game/stats';
import { slotOf, type Item, type Slot } from './items';

// Item sets: a traveller's kit, left along one stretch of the Lamp Road. Words and numbers are here, what a whole set does in a fight is in setplay.ts.
// A set piece is a rare item with `set` where others carry a power. A set names slots, not kinds, so a new kind of blade or keepsake joins by itself.

export type SetId = 'round' | 'watch' | 'share' | 'crossing' | 'craft';
interface SetInfo {
  name: string;
  /** Starts the name of each piece: "Lamplighter's Cloak". */ piece: string;
  /** The map its pieces are found on, and how a player would say it. */ map: string; where: string;
  /** Three of the four places. The one left out stays free, for a legendary item perhaps. */ slots: Slot[];
  /** With two pieces, and how that reads. */ two: Bonus; twoText: string;
  /** With all three: something that changes how the hero fights. */ three: string;
}
const pc = (n: number) => `${Math.round(n * 100)}%`;

/** Damage is a share of the hero's plain blow, ranges are metres, times are seconds. */
// against imagined average players with level 3 gear, a whole set about matches three rare items with powers; those players do not play to it, a person can
export const SET = {
  round: { abilities: 3, seconds: 10, more: 1.5 },
  watch: { foes: 3, range: 5, deal: 0.4, guard: 0.3, linger: 1 },
  share: { most: 0.33, back: 0.12 },
  crossing: { within: 1.3, quick: 0.35, seconds: 3 },
  craft: { damage: 1.6, range: 2.6, life: 8 },
};

export const SETS: Record<SetId, SetInfo> = {
  round: { name: 'The Lamplighter’s Round', piece: 'Lamplighter’s', map: 'autumn', where: 'the Amber Cliffs', slots: ['blade', 'cloak', 'keepsake'],
    two: { more: { haste: 0.12 } }, twoText: 'Abilities ready 12% sooner.',
    three: `Each different ability lights a lamp. The one that lights the third deals ${pc(SET.round.more)} more damage.` },
  watch: { name: 'The Ringer’s Watch', piece: 'Ringer’s', map: 'bellfrost', where: 'Bellfrost', slots: ['blade', 'cloak', 'mail'],
    two: { add: { armour: 20 } }, twoText: '+20 armour.',
    three: `With ${SET.watch.foes} or more foes close by, you deal ${pc(SET.watch.deal)} more damage and take ${pc(SET.watch.guard)} less.` },
  share: { name: 'The Gardener’s Share', piece: 'Gardener’s', map: 'moonwater', where: 'the Moonwater Gardens', slots: ['cloak', 'mail', 'keepsake'],
    two: { more: { health: 0.12 } }, twoText: '+12% health.',
    three: `Healing you do not need is kept, up to ${pc(SET.share.most)} of your health, and comes back to you when you are hurt.` },
  crossing: { name: 'The Skyfarer’s Crossing', piece: 'Skyfarer’s', map: 'reach', where: 'Golden Reach', slots: ['cloak', 'mail', 'keepsake'],
    two: { more: { moveSpeed: 0.08 } }, twoText: '+8% move speed.',
    three: `You can dodge twice in a row. The second makes your blows ${pc(SET.crossing.quick)} quicker for ${SET.crossing.seconds} seconds.` },
  craft: { name: 'The Glassblower’s Craft', piece: 'Glassblower’s', map: 'glasswood', where: 'Glasswood', slots: ['blade', 'mail', 'keepsake'],
    two: { add: { critChance: 0.06 } }, twoText: '+6% critical chance.',
    three: `Critical blows leave light in a foe. Your next ability to strike it sets the light free, for ${pc(SET.craft.damage)} damage all around.` },
};
export const setOf = (map: string) => (Object.keys(SETS) as SetId[]).find((s) => SETS[s].map === map);

type Worn = Partial<Record<Slot, Item>>;
/** How many pieces of a set are worn. */
export const piecesOf = (set: SetId, worn: Worn) => SETS[set].slots.filter((s) => worn[s]?.set === set).length;
/** The set worn whole. Four places and three pieces each: there can only be one. */
export const wholeSet = (worn: Worn) => (Object.keys(SETS) as SetId[]).find((s) => piecesOf(s, worn) === 3);

/** What wearing two or more pieces adds to the hero's numbers. */
export function setBonus(worn: Worn): Bonus {
  const out = { add: {} as Partial<Record<Stat, number>>, more: {} as Partial<Record<Stat, number>> };
  for (const id of Object.keys(SETS) as SetId[]) if (piecesOf(id, worn) >= 2) for (const how of ['add', 'more'] as const) {
    for (const [stat, v] of Object.entries(SETS[id].two[how] ?? {}) as [Stat, number][]) out[how][stat] = (out[how][stat] ?? 0) + v;
  }
  return out;
}

/** The piece to find next: one the player has nowhere yet. With the set complete, any of them again, for a better one. */
export function nextPiece(set: SetId, owned: Item[], r: () => number = Math.random): { slot: Slot; missing: boolean } {
  const { slots } = SETS[set], open = slots.filter((s) => !owned.some((i) => i.set === set && slotOf(i) === s)), from = open.length ? open : slots;
  return { slot: from[Math.floor(r() * from.length)], missing: open.length > 0 };
}
