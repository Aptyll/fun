// The climb from level 1 to 30: how much each level asks for and what it gives. Only numbers, no graphics and no storage.
// How the numbers were found: docs/LEVELS.md.

export const CAP = 30;

/** Experience is this share of the full health of every enemy beaten, added up. Tougher enemies on later walks are therefore worth more by themselves. */
const SHARE = 0.3;
/**
 * TOTAL[n] is what level n + 2 asks for, counted from the very start. Players keep the total and not the level, so raising a number here can take
 * a level away from someone: change them only downwards, or change SHARE, which touches only what is still to come.
 */
export const TOTAL = [
  50, 150, 350, 700, 1200, 2000, 3200, 4800, 7000, // levels 2 to 10: the first walk along the road
  21500, 36000, 52500, 72000, 94000, 120000, 145000, 175000, 210000, 245000, 285000, 325000, 375000, 425000, 485000, 550000, 615000, 690000, 770000, 855000,
];

/**
 * The levels that bring an ability: the role it is for, and whether it is the first or a second one for that key. Every other level brings a spark,
 * which lights a step on a key's path. See docs/ABILITIES.md.
 */
export const LEARNED: Record<number, { role: string; second?: true }> = {
  3: { role: 'guard' }, 5: { role: 'call' },
  10: { role: 'around', second: true }, 13: { role: 'arrive', second: true }, 16: { role: 'ahead', second: true }, 19: { role: 'guard', second: true }, 22: { role: 'call', second: true },
};

/** Share of health and damage each level after the first adds. */
export const EACH = 0.02;

/** No single enemy counts for more than this on the first walk, so an elite or a boss is worth a good part of a level and not several. */
const MOST = { enemy: 600, boss: 1500 };
/** Experience for beating someone with this much health. `times`: how much more health everyone has here than on the first walk. */
export const worth = (health: number, boss: boolean, times = 1) => SHARE * Math.min(MOST[boss ? 'boss' : 'enemy'] * times, health);

/** Level for this much experience. */
export const levelOf = (earned: number) => 1 + TOTAL.filter((n) => n <= earned).length;
/** Experience since this level began, and how much the next one takes. Null at the last level. */
export function experienceOf(earned: number) {
  const level = levelOf(earned), from = TOTAL[level - 2] ?? 0;
  return level >= CAP ? null : { have: Math.floor(earned - from), need: TOTAL[level - 1] - from };
}
/** Sparks a hero of this level has been given. */
export const sparksBy = (level: number) => Math.max(0, level - 1 - Object.keys(LEARNED).filter((at) => +at <= level).length);
/** The level at which an ability is learned, or 1 for those known from the start. */
export const learnedAt = (role: string, second = false) => +(Object.entries(LEARNED).find(([, l]) => l.role === role && !!l.second === second)?.[0] ?? 1);
