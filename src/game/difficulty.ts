/**
 * How hard the game is, all in one place. Everything can be seen coming and dodged, so these change what a mistake costs and how soon the next
 * attack comes, never how long a warning lasts. Measured with tools/balance.mjs, targets in docs/BALANCE.md.
 */
export const DIFFICULTY = {
  /** Damage of every enemy and of both bosses is multiplied by these. */
  harm: 2.1, bossHarm: 1.75,
  /** How fast enemies are ready to attack again, and how fast bosses are between two moves. 1.3 waits a quarter less. */
  tempo: 1.35, bossTempo: 1.3,
  /** One of them may attack at any time, and one more for every so many that are awake. Their blows still land apart, see `turn` in enemies.ts. */
  crowd: 2,
  /** Levels each map adds to the one before it, for enemies and for what lies in chests, because the hero arrives with better gear. */
  climb: 2,
  /** Shares by which each level raises an enemy's damage and its health. `bulk` is what gear gains per level too, so fights last as long as on the first map. */
  sting: 0.3, bulk: 0.22,
};
