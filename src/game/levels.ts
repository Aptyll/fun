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

/** What a level brings besides strength. form: a choice between two forms. second: an ability may have both. rank: one ability grows stronger. */
export type Gift = 'form' | 'guard' | 'call' | 'rank' | 'second';
export const GIFTS: Record<number, Gift> = {
  2: 'form', 3: 'guard', 4: 'form', 5: 'call', 6: 'form', 7: 'form', 8: 'form', 9: 'form',
  10: 'rank', 11: 'rank', 12: 'rank', 13: 'second', 14: 'rank', 15: 'rank', 16: 'second', 17: 'rank', 18: 'rank', 19: 'second', 20: 'rank', 21: 'rank',
  22: 'second', 23: 'rank', 24: 'rank', 25: 'rank', 26: 'second', 27: 'rank', 28: 'rank', 29: 'rank', 30: 'second',
};

/** Share of health and damage each level after the first adds. */
export const EACH = 0.02;
/** What each rank does for its ability, and how many one ability can take. */
export const RANK = { most: 5, damage: 0.1, sooner: 0.05 };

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
/** How many times a gift has come by this level. */
export const given = (gift: Gift, level: number) => Object.entries(GIFTS).filter(([at, g]) => g === gift && +at <= level).length;
/** The level at which an ability is learned, or 1 for those known from the start. */
export const learnedAt = (role: string) => +(Object.entries(GIFTS).find(([, g]) => g === role)?.[0] ?? 1);
