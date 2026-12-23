// Every number that decides how much the adventurers weigh in the player's game. They make the world feel lived in; they never play it for the player.

export const RULES = {
  /** Damage of their blows: this share of what a hero of their level deals with a plain sword. */ damage: 0.25,
  /** Health at level 1. It grows as fast as the blows of enemies do. */ health: 110,
  /** Metres: how near a fight must be for them to notice, and how far they go after it from where they stood. */ notice: 13, leash: 16,
  /** Seconds on the ground before they get up by themselves, once no enemy is awake near them. */ rest: 9,
  /** Share of health they get up with. */ risen: 0.6,
  /** Metres a second: strolling, on their way, catching up with the one they follow. */ stroll: 2.1, walk: 3.7, run: 6.6, haste: 8,
  /** Levels between them and the hero beyond which they would rather not travel together. */ apart: 6,
  /** Fights won side by side before someone asks to come along, metres they stand from the hero then, and seconds before anybody asks again. */ fights: 2, asking: 9, between: 600,
  /** Seconds before they react to a marked place on the ground. */ react: 0.35,
  /** Seconds they do not ask again after no answer, and after a no. */ ignored: 900, declined: 1800,
} as const;
