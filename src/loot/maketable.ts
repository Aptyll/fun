import { called } from '../classes/classes';
import type { Kind } from './items';
import type { PowerInfo } from './powertable';

// Gear made in one place. Each map has two items of its own, from magic to legendary, found there far more often than anywhere else.
// The kind still decides the main property and how a blade fights; the make decides name, look and power. What the powers do is in makepowers.ts.

export type Make = 'autumn' | 'bellfrost' | 'moonwater' | 'reach' | 'glasswood';
export type MakePowerId = 'backswing' | 'tailwind' | 'chill' | 'drift' | 'apart' | 'ebb' | 'daybreak' | 'sands' | 'splinter' | 'facet'
  | 'mainspring' | 'fairwind' | 'thaw' | 'firstsnow' | 'moonrise' | 'tide' | 'noon' | 'turned' | 'honeyglass' | 'geode';

export interface Find {
  kind: Kind;
  /** Name of its model and icon, before the rarity. */ look: string;
  noun: string;
  /** What magic and rare ones do, and the signature power of the legendary one. */ power: MakePowerId; legend: MakePowerId;
}
/** By map id, with where it comes from in words. */
export const MAKES: Record<Make, { from: string; finds: Find[] }> = {
  autumn: { from: 'Made in the Amber Cliffs', finds: [{ kind: 'greatsword', look: 'millblade', noun: 'Millblade', power: 'backswing', legend: 'mainspring' }, { kind: 'leaf', look: 'weathervane', noun: 'Weathervane', power: 'tailwind', legend: 'fairwind' }] },
  bellfrost: { from: 'Made in Bellfrost', finds: [{ kind: 'cleaver', look: 'icebreaker', noun: 'Icebreaker', power: 'chill', legend: 'thaw' }, { kind: 'cloak', look: 'driftcloak', noun: 'Drift Cloak', power: 'drift', legend: 'firstsnow' }] },
  moonwater: { from: 'Made in Moonwater Gardens', finds: [{ kind: 'longblade', look: 'heronblade', noun: 'Heronblade', power: 'apart', legend: 'moonrise' }, { kind: 'acorn', look: 'moonshell', noun: 'Moonshell', power: 'ebb', legend: 'tide' }] },
  reach: { from: 'Made in Golden Reach', finds: [{ kind: 'longblade', look: 'duneblade', noun: 'Duneblade', power: 'daybreak', legend: 'noon' }, { kind: 'lantern', look: 'hourglass', noun: 'Hourglass', power: 'sands', legend: 'turned' }] },
  glasswood: { from: 'Grown in Glasswood', finds: [{ kind: 'greatsword', look: 'shardblade', noun: 'Shardblade', power: 'splinter', legend: 'honeyglass' }, { kind: 'mail', look: 'geodemail', noun: 'Geode Mail', power: 'facet', legend: 'geode' }] },
};
export const isMake = (m: unknown): m is Make => typeof m === 'string' && Object.hasOwn(MAKES, m);
export const findOf = (make: Make, kind: Kind) => MAKES[make].finds.find((f) => f.kind === kind);

/** Numbers behind the words. Damage is a share of the hero's plain blow, ranges are metres, times are seconds. A magic item has `MAGIC` of the strength of a rare one. */
export const MAGIC = 0.6;
export const MAKE = {
  backswing: { every: 4, damage: 1.2 },
  tailwind: { seconds: 3, pace: 0.2, swing: 0.15 },
  chill: { seconds: 3, slow: 0.35, damage: 0.2 },
  drift: { still: 1.2, guard: 0.45, wait: 3 },
  apart: { range: 3.2, damage: 0.25 },
  ebb: { mend: 0.035 },
  daybreak: { damage: 1 },
  sands: { seconds: 0.8 },
  splinter: { damage: 0.6, range: 3.2, most: 3 },
  facet: { damage: 1 },
  mainspring: { most: 6, damage: 0.45, range: 2.9, beat: 0.09 },
  fairwind: { damage: 0.8, range: 7, wide: 1.2, speed: 15, wait: 1.5 },
  thaw: { seconds: 4, slow: 0.45, blows: 3, damage: 1.6, others: 0.6, range: 3.2 },
  firstsnow: { most: 2, life: 2.6, slow: 0.5, range: 1.9, damage: 1.4, burst: 2.5 },
  moonrise: { damage: 0.7, range: 6.5, wide: 1.15, speed: 13 },
  tide: { wait: 6, damage: 1.6, range: 4.6, seconds: 0.55, mend: 0.02 },
  noon: { blows: 9, seconds: 4, damage: 0.8, cools: 6 },
  turned: { back: 3, health: 0.4, wait: 120 },
  honeyglass: { most: 5, damage: 0.4, range: 2.6 },
  geode: { most: 3, armour: 12, shards: 4, damage: 0.7, range: 7, speed: 14, each: 2 },
};

const pc = (n: number) => `${Math.round(n * 100)}%`, tenth = (n: number) => +n.toFixed(1), M = MAKE;
export const MAKEPOWERS: Record<MakePowerId, PowerInfo> = {
  backswing: { slot: 'blade', make: 'autumn', suffix: 'of Clockwork', text: (s) => `Every fourth blow swings twice. The second cut deals ${pc(M.backswing.damage * s)} damage.` },
  tailwind: { slot: 'keepsake', make: 'autumn', suffix: 'of the Tailwind', text: (s) => `Each foe you beat puts the wind at your back: ${pc(M.tailwind.pace * s)} faster steps and ${pc(M.tailwind.swing * s)} faster swings for ${M.tailwind.seconds} seconds.` },
  chill: { slot: 'blade', make: 'bellfrost', suffix: 'of the Frost', text: (s) => `Your blows chill foes. They walk ${pc(M.chill.slow * s)} slower for ${M.chill.seconds} seconds, and take ${pc(M.chill.damage * s)} more damage from your next ones.` },
  drift: { slot: 'cloak', make: 'bellfrost', suffix: 'of Quiet Snow', text: (s) => `Hold your ground for a moment and snow settles on you. It softens the next blow by ${pc(M.drift.guard * s)}.` },
  apart: { slot: 'blade', make: 'moonwater', suffix: 'of Still Water', text: (s) => `Foes with no other foe near them take ${pc(M.apart.damage * s)} more damage.` },
  ebb: { slot: 'keepsake', make: 'moonwater', suffix: 'of the Ebb', text: (s) => `Every ability you use mends ${tenth(M.ebb.mend * s * 100)}% of your health.` },
  daybreak: { slot: 'blade', make: 'reach', suffix: 'of First Heat', text: (s) => `The first blow on a foe who is still unhurt deals ${pc(M.daybreak.damage * s)} more damage.` },
  sands: { slot: 'keepsake', make: 'reach', suffix: 'of Spare Time', text: (s) => `Each foe you beat brings your abilities back ${tenth(M.sands.seconds * s)} seconds sooner.` },
  splinter: { slot: 'blade', make: 'glasswood', suffix: 'of Splinters', text: (s) => `Critical blows burst into splinters that strike up to ${M.splinter.most} other foes nearby for ${pc(M.splinter.damage * s)} damage.` },
  facet: { slot: 'mail', make: 'glasswood', suffix: 'of Sharp Edges', text: (s) => `Foes who hurt you are struck back for ${pc(M.facet.damage * s)} damage.` },
  mainspring: { slot: 'blade', kind: 'greatsword', make: 'autumn', legend: 'Mainspring', lore: 'Wound once, long ago, and never quite run down.', text: (s) => `Blows that land wind a spring, up to ${M.mainspring.most} turns. Your ${called('around')} lets it go and strikes once more for each turn, for ${pc(M.mainspring.damage * s)} damage.` },
  fairwind: { slot: 'keepsake', kind: 'leaf', make: 'autumn', legend: 'Fair Wind', lore: 'Whichever way it turned, it knew the way home.', text: (s) => `Dodging sends a gust ahead of you that sweeps foes along and deals ${pc(M.fairwind.damage * s)} damage. Ready every ${M.fairwind.wait} seconds.` },
  thaw: { slot: 'blade', kind: 'cleaver', make: 'bellfrost', legend: 'The Long Thaw', lore: 'Even that winter had an end.', text: (s) => `Your blows chill foes, who walk ${pc(M.thaw.slow)} slower. The third one breaks the ice, dealing ${pc(M.thaw.damage * s)} damage. Everyone around is chilled and takes ${pc(M.thaw.others * s)}.` },
  firstsnow: { slot: 'cloak', kind: 'cloak', make: 'bellfrost', legend: 'First Snow', lore: 'The whole road went quiet to look at it.', text: (s) => `Dodging leaves a deep drift behind. Foes wade through it at half their pace, and after ${M.firstsnow.life} seconds it bursts for ${pc(M.firstsnow.damage * s)} damage.` },
  moonrise: { slot: 'blade', kind: 'longblade', make: 'moonwater', legend: 'Moonrise', lore: 'The water kept a little of it.', text: (s) => `The last blow of each combo throws a crescent. It glides out and returns to you, cutting for ${pc(M.moonrise.damage * s)} damage each way.` },
  tide: { slot: 'keepsake', kind: 'acorn', make: 'moonwater', legend: 'The Tide Comes In', lore: 'You can hear it, if you wait.', text: (s) => `Every ${M.tide.wait} seconds, your next ability brings in the tide. It pushes foes back for ${pc(M.tide.damage * s)} damage and mends ${tenth(M.tide.mend * s * 100)}% of your health for each.` },
  noon: { slot: 'blade', kind: 'longblade', make: 'reach', legend: 'High Noon', lore: 'There was nowhere left for a shadow to stand.', text: (s) => `${M.noon.blows} blows bring the sun to its height. For ${M.noon.seconds} seconds, light falls on every foe you strike for another ${pc(M.noon.damage * s)} damage.` },
  turned: { slot: 'keepsake', kind: 'lantern', make: 'reach', legend: 'A Little More Time', lore: 'There was still some sand in it.', text: (s) => `A blow that would beat you turns the glass instead. You stand where you stood ${M.turned.back} seconds ago, with ${pc(Math.min(0.9, M.turned.health * s))} health and every ability ready. Once every ${M.turned.wait / 60} minutes.` },
  honeyglass: { slot: 'blade', kind: 'greatsword', make: 'glasswood', legend: 'Honeyglass', lore: 'Sunlight, put away for later.', text: (s) => `Your blows leave splinters in a foe, up to ${M.honeyglass.most}. An ability that strikes it shatters them, dealing ${pc(M.honeyglass.damage * s)} damage for each to everyone close by.` },
  geode: { slot: 'mail', kind: 'mail', make: 'glasswood', legend: 'The Quiet Geode', lore: 'Plain stone, until you know it.', text: (s) => `Each blow that hurts you grows a crystal on your shoulders, up to ${M.geode.most}, worth ${Math.round(M.geode.armour * s)} armour each. Your next ability throws them in all directions for ${pc(M.geode.damage * s)} damage.` },
};
