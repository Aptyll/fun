import { ATTACKS } from './attacks';
import type { Move } from './moves';
import { STYLE_ATTACKS, STYLES } from './styles';

/** What each ability takes. Anything not listed is free, above all the dodge: getting out of the way must never fail. */
export const COST: Partial<Record<Move, number>> = { whirl: 20, leap: 25, wave: 20, guard: 15, star: 40 };
/**
 * `rate`: energy that returns each second, and `rest` out of a fight. `blow`: what a plain attack brings when it lands, times how heavy it is.
 * A player who mixes attacks and abilities hardly notices the limit; one who uses nothing but abilities runs dry.
 */
export const ENERGY = { max: 100, rate: 4, rest: 14, blow: 5 };

/** The plain attacks of every kind of blade, and how heavy each one is. */
const PLAIN = new Map<string, number>(Object.values(STYLES).flatMap((s) => s.chain).map((m) => [m, ({ ...ATTACKS, ...STYLE_ATTACKS } as Record<string, { damage: number }>)[m].damage]));

/** What abilities are paid with. It returns by itself, and faster by landing plain attacks. */
export class Energy {
  readonly max = ENERGY.max;
  current = ENERGY.max;
  /** Runs when an ability was asked for that there is not enough energy for. */
  short: (move: Move) => void = () => {};
  private fed = false; // this attack has already brought its share, however many it hit

  get ratio() { return this.current / this.max; }
  cost(move: Move) { return COST[move] ?? 0; }
  enough(move: Move) { return this.current >= this.cost(move); }
  fill() { this.current = this.max; }

  /** A move begins. `free` for one that costs nothing this time. */
  spend(move: Move, free = false) { this.fed = false; if (!free) this.current = Math.max(0, this.current - this.cost(move)); }

  /** A blow of the hero's own landed on an enemy. */
  landed(kind: string) {
    const weight = PLAIN.get(kind);
    if (this.fed || weight === undefined) return;
    this.fed = true;
    this.gain(ENERGY.blow * weight);
  }

  gain(n: number) { this.current = Math.min(this.max, this.current + n); }

  update(dt: number, fighting: boolean) { this.gain((fighting ? ENERGY.rate : ENERGY.rest) * dt); }
}
