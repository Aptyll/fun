import type { Role } from './forms';

// The choices every class shares: what an ability leaves on enemies, and what it sets off. Words only; what they do is in touch.ts.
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
  { id: 'follow.burst', name: 'Burst', does: 'Striking someone alight, the fire leaps to everyone near.' },
  { id: 'follow.break', name: 'Break', does: 'Striking someone held throws them back with a hard blow.' },
  { id: 'follow.quicken', name: 'Quicken', does: 'Striking someone marked, your other abilities return sooner.' },
];
/** The touch each follow-up answers. */
export const ANSWERS: Record<FollowId, TouchId> = { 'follow.burst': 'touch.alight', 'follow.break': 'touch.held', 'follow.quicken': 'touch.marked' };

/** What the player chose, as touch.ts asks for it. `move` is the ability's. */
export interface Chosen { touch(move: string): TouchId | undefined; follow(move: string): FollowId | undefined }

/** Choices by role, for tests and for `?build=around:held,arrive:alight.break`: a touch, a follow-up, or both with a dot between. */
export function trial(text: string, roleOf: (move: string) => Role | undefined): Chosen {
  const all = new Map(text.split(',').map((part) => { const [role, ids = ''] = part.split(':'); return [role, ids.split('.')] as const; }));
  const find = <I extends string>(list: Choice<I>[], move: string) => { const ids = all.get(roleOf(move) ?? ''); return list.find((c) => ids?.includes(c.id.split('.')[1]))?.id; };
  return { touch: (move) => find(TOUCHES, move), follow: (move) => find(FOLLOWS, move) };
}
