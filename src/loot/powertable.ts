import type { Slot } from './items';

export type PowerId = 'wave' | 'spark' | 'gather' | 'wake' | 'riposte' | 'answer' | 'lastlight' | 'lamp' | 'kindling' | 'measure';
interface PowerInfo {
  slot: Slot;
  /** Ends the name of a rare item. */ suffix: string;
  /** Whole name of a legendary one, and its line of flavour. */ legend: string; lore: string;
  /** What it does, for strength `s` (1 for rare). */ text(s: number): string;
}
const pc = (n: number) => `${Math.round(n * 100)}%`;

/** Powers change how the hero plays. What they do is in powers.ts; keep the numbers there and the words here in step through POWER. */
export const POWER = {
  wave: { damage: 0.9, range: 8 }, spark: { damage: 0.45, range: 4.5 }, gather: { damage: 0.3, range: 5.5 },
  wake: { damage: 0.3, seconds: 2.4 }, riposte: { extra: 0.8, seconds: 2.5 },
  answer: { damage: 1.6, range: 3.2, wait: 4 }, lastlight: { below: 0.35, speed: 0.25, armour: 40 },
  lamp: { damage: 0.35 }, kindling: { each: 0.05, most: 6, seconds: 4 }, measure: { damage: 0.8, range: 2.8 },
};
export const POWERS: Record<PowerId, PowerInfo> = {
  wave: { slot: 'blade', suffix: 'of Daybreak', legend: 'Dawnfurrow', lore: 'Morning always finds a way through.', text: (s) => `Your third blow and your leap send a wave of fire ahead for ${pc(POWER.wave.damage * s)} damage.` },
  spark: { slot: 'blade', suffix: 'of Sparks', legend: 'Tinderwing', lore: 'One light is seldom alone for long.', text: (s) => `Every blow leaps to a second foe nearby for ${pc(POWER.spark.damage * s)} damage.` },
  gather: { slot: 'blade', suffix: 'of the Gale', legend: 'Harvest Home', lore: 'Bring in the sheaves.', text: (s) => `Your spin pulls foes in from all around and burns them for ${pc(POWER.gather.damage * s)} damage.` },
  wake: { slot: 'cloak', suffix: 'of Cinders', legend: 'Emberwake', lore: 'Where it passed, the frost gave way.', text: (s) => `Dodging leaves a burning trail that deals ${pc(POWER.wake.damage * s)} damage twice a second.` },
  riposte: { slot: 'cloak', suffix: 'of the Turning Leaf', legend: 'The Turning Leaf', lore: 'Patience first, then the wind.', text: (s) => `Your first attack after a dodge deals ${pc(POWER.riposte.extra * s)} more damage.` },
  answer: { slot: 'mail', suffix: 'of the Answer', legend: 'Stand Fast', lore: 'Having done all, stand.', text: (s) => `When you are hurt, fire bursts out around you for ${pc(POWER.answer.damage * s)} damage. Ready every ${POWER.answer.wait} seconds.` },
  lastlight: { slot: 'mail', suffix: 'of the Last Light', legend: 'Evensong', lore: 'The lamp burns brightest at dusk.', text: (s) => `Below ${pc(POWER.lastlight.below)} health you attack ${pc(POWER.lastlight.speed * s)} faster and gain ${Math.round(POWER.lastlight.armour * s)} armour.` },
  lamp: { slot: 'keepsake', suffix: 'of Good Company', legend: 'The Faithful Lamp', lore: 'It has never once gone out.', text: (s) => `A small lamp circles you and burns foes it touches for ${pc(POWER.lamp.damage * s)} damage.` },
  kindling: { slot: 'keepsake', suffix: 'of Kindling', legend: 'Hearth and Home', lore: 'Tend it, and it will tend you.', text: (s) => `Each blow adds ${pc(POWER.kindling.each * s)} damage, up to ${POWER.kindling.most} times. Being hurt puts it out.` },
  measure: { slot: 'keepsake', suffix: 'of Good Measure', legend: 'Running Over', lore: 'Pressed down, shaken together.', text: (s) => `Beaten foes burst into embers, dealing ${pc(POWER.measure.damage * s)} damage around them.` },
};
