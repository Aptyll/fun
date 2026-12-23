import { read, write } from '../game/save';
import { FADE, lookOf, TREATS, type PetLook, type Treat } from './plan';

type Counts = Record<Treat, number>;
const none = () => Object.fromEntries(TREATS.map((t) => [t, 0])) as Counts;
const amount = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** What the owlet has eaten and what is left for it. Shared by all heroes, and stored at every change. */
export class Larder {
  /** It has joined the hero. */ met = false;
  /** Treats eaten so far. */ fed = 0;
  /** Treats carried. */ pouch = none();
  /** What it ate lately, which decides how it looks. */ taste = none();
  /** Chests that gave their treat, so a second hero opening the same ones brings no more. */ private given = new Set<string>();
  private watchers: (() => void)[] = [];

  constructor(private keep = true) {
    const o = keep ? read('pet', [(o) => o]) as Record<string, unknown> | null : null;
    if (!o || Array.isArray(o)) return;
    const counts = (x: unknown) => { const c = none(); if (x && typeof x === 'object') for (const t of TREATS) c[t] = amount((x as Record<string, unknown>)[t]); return c; };
    this.met = o.met === true;
    this.fed = Math.floor(amount(o.fed));
    this.pouch = counts(o.pouch); this.taste = counts(o.taste);
    for (const t of TREATS) this.pouch[t] = Math.floor(this.pouch[t]);
    if (Array.isArray(o.given)) for (const id of o.given) if (typeof id === 'string') this.given.add(id);
  }

  get look(): PetLook { return lookOf(this.fed, this.taste); }
  get carried() { return TREATS.reduce((n, t) => n + this.pouch[t], 0); }
  watch(run: () => void) { this.watchers.push(run); }

  meet() { if (!this.met) { this.met = true; this.changed(); } }
  gain(t: Treat, n = 1) { this.pouch[t] += n; this.changed(); }
  /** True the first time for each chest. */
  once(chest: string) { if (this.given.has(chest)) return false; this.given.add(chest); this.changed(); return true; }

  /** It eats one. False when there is none. */
  feed(t: Treat) {
    if (!this.pouch[t]) return false;
    this.pouch[t]--; this.fed++;
    for (const k of TREATS) this.taste[k] = +(this.taste[k] * FADE + (k === t ? 1 : 0)).toFixed(4);
    this.changed();
    return true;
  }

  private changed() {
    const { met, fed, pouch, taste, given } = this;
    if (this.keep) write('pet', { version: 1, met, fed, pouch, taste, given: [...given].slice(-400) });
    this.watchers.forEach((w) => w());
  }
}
