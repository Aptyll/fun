import type { AbilityInfo } from '../../hero/forms';

/** What each form does, in numbers. Damage is a share of the plain ability's own unless noted. */
export const WAY = {
  arrow: { speed: 36, homing: 1.4 },
  fan: { arrows: 4 /* each quarter turn */, range: 7 },
  thornring: { arrows: 12, radius: 2.7, seconds: 6, damage: 0.6 },
  whirlwind: { arrows: 8, range: 9.5, damage: 0.8 },
  vault: { metres: 4.6, spread: 0.13, arrows: 3 },
  caltrops: { arrows: 7, radius: 1.1, seconds: 6, damage: 1.1 },
  secondwind: { within: 3 },
  piercer: { speed: 46, range: 15 },
  splinter: { arrows: 5, spread: 0.3, damage: 0.42, range: 8 },
  recall: { damage: 0.7 },
  thicket: { seconds: 1.0, pace: 0.12 },
  ambush: { within: 3, damage: 2.4 },
  windrun: { seconds: 2, pace: 0.35 },
  rain: { wait: 0.42, seconds: 1.7, beats: 8, far: 11.5 },
  gale: { pace: 3.2 },
  snare: { push: -5 },
  parting: { range: 10 },
};

export const WAY_ABILITIES: AbilityInfo[] = [
  { move: 'fan', role: 'around', name: 'Arrow ring', short: 'arrow ring', icon: 'wayfinder-around',
    does: 'Looses arrows to every side at once.', forms: [
    { id: 'thornring', name: 'Ring of thorns', does: 'Arrows stay in the ground around you and strike whoever comes near.' },
    { id: 'whirlwind', name: 'Whirlwind', does: 'Twice as many arrows, which fly further and through everyone.' },
  ] },
  { move: 'vault', role: 'arrive', name: 'Vault', short: 'vault', icon: 'wayfinder-arrive',
    does: 'A long jump the way you are running, or back from your target. Arrows fly as you go.', forms: [
    { id: 'caltrops', name: 'Parting gift', does: 'Leaves arrows standing where you jumped, for whoever follows.' },
    { id: 'secondwind', name: 'Second wind', does: 'Vault again within three seconds.' },
  ] },
  { move: 'piercer', role: 'ahead', name: 'Piercing arrow', short: 'piercing arrow', icon: 'wayfinder-ahead',
    does: 'One heavy arrow that goes through every enemy in its way.', forms: [
    { id: 'splinter', name: 'Splintering arrow', does: 'Bursts into five more behind the first enemy.' },
    { id: 'recall', name: 'Returning arrow', does: 'Comes back to you and strikes again on the way.' },
  ] },
  { move: 'thicket', role: 'guard', name: 'Leaf veil', short: 'leaf veil', icon: 'wayfinder-guard',
    does: 'Blows pass through you for a moment, and you answer each with an arrow.', forms: [
    { id: 'ambush', name: 'Ambush', does: 'Your next arrow out of the leaves hits more than twice as hard.' },
    { id: 'windrun', name: 'Running leaves', does: 'Lasts twice as long, and you run much faster.' },
  ] },
  { move: 'rainfall', role: 'call', name: 'Arrow rain', short: 'arrow rain', icon: 'wayfinder-call',
    does: 'Arrows rain on the place you aim at.', forms: [
    { id: 'gale', name: 'Following rain', does: 'Moves along with the nearest enemy.' },
    { id: 'snare', name: 'Gathering rain', does: 'Drives enemies together in the middle.' },
  ] },
  { move: 'roll', role: 'dodge', name: 'Dodge', short: 'dodge', icon: 'wayfinder-dodge',
    does: 'Out of the way. Blows pass through you at first.', forms: [
    { id: 'parting', name: 'Parting shot', does: 'Looses an arrow at the nearest enemy as you roll.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];
