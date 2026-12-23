import type { AbilityInfo } from '../../hero/forms';

/** What the Lantern Sage can do. How is in craft.ts, the numbers of the forms in play.ts. */
export const SAGE_ABILITIES: AbilityInfo[] = [
  { move: 'flare', role: 'around', name: 'Lamp flare', short: 'flare', forms: [
    { id: 'farlight', name: 'Far light', does: 'Reaches much further and dazzles for twice as long.' },
    { id: 'afterglow', name: 'Afterglow', does: 'The light stays around you for four seconds and burns whoever comes close.' },
  ] },
  { move: 'lightstep', role: 'arrive', name: 'Light step', short: 'light step', forms: [
    { id: 'decoy', name: 'Lamp left behind', does: 'A lamp stays where you stood. Enemies go for it until it bursts.' },
    { id: 'daybreak', name: 'Daybreak', does: 'Burns and dazzles everyone you pass through and arrive among.' },
  ] },
  { move: 'beam', role: 'ahead', name: 'Lantern beam', short: 'beam', forms: [
    { id: 'sweeping', name: 'Wide beam', does: 'Opens the shutter wide and catches a whole crowd.' },
    { id: 'lens', name: 'Long beam', does: 'Reaches half as far again, and every beat burns hotter than the last.' },
  ] },
  { move: 'haven', role: 'guard', name: 'Sheltering light', short: 'shelter', forms: [
    { id: 'mirror', name: 'Answering light', does: 'Each blow you catch sends out five lights that seek enemies.' },
    { id: 'resting', name: 'Resting place', does: 'The light stays on the ground for five seconds. In it you heal, and enemies are slowed.' },
  ] },
  { move: 'beacon', role: 'call', name: 'Beacon', short: 'beacon', forms: [
    { id: 'string', name: 'String of lamps', does: 'Three smaller beacons hang in a row.' },
    { id: 'longwatch', name: 'Long watch', does: 'Burns twice as long and ends in a greater burst.' },
  ] },
  { move: 'roll', role: 'dodge', name: 'Dodge', short: 'dodge', forms: [
    { id: 'lamptrail', name: 'Trail of light', does: 'Leaves light behind that dazzles whoever walks into it.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];
