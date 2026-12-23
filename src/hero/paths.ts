import { type Choice, FOLLOWS, HEART1, HEART2, HEART3, HEART4, HEART5, TOUCHES } from './choices';
import type { Role } from './forms';

// The steps that all abilities share, and those of the Heart. The rules are in forms.ts, the reasons in docs/ABILITIES.md.
// Never rename an id: saves hold them. A step without options is not shown.

/** Where a spark can go: one of the six keys, named by what its ability is for, or the Heart, which holds the passives. */
export type Place = Role | 'heart';
export type StepId = 'shape' | 'touch' | 'follow' | 'mastery' | `heart${1 | 2 | 3 | 4 | 5}`;
export interface StepInfo { id: StepId; /** What the player is asked. */ ask: string; /** The level from which it can be lit. */ level: number; options: Choice[] }

/** Touches, follow-ups and the Heart work, but a player can't yet see which enemy carries what, or that a passive is waiting to be used. They are offered once that shows; until then `?touches` offers them. */
const SEEN = new URLSearchParams(location.search).has('touches');

/** The two shapes belong to each ability and are filled in from there. */
export const SHAPE: StepInfo = { id: 'shape', ask: 'How does it move?', level: 2, options: [] };
/** What every key can do beyond its shape. */
export const SHARED: StepInfo[] = [
  { id: 'touch', ask: 'What does it leave on enemies?', level: 7, options: SEEN ? TOUCHES : [] },
  { id: 'follow', ask: 'What does it set off?', level: 12, options: SEEN ? FOLLOWS : [] },
  { id: 'mastery', ask: 'How do you master it?', level: 20, options: [
    { id: 'mastery.both', name: 'Both at once', does: 'It has both of its shapes together.' },
    { id: 'mastery.twice', name: 'Twice', does: 'Use it two times before it has to rest.' },
  ] },
];
export const HEART: StepInfo[] = [
  { id: 'heart1', ask: 'What feeds you?', level: 4, options: SEEN ? HEART1 : [] },
  { id: 'heart2', ask: 'Where do you stand?', level: 9, options: SEEN ? HEART2 : [] },
  { id: 'heart3', ask: 'What if it goes wrong?', level: 14, options: SEEN ? HEART3 : [] },
  { id: 'heart4', ask: 'How do touches behave?', level: 19, options: SEEN ? HEART4 : [] },
  { id: 'heart5', ask: 'What do follow-ups give you?', level: 25, options: SEEN ? HEART5 : [] },
];
