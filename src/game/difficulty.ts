/**
 * How hard the game is, all in one place. Everything can be seen coming and dodged, so these change what a mistake costs and how soon the next
 * attack comes, never how long a warning lasts. Measured with tools/balance.mjs, targets in docs/BALANCE.md.
 */
export const DIFFICULTY = {
  /** Damage of every enemy and of both bosses is multiplied by these. */
  harm: 1.4, bossHarm: 1.8,
  /** The most one blow of a boss may take, as a share of the hero's full health, so that a healthy hero with unlucky gear is never felled at once. */
  most: 0.7,
  /** How fast enemies are ready to attack again, and how fast bosses are between two moves. 1.3 waits a quarter less. */
  tempo: 1.35, bossTempo: 1.3,
  /** One of them may attack at any time, and one more for every so many that are awake. Their blows still land apart, see `turn` in enemies.ts. */
  crowd: 2,
  /** Levels each map adds to the one before it, for enemies and for what lies in chests, because the hero arrives with better gear. */
  climb: 2,
  /** Health each party member adds to the enemies and bosses they fight, as a share: about what that member's own blows take away again. */
  party: 0.25,
  /** Shares by which each level raises an enemy's damage and its health. `bulk` is what gear gains per level too, so fights last as long as on the first map. */
  sting: 0.75, bulk: 0.235,
  /** Beyond level `late` gear, sets and abilities multiply each other, so each level there raises both by this share once more. */
  late: 10, lateSting: 0.04, lateBulk: 0.04,
};

/** Times the health and times the damage an enemy of this level has, compared with level 1. */
export const toughness = (level: number) => (1 + DIFFICULTY.bulk * (level - 1)) * (1 + DIFFICULTY.lateBulk * Math.max(0, level - DIFFICULTY.late));
export const fierceness = (level: number) => (1 + DIFFICULTY.sting * (level - 1)) * (1 + DIFFICULTY.lateSting * Math.max(0, level - DIFFICULTY.late));
