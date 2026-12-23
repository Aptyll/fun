import type { QuestLog } from './log';

/** What the player is told about a quest. The conversation that offers it shows these words, so keep each to one short sentence. */
export interface QuestPlan {
  /** Name in the save. Never rename it. */
  id: string;
  title: string;
  /** Who needs it, and what for. */
  why: string;
  /** What to do. */
  aim: string;
  /** What the hero gains, in words. */
  reward: string;
}

export interface Quest extends QuestPlan {
  readonly taken: boolean;
  readonly done: boolean;
  /** Again and again does no harm. */
  accept(): void;
  /** Also right for a hero who did it before anyone asked. */
  finish(): void;
}

/** A quest that is asked for and finished, such as a favour for one villager. `gain` gives what it leaves behind, and runs again on every visit, so it must set and never add. */
export function quest(log: QuestLog, plan: QuestPlan, gain = () => {}): Quest {
  const to = (step: number) => { if (log.reached(plan.id, step)) return false; log.of(plan.id).step = step; log.save(); return true; };
  const q = { ...plan, get taken() { return log.reached(plan.id, 1); }, get done() { return log.reached(plan.id, 2); }, accept() { to(1); }, finish() { if (to(2)) gain(); } };
  if (q.done) gain();
  return q;
}
