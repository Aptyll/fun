import type { Bonus, Stats } from '../game/stats';
import type { QuestLog } from './log';

/** What each main quest leaves the hero for good, by its name in the save. Hearthwick took the place of "Light the road", so the two share one gain: nobody has it twice, and nobody loses it. */
const GAINS: Record<string, { bonus: Bonus; earned: (log: QuestLog) => boolean }> = {
  road: { bonus: { add: { health: 20 } }, earned: (log) => log.reached('road', 2) || log.reached('village:hearthwick', 1) },
  bell: { bonus: { add: { armour: 10 } }, earned: (log) => log.reached('bell', 4) },
  water: { bonus: { add: { healthOnKill: 3 } }, earned: (log) => log.reached('water', 3) },
  ship: { bonus: { more: { moveSpeed: 0.06 } }, earned: (log) => log.reached('ship', 4) },
  glass: { bonus: { more: { damage: 0.15 } }, earned: (log) => log.reached('glass', 3) },
};

/** Gives the hero everything the saved quests have earned, whichever land they stand in. Call it at the start and after a quest ends; again does no harm. */
export function giveGains(stats: Stats, log: QuestLog) {
  for (const [id, { bonus, earned }] of Object.entries(GAINS)) if (earned(log)) stats.set(`quest:${id}`, bonus);
}
