import type { Combat } from '../game/combat';
import type { Hero } from './hero';

/**
 * What good fighting gives back, so that a hero who is hurt wins health by pressing on and not by waiting. Shares are of the hero's full health,
 * so it means the same at every level. Gear adds to it (`healthOnKill`).
 */
export const PAYBACK = {
  /** For beating a small enemy, a big one and an elite, and for breaking a balance. */
  small: 0.03, big: 0.05, elite: 0.1, broke: 0.05,
  /** A dodge begun so late, in seconds before the blow, is a narrow one. The attacker stumbles over its own blow and loses this share of its balance; the hero gains energy. */
  narrow: 0.2, trips: 0.25, energy: 15,
};

/** Health for breaking and beating enemies, and the reward for dodging at the last moment. */
export class Payback {
  private dodged = false; // one reward for each dodge

  constructor(hero: Hero, combat: Combat) {
    combat.on('act', ({ hero: by, move }) => { if (by === hero && move === 'roll') this.dodged = false; });
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || hero.doing !== 'roll' || this.dodged || hero.moveAge > PAYBACK.narrow || (blow.power ?? 1) < 0.5) return; // standing mist is no blow
      this.dodged = true;
      hero.energy.gain(PAYBACK.energy);
      blow.from?.balance?.trip(PAYBACK.trips);
      combat.narrow(hero);
    });
    combat.on('break', ({ target, from }) => { if (from === hero && target.side === 'enemy' && !hero.down) this.mend(hero, combat, PAYBACK.broke, target.pos.y + target.height * 0.6, target); });
    combat.on('death', ({ target }) => {
      if (target.side !== 'enemy' || hero.down) return;
      const elite = (target as { elite?: boolean }).elite, share = elite ? PAYBACK.elite : target.balance ? PAYBACK.big : PAYBACK.small;
      if (share === PAYBACK.small) hero.health.heal(hero.health.max * share); else this.mend(hero, combat, share, target.pos.y + target.height * 0.6, target);
    });
  }

  /** The bigger gifts can be seen: light flies from the enemy to the hero. Nobody unhurt is bothered with it. */
  private mend(hero: Hero, combat: Combat, share: number, y: number, { pos }: { pos: Hero['pos'] }) {
    if (hero.health.ratio > 0.995) return;
    hero.health.heal(hero.health.max * share);
    combat.fx.mend(pos.clone().setY(y), hero.pos.clone().setY(hero.pos.y + 1.1));
  }
}
