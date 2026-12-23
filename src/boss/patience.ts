/**
 * Help for someone who is stuck at a boss. The first tries are as hard as they are for everybody. From the third fall on the boss takes more time over
 * everything: warnings stand longer before each blow and the pauses between moves grow, a little more with each fall, until it is beaten. Its blows also
 * hurt a little less, so there are more of them to learn from. Its moves stay the same, so what is learnt this way holds for every later fight. Kept with the saved game, because someone stuck goes away to come back stronger.
 */
export const PATIENCE = {
  /** Falls before the help begins. */ after: 3,
  /** Speed and damage taken off by each fall from then on, and how many of them count. */ each: 0.1, softer: 0.13, most: 4,
};

const falls = new Map<string, number>();
const changed = () => patience.keep?.(Object.fromEntries(falls));

export const patience = {
  fell(boss: string) { falls.set(boss, (falls.get(boss) ?? 0) + 1); changed(); },
  beaten(boss: string) { if (falls.get(boss)) { falls.set(boss, 0); changed(); } }, // written as 0: the saved game puts back what is only left out
  /** How many steps of help it gives now. */
  steps: (boss: string) => Math.max(0, Math.min(PATIENCE.most, (falls.get(boss) ?? 0) - PATIENCE.after + 1)),
  /** Share of its usual speed. */
  pace: (boss: string) => 1 - PATIENCE.each * patience.steps(boss),
  /** Share of its usual damage. */
  force: (boss: string) => 1 - PATIENCE.softer * patience.steps(boss),
  fill(saved: unknown) { falls.clear(); if (saved && typeof saved === 'object') for (const [boss, n] of Object.entries(saved)) if (Number.isInteger(n) && n > 0) falls.set(boss, n); },
  /** Set by whoever saves the game. */
  keep: undefined as ((all: Record<string, number>) => void) | undefined,
};
