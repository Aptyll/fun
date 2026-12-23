import type { Blow } from './combat';

/**
 * How steady a fighter stands. Every blow wears its balance down, a heavy one far more, and when nothing is left it breaks: whatever it was doing stops
 * and it stands open for a moment. It is the same for big enemies, elites and bosses, and never grows with gear or level, so the rhythm of a fight stays.
 * Small enemies have none: any blow throws them. The rules, and how to add it to an enemy: docs/BALANCE-BREAK.md.
 */
export const BREAK = {
  /** A blow of power 1 wears off 1, and it grows with the square: the slam that ends a chain wears off about three times as much as the first swing. */
  heavy: 2,
  /** Blows caused by other blows count this much. */
  echo: 0.5,
  /** Hitting an enemy that is winding up counts this much more. Whoever dares to stay and strike is paid for it. */
  daring: 1.5,
  /** Damage an open enemy takes, unless it has a rule of its own for that. */
  gain: 1.3,
  /** Left alone for so many seconds, it finds its feet again: this share of its balance each second. */
  rest: 3, mends: 0.25,
  /** Landing a blow on the hero steadies it: this share of what was worn off comes back. Trading blows is a poor way to break anyone. */
  lands: 0.4,
  /** Each break makes the next one this much harder, up to a limit, so nobody can be kept helpless. */
  wiser: 1.25, most: 1.95,
  /** An elite's balance, times that of a plain one, and that of an elite of a small kind. */
  elite: 1.8, small: 8, smallOpens: 1.6,
  /** A boss: how much it takes, how long it stands open, and its own pace of finding its feet, slow enough to forgive running from a big blow. */
  boss: { size: 34, opens: 3, gain: 1 }, bossPace: { rest: 4, mends: 0.06 },
} as const;

/** `size`: how much it takes. A full chain with any blade is worth about 5. `opens`: seconds it stands open. */
export interface Sturdy { size: number; opens: number; /** Damage it takes meanwhile, where its own rules already say so: 1. */ gain?: number }

export class Balance {
  /** Seconds it still stands open. */
  left = 0;
  /** What is worn off so far. */
  worn = 0;
  /** It can't break right now, for example in the middle of a jump. It still wears, and the next blow afterwards may be the one. */
  firm = false;
  /** Share of each blow that counts, for one whose shell is shut. */
  takes = 1;
  /** How often it broke. */
  times = 0;
  private since = 0;
  private lasts: number;

  constructor(private readonly rule: Sturdy, private readonly pace: { rest: number; mends: number } = BREAK) { this.lasts = rule.opens; }

  get open() { return this.left > 0; }
  get size() { return this.rule.size * Math.min(BREAK.most, BREAK.wiser ** this.times); }
  get opens() { return this.rule.opens; }
  /** Times the damage of a blow that lands now. */
  get gain() { return this.open ? this.rule.gain ?? BREAK.gain : 1; }
  /** 0 steady, 1 about to break. While open it runs back to 0 with the time that is left. */
  get ratio() { return this.open ? this.left / this.lasts : Math.min(1, this.worn / this.size); }

  /** Takes a blow. True when this one broke it. */
  bear(blow: Blow, power: number, daring: boolean) {
    if (this.open || blow.lingering) return false;
    const worn = (blow.wear ?? 1) * power ** BREAK.heavy * (blow.echo ? BREAK.echo : 1) * (daring ? BREAK.daring : 1) * this.takes;
    if (worn <= 0) return false;
    this.worn += worn;
    this.since = 0;
    if (this.worn < this.size || this.firm) return false;
    this.times++;
    this.give(this.rule.opens);
    return true;
  }

  /** Stands open for so many seconds, whatever the reason. */
  give(seconds: number) { this.worn = 0; this.left = this.lasts = seconds; }

  /** Its blow met nothing: it stumbles, and this share of its balance goes. That alone never breaks it: the next blow does. */
  trip(share: number) { if (!this.open && this.takes) { this.worn = Math.max(this.worn, Math.min(this.size * 0.97, this.worn + this.size * share)); this.since = 0; } }

  /** It landed a blow. */
  steady() { if (!this.open) this.worn *= 1 - BREAK.lands; }

  /** Finds its feet at once, for a new part of a fight. What is worn off stays. */
  stand() { this.left = 0; }

  /** Steady again, as at the start of a fight. */
  reset() { this.worn = this.left = this.times = this.since = 0; }

  update(dt: number) {
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); return; }
    if ((this.since += dt) > this.pace.rest) this.worn = Math.max(0, this.worn - this.pace.mends * this.size * dt);
  }
}
