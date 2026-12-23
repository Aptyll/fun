import { type ClassId, playing } from '../classes/who';
import type { Bonus, Stat, StatTable } from '../game/stats';
import type { Rarity } from '../world/combatfx';
import { findOf, isMake, MAGIC, MAKES, type Make } from './maketable';
import { POWERS, type PowerId } from './powertable';
import { SETS, type SetId } from './sets';

// What an item is, how one is made, and what it gives. No graphics and no storage here.

export type Slot = 'blade' | 'cloak' | 'mail' | 'keepsake';
export type Kind = 'greatsword' | 'cleaver' | 'longblade' | 'longbow' | 'shortbow' | 'greatbow' | 'crook' | 'hoopstaff' | 'lamppost' | 'cloak' | 'mail' | 'lantern' | 'acorn' | 'leaf';
export const SLOTS: Slot[] = ['blade', 'cloak', 'mail', 'keepsake'];
export const RARITIES: Rarity[] = ['common', 'magic', 'rare', 'legendary'];
export const MAX_TEMPER = 5;

/** Rolls are kept as 0 to 1, not as finished values, so later balance changes also reach gear people already own. */
export interface Item {
  id: string;
  kind: Kind; rarity: Rarity; level: number;
  /** Where it was made, for gear that belongs to one map: another name, look and power for the same kind (maketable.ts). */
  make?: Make;
  /** How good the main property turned out, then the extra ones. */
  roll: number; extra: [Stat, number][];
  power?: PowerId;
  /** The set it belongs to, in place of a power. See sets.ts. */
  set?: SetId;
  /** Times its place was strengthened with embers. Gear keeps this in step, so an item in the bag already counts what wearing it would give. */
  temper: number;
  /** Properties this version of the game does not know. They do nothing, but stay with the item for a version that does. */
  unknown?: { power?: string; set?: string; extra?: [string, number][] };
}

interface KindInfo { slot: Slot; noun: string; about: string; weight: number; main: Stat[]; fixed?: Bonus; /** The class that fights with it. Left out: everyone finds it. */ for?: ClassId }
export const KINDS: Record<Kind, KindInfo> = {
  greatsword: { for: 'emberblade', slot: 'blade', noun: 'Greatsword', about: 'Two sweeps, then a leaping slam', weight: 3, main: ['damage'] },
  cleaver: { for: 'emberblade', slot: 'blade', noun: 'Cleaver', about: 'Slow, wide and heavy. Blows do not stop your swing', weight: 2, main: ['damage'], fixed: { times: { damage: 1.32, attackSpeed: 0.8, reach: 1.12 } } },
  longblade: { for: 'emberblade', slot: 'blade', noun: 'Longblade', about: 'Quick cuts on the move, then a long thrust', weight: 2, main: ['damage'], fixed: { times: { damage: 0.87, attackSpeed: 1.25 } } },
  longbow: { for: 'wayfinder', slot: 'blade', noun: 'Longbow', about: 'Two quick arrows, then a strong one', weight: 3, main: ['damage'] },
  shortbow: { for: 'wayfinder', slot: 'blade', noun: 'Shortbow', about: 'A stream of arrows at a full run', weight: 2, main: ['damage'], fixed: { times: { damage: 0.82, attackSpeed: 1.25 } } },
  greatbow: { for: 'wayfinder', slot: 'blade', noun: 'Greatbow', about: 'Slow, heavy arrows that go through the first enemy', weight: 2, main: ['damage'], fixed: { times: { damage: 1.11, attackSpeed: 0.8, reach: 1.12 } } },
  crook: { for: 'sage', slot: 'blade', noun: 'Crook', about: 'Two quick lights, then one that bursts', weight: 3, main: ['damage'] },
  hoopstaff: { for: 'sage', slot: 'blade', noun: 'Hoopstaff', about: 'A stream of small lights, kept up on the move', weight: 2, main: ['damage'], fixed: { times: { damage: 0.84, attackSpeed: 1.25 } } },
  lamppost: { for: 'sage', slot: 'blade', noun: 'Lamppost', about: 'Slow, heavy lights that burst among a crowd', weight: 2, main: ['damage'], fixed: { times: { damage: 1.36, attackSpeed: 0.8, reach: 1.1 } } },
  cloak: { slot: 'cloak', noun: 'Cloak', about: 'Worn on the back', weight: 6, main: ['moveSpeed'] },
  mail: { slot: 'mail', noun: 'Mail', about: 'Worn on the body', weight: 6, main: ['armour'] },
  lantern: { slot: 'keepsake', noun: 'Lantern', about: 'Keepsake', weight: 2, main: ['healthOnKill'] },
  acorn: { slot: 'keepsake', noun: 'Acorn', about: 'Keepsake', weight: 2, main: ['health'] },
  leaf: { slot: 'keepsake', noun: 'Leaf', about: 'Keepsake', weight: 2, main: ['critChance'] },
};

type Show = 'number' | 'percent' | 'share' | 'seconds';
interface StatInfo { name: string; low: number; high: number; how: 'add' | 'more'; grows?: true; show: Show; word: string; less?: true }
/** Range at level 1. `grows` rises with item level; shares and speeds do not, so they stay sane. `less` means lower is better. */
export const STATS: Record<Stat, StatInfo> = {
  damage: { name: 'Damage', low: 2, high: 4, how: 'add', grows: true, show: 'number', word: 'Keen' },
  attackSpeed: { name: 'Attack speed', low: 0.06, high: 0.14, how: 'more', show: 'share', word: 'Swift' },
  critChance: { name: 'Critical chance', low: 0.04, high: 0.09, how: 'add', show: 'percent', word: 'Watchful' },
  critDamage: { name: 'Critical damage', low: 0.2, high: 0.5, how: 'add', show: 'percent', word: 'Telling' },
  health: { name: 'Health', low: 10, high: 22, how: 'add', grows: true, show: 'number', word: 'Hale' },
  armour: { name: 'Armour', low: 9, high: 18, how: 'add', grows: true, show: 'number', word: 'Stout' },
  moveSpeed: { name: 'Move speed', low: 0.04, high: 0.09, how: 'more', show: 'share', word: 'Fleet' },
  healthOnKill: { name: 'Health for each foe beaten', low: 1.5, high: 4, how: 'add', grows: true, show: 'number', word: 'Thankful' },
  healthOnHit: { name: 'Health for each blow', low: 0.3, high: 0.8, how: 'add', grows: true, show: 'number', word: 'Mending' },
  haste: { name: 'Abilities ready sooner', low: 0.08, high: 0.18, how: 'more', show: 'share', word: 'Ready' },
  reach: { name: 'Reach', low: 0.06, high: 0.14, how: 'more', show: 'share', word: 'Broad' },
  dodgeWait: { name: 'Wait between dodges', low: -0.12, high: -0.28, how: 'more', show: 'seconds', word: 'Nimble', less: true },
};
const EXTRA: Record<Slot, Stat[]> = {
  blade: ['damage', 'attackSpeed', 'critChance', 'critDamage', 'healthOnHit', 'reach'],
  cloak: ['health', 'dodgeWait', 'haste', 'attackSpeed', 'armour', 'critChance'],
  mail: ['health', 'healthOnKill', 'healthOnHit', 'haste', 'moveSpeed', 'reach'],
  keepsake: ['damage', 'critDamage', 'haste', 'health', 'dodgeWait', 'attackSpeed'],
};
/** Extra properties by rarity, how much stronger the main one is, and whether it carries a power. */
const TIER: Record<Rarity, { extra: number; main: number; power: boolean; melt: number }> = {
  common: { extra: 0, main: 1, power: false, melt: 1 },
  magic: { extra: 1, main: 1.15, power: false, melt: 3 },
  rare: { extra: 1, main: 1.3, power: true, melt: 8 },
  legendary: { extra: 2, main: 1.5, power: true, melt: 20 },
};

/** Properties an item could have in place of one of its extra ones. */
export const bonusesFor = (i: Item) => EXTRA[slotOf(i)].filter((s) => !KINDS[i.kind].main.includes(s) && !i.extra.some(([own]) => own === s));
/** Whether a higher level would make it any better. */
export const liftWorks = (i: Item) => lines(i).some((l) => STATS[l.stat].grows);

export const slotOf = (i: Item) => KINDS[i.kind].slot;
export const meltValue = (i: Item) => TIER[i.rarity].melt;
export const temperCost = (i: Item) => (i.temper + 1) * 4;
/** How strongly an item's power works. Magic gear only has one if it was made in a certain place, and a weaker one. A shared power on a legendary item is half again as strong; a signature power is already written at full strength. */
export const powerScale = (i: Item) => (i.rarity === 'magic' ? MAGIC : i.rarity === 'legendary' && !(i.power && POWERS[i.power].kind) ? 1.5 : 1) * (1 + i.temper * 0.05);

function value(i: Item, stat: Stat, roll: number, main: boolean) {
  const s = STATS[stat], v = s.low + (s.high - s.low) * roll;
  return v * (s.grows ? 1 + 0.22 * (i.level - 1) : 1) * (1 + 0.1 * i.temper) * (main ? TIER[i.rarity].main : 1);
}

/** Each rolled property with its finished value, main one first. */
export function lines(i: Item): { stat: Stat; value: number }[] {
  return [...KINDS[i.kind].main.map((stat) => ({ stat, value: value(i, stat, i.roll, true) })), ...i.extra.map(([stat, r]) => ({ stat, value: value(i, stat, r, false) }))];
}

/** Everything the item adds to the hero's numbers. */
export function bonus(i: Item): Bonus {
  const { fixed } = KINDS[i.kind], out = { add: { ...fixed?.add } as Partial<StatTable>, more: { ...fixed?.more } as Partial<StatTable>, times: fixed?.times };
  for (const l of lines(i)) { const to = out[STATS[l.stat].how]; to[l.stat] = (to[l.stat] ?? 0) + l.value; }
  return out;
}

export function nameOf(i: Item) {
  const P = i.power && POWERS[i.power], noun = (i.make && findOf(i.make, i.kind)?.noun) ?? KINDS[i.kind].noun;
  if (i.set) return `${SETS[i.set].piece} ${noun}`;
  if (P?.legend && i.rarity === 'legendary') return P.legend;
  const word = i.extra.length ? STATS[i.extra[0][0]].word : 'Plain';
  return `${word} ${noun}${P && i.rarity !== 'magic' ? ` ${P.suffix}` : ''}`; // a magic one is named by its extra property alone, as other magic gear is
}
/** Name of its model and icon. */
export const lookOf = (i: Item) => `${(i.make && findOf(i.make, i.kind)?.look) ?? i.kind}-${i.rarity}`;
/** One line under the name. */
export const aboutOf = (i: Item) => `${KINDS[i.kind].about}.${i.make ? ` ${MAKES[i.make].from}.` : ''}`;

const tidy = (n: number) => (Math.abs(n) < 10 && Math.abs(n % 1) > 0.05 ? n.toFixed(1) : `${Math.round(n)}`);
/** "+12", "+8%" and so on, as written on an item. */
export function written(stat: Stat, v: number) {
  const s = STATS[stat], sign = v < 0 ? '−' : '+', a = Math.abs(v);
  return s.how === 'more' || s.show === 'percent' ? `${sign}${Math.round(a * 100)}%` : `${sign}${tidy(a)}`;
}
/** A total as shown for the hero. */
export function total(stat: Stat, v: number) {
  const { show } = STATS[stat];
  return show === 'number' ? tidy(v) : show === 'seconds' ? `${v.toFixed(2)} s` : `${Math.round(v * 100)}%`;
}

const pick = <T>(list: T[], weight: (o: T) => number, r: () => number) => {
  let at = r() * list.reduce((n, o) => n + weight(o), 0);
  return list.find((o) => (at -= weight(o)) < 0) ?? list[list.length - 1];
};
const newId = () => Math.random().toString(36).slice(2, 10);

/** Whether the hero being played has a use for this kind. A class without weapons of its own yet finds the Emberblade's. */
const useful = (k: Kind) => !KINDS[k].for || KINDS[k].for === (Object.values(KINDS).some((i) => i.for === playing) ? playing : 'emberblade');

/** What a place makes that fits and that the hero being played can use. Plain things are the same everywhere. */
export const findsFor = (make: Make, rarity: Rarity, slot?: Slot) => (rarity === 'common' ? [] : MAKES[make].finds.filter((f) => useful(f.kind) && (!slot || KINDS[f.kind].slot === slot)));

/** Makes a random item. `slot` narrows it down, and `make` asks for something that place makes, if it makes anything that fits. */
export function makeItem(level: number, rarity: Rarity, slot?: Slot, r: () => number = Math.random, make?: Make): Item {
  const own = make ? findsFor(make, rarity, slot) : [], find = own[Math.floor(r() * own.length)];
  const kind = find?.kind ?? pick((Object.keys(KINDS) as Kind[]).filter((k) => useful(k) && (!slot || KINDS[k].slot === slot)), (k) => KINDS[k].weight, r);
  const s = KINDS[kind].slot, T = TIER[rarity], pool = EXTRA[s].filter((x) => !KINDS[kind].main.includes(x)), extra: Item['extra'] = [];
  for (let n = 0; n < T.extra; n++) extra.push([pool.splice(Math.floor(r() * pool.length), 1)[0], r()]);
  const fits = (Object.keys(POWERS) as PowerId[]).filter((p) => (rarity === 'legendary' ? POWERS[p].kind === kind && !POWERS[p].make : POWERS[p].slot === s && !POWERS[p].kind && !POWERS[p].make)); // each legendary look has one power of its own
  const power = find ? (rarity === 'legendary' ? find.legend : find.power) : T.power ? fits[Math.floor(r() * fits.length)] : undefined;
  return { id: newId(), kind, rarity, level: Math.max(1, Math.round(level)), ...(find && { make }), roll: r(), extra, power, temper: 0 };
}

/** Makes a piece of a set: a rare item with two extra properties instead of one and a power. */
export function makePiece(set: SetId, slot: Slot, level: number, r: () => number = Math.random): Item {
  const i = makeItem(level, 'rare', slot, r), pool = bonusesFor(i);
  delete i.power;
  return { ...i, set, extra: [...i.extra, [pool[Math.floor(r() * pool.length)], r()]] };
}

/** Rebuilds an item from saved data, or gives null when it makes no sense (a kind this version does not know, or a damaged save). */
export function revive(o: unknown): Item | null {
  if (typeof o !== 'object' || !o) return null;
  const i = o as Partial<Item>, unit = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= 1;
  if (typeof i.id !== 'string' || !i.kind || !Object.hasOwn(KINDS, i.kind) || !i.rarity || !RARITIES.includes(i.rarity) || !unit(i.roll) || !Array.isArray(i.extra)) return null;
  const all = [...i.extra, ...(Array.isArray(i.unknown?.extra) ? i.unknown.extra : [])] as [string, number][], known = (s: string): s is Stat => Object.hasOwn(STATS, s);
  if (!all.every((e) => Array.isArray(e) && typeof e[0] === 'string' && unit(e[1]))) return null;
  const extra = all.filter((e): e is [Stat, number] => known(e[0])), strange = all.filter((e) => !known(e[0]));
  const wish = i.power ?? i.unknown?.power, P = typeof wish === 'string' && Object.hasOwn(POWERS, wish) ? POWERS[wish as PowerId] : undefined;
  const make = i.make ?? P?.make; // a version from before makes keeps the power but forgets the make, and the power tells it
  if (make !== undefined && !(isMake(make) && findOf(make, i.kind))) return null;
  const works = P?.slot === KINDS[i.kind].slot && P.make === make && (P.kind ? P.kind === i.kind && i.rarity === 'legendary' : !make || findOf(make, i.kind)!.power === wish);
  const kit = i.set ?? i.unknown?.set, S = typeof kit === 'string' && Object.hasOwn(SETS, kit) ? kit as SetId : undefined, fits = !!S && SETS[S].slots.includes(KINDS[i.kind].slot);
  const unknown = { ...(typeof kit === 'string' && !fits && { set: kit }), ...(wish && !works && { power: wish }), ...(strange.length && { extra: strange }) };
  const whole = (n: unknown, low: number, high: number) => Math.min(high, Math.max(low, Math.round(Number(n)) || low));
  return { id: i.id, kind: i.kind, rarity: i.rarity, level: whole(i.level, 1, 99), ...(make && { make }), roll: i.roll, extra: extra.map(([s, v]) => [s, v]), power: works ? wish as PowerId : undefined, temper: whole(i.temper, 0, MAX_TEMPER), ...(fits && { set: S }), ...(Object.keys(unknown).length && { unknown }) };
}
