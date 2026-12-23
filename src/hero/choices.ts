import type { Role } from './forms';

// The choices every class shares: what an ability leaves on enemies, and what it sets off. Words only; what they do is in touch.ts and heart.ts.
// Ids are stored in saves. Never rename one, and never use an old one for something else.

export type TouchId = 'touch.alight' | 'touch.held' | 'touch.marked';
export type FollowId = 'follow.burst' | 'follow.break' | 'follow.quicken';
export interface Choice<I extends string = string> { id: I; name: string; does: string }

export const TOUCHES: Choice<TouchId>[] = [
  { id: 'touch.alight', name: 'Alight', does: 'Enemies it reaches burn for a few seconds.' },
  { id: 'touch.held', name: 'Held', does: 'Enemies it reaches are stopped for a moment, then slowed.' },
  { id: 'touch.marked', name: 'Marked', does: 'Your plain attacks on those it reaches give more energy.' },
];
export const FOLLOWS: Choice<FollowId>[] = [
  { id: 'follow.burst', name: 'Burst', does: 'Striking someone burning, the fire leaps to everyone near.' },
  { id: 'follow.break', name: 'Break', does: 'Striking someone held throws them back with a hard blow.' },
  { id: 'follow.quicken', name: 'Quicken', does: 'Striking someone marked, your other abilities return sooner.' },
];
/** The touch each follow-up answers. */
export const ANSWERS: Record<FollowId, TouchId> = { 'follow.burst': 'touch.alight', 'follow.break': 'touch.held', 'follow.quicken': 'touch.marked' };

/** What the player chose, as touch.ts asks for it. `move` is the ability's. */
export interface Chosen { touch(move: string): TouchId | undefined; follow(move: string): FollowId | undefined; has(id: HeartId): boolean }

/** Choices by role, for tests and for `?build=around:held,arrive:alight.break`: a touch, a follow-up, or both with a dot between. `heart:rhythm.thick` for the Heart. */
export function trial(text: string, roleOf: (move: string) => Role | undefined): Chosen {
  const all = new Map(text.split(',').map((part) => { const [role, ids = ''] = part.split(':'); return [role, ids.split('.')] as const; }));
  const find = <I extends string>(list: Choice<I>[], move: string) => { const ids = all.get(roleOf(move) ?? ''); return list.find((c) => ids?.includes(c.id.split('.')[1]))?.id; };
  return { touch: (move) => find(TOUCHES, move), follow: (move) => find(FOLLOWS, move), has: (id) => !!all.get('heart')?.includes(id.slice(6)) };
}

export type HeartId = `heart.${'rhythm' | 'closecall' | 'overflow' | 'rooted' | 'momentum' | 'thick' | 'need' | 'payback' | 'notyet' | 'spreading' | 'selfanswer' | 'finisher' | 'blaze' | 'shared' | 'brink'}`;
// The Heart: how the hero fights, whichever abilities are on the keys. Five steps, one of three each. What they do is in heart.ts, the fourth step in touch.ts.
/** What feeds you? */
export const HEART1: Choice<HeartId>[] = [
  { id: 'heart.rhythm', name: 'Rhythm', does: 'Finish a chain of attacks and your next ability is free.' },
  { id: 'heart.closecall', name: 'Close Call', does: 'Dodging through a blow fills your energy.' },
  { id: 'heart.overflow', name: 'Overflow', does: 'At full energy, an ability spends it all and grows huge.' },
];
/** Where do you stand? */
export const HEART2: Choice<HeartId>[] = [
  { id: 'heart.rooted', name: 'Rooted', does: 'Stand still for a moment and blows no longer interrupt you.' },
  { id: 'heart.momentum', name: 'Momentum', does: 'Keep running and your next attack lands heavily.' },
  { id: 'heart.thick', name: 'In the Thick', does: 'Energy pours back while three enemies are close.' },
];
/** What if it goes wrong? */
export const HEART3: Choice<HeartId>[] = [
  { id: 'heart.need', name: 'Burning Need', does: 'Without enough energy, abilities cost health instead.' },
  { id: 'heart.payback', name: 'Payback', does: 'Strike back soon after a wound to win health back.' },
  { id: 'heart.notyet', name: 'Not Yet', does: 'Once a fight, a blow that would beat you leaves you standing.' },
];
/** How do touches behave? */
export const HEART4: Choice<HeartId>[] = [
  { id: 'heart.spreading', name: 'Spreading', does: 'A touch jumps to the nearest enemy when its bearer falls.' },
  { id: 'heart.selfanswer', name: 'Self-Answer', does: 'An ability can also set off its own touch.' },
  { id: 'heart.finisher', name: 'Finisher', does: 'The last attack of a chain leaves the touch you used last.' },
];
/** What do follow-ups give you? */
export const HEART5: Choice<HeartId>[] = [
  { id: 'heart.blaze', name: 'Blaze', does: 'Three follow-ups in a row make every ability ready again.' },
  { id: 'heart.shared', name: 'Shared Light', does: 'Each follow-up mends you and your party.' },
  { id: 'heart.brink', name: 'On the Brink', does: 'At low health, plain attacks set off touches too.' },
];
