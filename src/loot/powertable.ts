import { called } from '../classes/classes';
import type { Kind, Slot } from './items';
import { MAKEPOWERS, type Make, type MakePowerId } from './maketable';

export type PowerId = 'wave' | 'spark' | 'gather' | 'wake' | 'riposte' | 'answer' | 'lastlight' | 'lamp' | 'kindling' | 'measure'
  | 'suns' | 'bell' | 'swallows' | 'hush' | 'glass' | 'road' | 'oak' | 'leaves' | 'farsight' | 'wren' | 'plough' | 'stray' | 'rounds' | 'corner' | MakePowerId;
export interface PowerInfo {
  slot: Slot;
  /** Set for the signature power of a legendary item: the one kind that carries it. What it does is in legends.ts. */ kind?: Kind;
  /** Set for powers of gear made in one place (maketable.ts). Only that gear carries them. */ make?: Make;
  /** Ends the name of a rare item. */ suffix?: string;
  /** Whole name of a legendary one, and its line of flavour. */ legend?: string; lore?: string;
  /** What it does, for strength `s` (1 for rare). */ text(s: number): string;
}
const pc = (n: number) => `${Math.round(n * 100)}%`, tenth = (n: number) => +n.toFixed(1);

/** Powers change how the hero plays. What they do is in powers.ts; keep the numbers there and the words here in step through POWER. */
export const POWER = {
  wave: { damage: 0.9, range: 8 }, spark: { damage: 0.45, range: 4.5 }, gather: { damage: 0.3, range: 5.5 },
  wake: { damage: 0.3, seconds: 2.4 }, riposte: { extra: 0.8, seconds: 2.5 },
  answer: { damage: 1.6, range: 3.2, wait: 4 }, lastlight: { below: 0.35, speed: 0.25, armour: 40 },
  lamp: { damage: 0.35 }, kindling: { each: 0.05, most: 6, seconds: 4 }, measure: { damage: 0.8, range: 2.8 },
};
/** Numbers for the signature powers. Damage is a share of the hero's plain blow, ranges are metres, times are seconds. */
export const LEGEND = {
  suns: { damage: 0.3, range: 2.7, life: 8, most: 2, apart: 1.6 },
  bell: { hold: 1.2, damage: 4, range: 4.4, seconds: 0.55 },
  swallows: { most: 6, damage: 0.6, range: 10 },
  /** `seconds` on the clock pass as `lasts` for everyone but the hero, who is quicker by `quick` meanwhile. */
  hush: { seconds: 1.5, lasts: 0.59, quick: 1.2, wait: 4 },
  glass: { blows: 16, damage: 1.2, range: 3.2 },
  road: { most: 3, life: 14, range: 12, damage: 0.4 },
  oak: { blows: 18, beaten: 3, life: 8, range: 2.8, mend: 0.04, guard: 0.3 },
  leaves: { damage: 0.28, range: 2.1 },
  farsight: { from: 5, full: 10, damage: 0.6 },
  wren: { each: 0.04, most: 8, rest: 0.5 },
  plough: { damage: 0.9, range: 2.8 },
  stray: { apart: 4.5, damage: 0.45 },
  rounds: { sooner: 0.3 },
  corner: { still: 1, damage: 0.25, armour: 30, range: 2.2 },
};
export const POWERS: Record<PowerId, PowerInfo> = {
  ...MAKEPOWERS,
  wave: { slot: 'blade', suffix: 'of Daybreak', legend: 'Dawnfurrow', lore: 'Morning always finds a way through.', text: (s) => `The last blow of each chain and your ${called('arrive')} send a wave of fire ahead for ${pc(POWER.wave.damage * s)} damage.` },
  spark: { slot: 'blade', suffix: 'of Sparks', legend: 'Tinderwing', lore: 'One light is seldom alone for long.', text: (s) => `Every blow leaps to a second foe nearby for ${pc(POWER.spark.damage * s)} damage.` },
  gather: { slot: 'blade', suffix: 'of the Gale', legend: 'Harvest Home', lore: 'Bring in the sheaves.', text: (s) => `Your ${called('around')} pulls foes in from all around and burns them for ${pc(POWER.gather.damage * s)} damage.` },
  wake: { slot: 'cloak', suffix: 'of Cinders', legend: 'Emberwake', lore: 'Where it passed, the frost gave way.', text: (s) => `Dodging leaves a burning trail that deals ${pc(POWER.wake.damage * s)} damage twice a second.` },
  riposte: { slot: 'cloak', suffix: 'of the Turning Leaf', legend: 'The Turning Leaf', lore: 'Patience first, then the wind.', text: (s) => `Your first attack after a dodge deals ${pc(POWER.riposte.extra * s)} more damage.` },
  answer: { slot: 'mail', suffix: 'of the Answer', legend: 'Stand Fast', lore: 'Having done all, stand.', text: (s) => `When you are hurt, fire bursts out around you for ${pc(POWER.answer.damage * s)} damage. Ready every ${POWER.answer.wait} seconds.` },
  lastlight: { slot: 'mail', suffix: 'of the Last Light', legend: 'Evensong', lore: 'The lamp burns brightest at dusk.', text: (s) => `Below ${pc(POWER.lastlight.below)} health you attack ${pc(POWER.lastlight.speed * s)} faster and gain ${Math.round(POWER.lastlight.armour * s)} armour.` },
  lamp: { slot: 'keepsake', suffix: 'of Good Company', legend: 'The Faithful Lamp', lore: 'It has never once gone out.', text: (s) => `A small lamp circles you and burns foes it touches for ${pc(POWER.lamp.damage * s)} damage.` },
  kindling: { slot: 'keepsake', suffix: 'of Kindling', legend: 'Hearth and Home', lore: 'Tend it, and it will tend you.', text: (s) => `Each blow adds ${pc(POWER.kindling.each * s)} damage, up to ${POWER.kindling.most} times. Being hurt puts it out.` },
  measure: { slot: 'keepsake', suffix: 'of Good Measure', legend: 'Running Over', lore: 'Pressed down, shaken together.', text: (s) => `Beaten foes burst into embers, dealing ${pc(POWER.measure.damage * s)} damage around them.` },
  suns: { slot: 'blade', kind: 'greatsword', legend: 'First Light', lore: 'It was small, and it was enough to see by.', text: (s) => `Your third blow and your ${called('arrive')} leave a small sun behind, up to ${LEGEND.suns.most}. Each time you swing, your suns flare for ${pc(LEGEND.suns.damage * s)} damage.` },
  bell: { slot: 'blade', kind: 'cleaver', legend: 'The Homeward Bell', lore: 'It called them in from the snow.', text: (s) => `Hold your blows for ${LEGEND.bell.hold} seconds and the blade glows. Your next one rings out, dealing ${pc(LEGEND.bell.damage * s)} damage all around and throwing foes back.` },
  swallows: { slot: 'blade', kind: 'longblade', legend: 'Swallowtail', lore: 'They come back every spring.', text: (s) => `Blows that land gather swallows of light, up to ${LEGEND.swallows.most}. Dodging sends them at your foes for ${pc(LEGEND.swallows.damage * s)} damage each.` },
  farsight: { slot: 'blade', kind: 'longbow', legend: 'Far Lamplight', lore: 'Seen from the hill, it was enough to walk toward.', text: (s) => `The further a foe is from you, the harder you hit: from ${LEGEND.farsight.from} metres on, up to ${pc(LEGEND.farsight.damage * s)} more damage at ${LEGEND.farsight.full}.` },
  wren: { slot: 'blade', kind: 'shortbow', legend: 'The Wren', lore: 'Smallest of the choir, and first to sing.', text: (s) => `Each blow you land on the move makes you attack ${pc(LEGEND.wren.each * s)} faster, up to ${LEGEND.wren.most} times. Standing still lets it go.` },
  plough: { slot: 'blade', kind: 'greatbow', legend: 'The Ploughshare', lore: 'It was a better tool than it had been a weapon.', text: (s) => `The last arrow of each chain and your ${called('ahead')} burst where they strike, dealing ${pc(LEGEND.plough.damage * s)} damage around the foe.` },
  stray: { slot: 'blade', kind: 'crook', legend: 'The Ninety-Nine', lore: 'They were safe on the hill, so it went out for the one.', text: (s) => `Foes with no other foe within ${LEGEND.stray.apart} metres take ${pc(LEGEND.stray.damage * s)} more damage from you.` },
  rounds: { slot: 'blade', kind: 'hoopstaff', legend: 'The Evening Round', lore: 'One lamp after another, down the whole street.', text: (s) => `Each attack that lands brings your abilities back ${+(LEGEND.rounds.sooner * s).toFixed(2)} seconds sooner.` },
  corner: { slot: 'blade', kind: 'lamppost', legend: 'The Corner Light', lore: 'You could always see the door from there.', text: (s) => `Stand your ground for ${LEGEND.corner.still} second and light gathers around you: ${pc(LEGEND.corner.damage * s)} more damage and ${Math.round(LEGEND.corner.armour * s)} armour, until you walk away.` },
  hush: { slot: 'cloak', kind: 'cloak', legend: 'The Long Autumn', lore: 'For a moment, not one leaf touched the ground.', text: (s) => `Dodge through a blow and the world slows for ${tenth(LEGEND.hush.seconds * s)} seconds, while you do not. Ready every ${LEGEND.hush.wait} seconds.` },
  glass: { slot: 'mail', kind: 'mail', legend: 'Lampglass', lore: 'Made to keep the wind off a small flame.', text: (s) => `Every ${LEGEND.glass.blows} blows you land build a shell of glass. It takes one hit for you, then bursts for ${pc(LEGEND.glass.damage * s)} damage.` },
  road: { slot: 'keepsake', kind: 'lantern', legend: 'The Lamp Road', lore: 'Nobody should have to travel in the dark.', text: (s) => `Your ${called('around')}, ${called('arrive')} and ${called('ahead')} leave a lamp where you stand, up to ${LEGEND.road.most}. Light runs between them and burns what it touches for ${pc(LEGEND.road.damage * s)} damage twice a second.` },
  oak: { slot: 'keepsake', kind: 'acorn', legend: 'Grandfather Oak', lore: 'It once fit in a pocket.', text: (s) => `Fighting grows a golden oak beside you. In its shade you mend ${tenth(LEGEND.oak.mend * s * 100)}% health a second and take ${pc(LEGEND.oak.guard)} less damage.` },
  leaves: { slot: 'keepsake', kind: 'leaf', legend: 'The Restless Leaf', lore: 'It has never found a reason to land.', text: (s) => `Keep moving and leaves whirl around you, cutting nearby foes for ${pc(LEGEND.leaves.damage * s)} damage. Stand still and they settle.` },
};
