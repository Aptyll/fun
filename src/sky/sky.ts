import type { MapDef, Mood } from '../maps/map';
import { type FullMood, fullMood, mixMood } from './blend';

/** One time of day: held for `hold` minutes, then turning into the next over `turn` minutes. */
export interface Hour { name: string; mood: Mood; hold: number; turn: number }
/** How a map's light changes while it is played. The first hour is its usual look, and a new game starts there. */
export interface SkyPlan { day: Hour[] }

/** For tests and links: `?time=night` holds one time of day. */
const asked = new URLSearchParams(globalThis.location?.search ?? '');
let clock = 0; // minutes played; runs on when the hero travels

/** The light over one map right now. `live` is the mood everything draws with; it is changed in place. */
export class Sky {
  readonly live: FullMood;
  private hours: { name: string; mood: FullMood; hold: number; turn: number }[];
  private held = asked.get('time');

  constructor(map: MapDef) {
    this.live = fullMood(map.mood);
    this.hours = (map.sky?.day ?? []).map((h) => ({ ...h, mood: fullMood(h.mood) }));
    this.blend();
  }

  /** Lets `dt` seconds pass. */
  advance(dt: number) {
    clock += dt / 60;
    this.blend();
  }

  /** Stays at one time of day, or lets time run again when called without a name. */
  hold(name?: string) { this.held = name ?? null; this.blend(); }

  private blend() {
    const { hours, live } = this, stay = hours.find((h) => h.name === this.held);
    if (stay) return mixMood(live, stay.mood, stay.mood, 0);
    if (hours.length < 2) return;
    let t = clock % hours.reduce((s, h) => s + h.hold + h.turn, 0), i = 0;
    while (t >= hours[i].hold + hours[i].turn) { t -= hours[i].hold + hours[i].turn; i++; }
    const h = hours[i], k = Math.max(0, t - h.hold) / h.turn;
    mixMood(live, h.mood, hours[(i + 1) % hours.length].mood, k * k * (3 - 2 * k));
  }
}
