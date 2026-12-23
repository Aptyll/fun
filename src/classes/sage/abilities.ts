import type { AbilityInfo } from '../../hero/forms';

/** What the Lantern Sage can do. How is in craft.ts, with the numbers. */
export const SAGE_ABILITIES: AbilityInfo[] = [
  { move: 'flare', role: 'around', name: 'Lamp flare', short: 'flare', icon: 'sage-around',
    does: 'The lamp blazes up. Burns everyone around you and dazzles them, so they move slowly.', forms: [
    { id: 'farlight', name: 'Far light', does: 'Reaches much further and dazzles for twice as long.' },
    { id: 'afterglow', name: 'Afterglow', does: 'The light stays around you for four seconds and burns whoever comes close.' },
  ] },
  { move: 'lightstep', role: 'arrive', name: 'Light step', short: 'light step', icon: 'sage-arrive',
    does: 'Turn to light and step to where you point. Nothing can touch you on the way.', forms: [
    { id: 'decoy', name: 'Lamp left behind', does: 'A lamp stays where you stood. Enemies go for it until it bursts.' },
    { id: 'daybreak', name: 'Daybreak', does: 'Burns and dazzles everyone you pass through and arrive among.' },
  ] },
  { move: 'beam', role: 'ahead', name: 'Lantern beam', short: 'beam', icon: 'sage-ahead',
    does: 'Open the shutter: a beam of light that burns everyone in line and pushes them back.', forms: [
    { id: 'sweeping', name: 'Wide beam', does: 'Opens the shutter wide and catches a whole crowd.' },
    { id: 'lens', name: 'Long beam', does: 'Reaches half as far again, and every beat burns hotter than the last.' },
  ] },
  { move: 'haven', role: 'guard', name: 'Sheltering light', short: 'shelter', icon: 'sage-guard',
    does: 'Stand in the light for a moment. Blows pass you by, and what you catch goes back as a burst.', forms: [
    { id: 'mirror', name: 'Answering light', does: 'Each blow you catch sends out five lights that seek enemies.' },
    { id: 'resting', name: 'Resting place', does: 'The light stays on the ground for five seconds. In it you heal, and enemies are slowed.' },
  ] },
  { move: 'beacon', role: 'call', name: 'Beacon', short: 'beacon', icon: 'sage-call',
    does: 'Hang a lamp in the air. Enemies are drawn to it until it bursts.', forms: [
    { id: 'string', name: 'String of lamps', does: 'Three smaller beacons hang in a row.' },
    { id: 'longwatch', name: 'Long watch', does: 'Burns twice as long and ends in a greater burst.' },
  ] },
  { move: 'roll', role: 'dodge', name: 'Dodge', short: 'dodge', icon: 'sage-dodge',
    does: 'A quick dodge. Blows pass through you.', forms: [
    { id: 'lamptrail', name: 'Trail of light', does: 'Leaves light behind that dazzles whoever walks into it.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];
