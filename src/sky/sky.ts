import * as THREE from 'three';
import type { MapDef, Mood } from '../maps/map';
import { type FullMood, fullMood, mixMood } from './blend';

/** One time of day: held for `hold` minutes, then turning into the next over `turn` minutes. */
export interface Hour { name: string; mood: Mood; hold: number; turn: number }
/** Weather that comes once in every stretch of `every` minutes and stays for `last`. `during` limits it to some hours by name. */
export interface Spell { every: number; last: number; power?: number; during?: string[] }
export type Weather = 'rain' | 'gust' | 'fog';
/** How a map's light changes while it is played. The first hour is its usual look, and a new game starts there. */
export interface SkyPlan { day?: Hour[]; weather?: Partial<Record<Weather, Spell>> }

const KINDS: Weather[] = ['rain', 'gust', 'fog'];
const CALM = 3; // minutes of settled weather at the start of a game
const SETTLE = 8, SOAK = 12, DRY = 45; // seconds for weather to come and go, and for the ground to get wet and dry
/** For tests and links: `?time=night&weather=rain,fog` holds a time of day and a kind of weather. */
const asked = new URLSearchParams(globalThis.location?.search ?? '');

// the world's clock and weather run on when the hero travels
let clock = 0;
const seed = asked.has('still') ? 0.5 : Math.random();
const now = { rain: 0, gust: 0, fog: 0, wet: 0, run: 0 };

const { smoothstep, lerp } = THREE.MathUtils;
const toward = (a: number, b: number, dt: number, seconds: number) => b + (a - b) * Math.exp(-dt / seconds);
const grey = new THREE.Color();
/** Drains colour toward a cool grey of the same brightness. */
function dull(c: THREE.Color, k: number, dim = 1) {
  const l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
  c.lerp(grey.setRGB(l * 0.90, l * 0.98, l * 1.16), k).multiplyScalar(dim);
}

/** The light and weather over one map right now. `live` is the mood everything draws with; it is changed in place. */
export class Sky {
  readonly live: FullMood;
  /** Each 0 to 1. `gust` rises and falls within a windy spell, `wet` lags behind `rain`, `run` is how far the extra wind has blown. */
  readonly weather: Readonly<typeof now> = now;
  /** The last word on light and weather, for scenes: may change both in place. Called every frame while set. */
  touch: ((mood: FullMood, weather: typeof now) => void) | null = null;
  /** What lies over a map for a long time, such as a village without its light. Runs before `touch`. */
  veil: ((mood: FullMood) => void) | null = null;
  /** The light of a world event passing over, such as a storm of stars: changes the mood in place, before `touch`. Rain and fog keep away while it is set. */
  event: ((mood: FullMood) => void) | null = null;
  private hours: { name: string; mood: FullMood; hold: number; turn: number }[];
  private spells: Partial<Record<Weather, Spell>>;
  private time = asked.get('time');
  private kinds = asked.get('weather')?.split(',') ?? null;
  /** An hour the map keeps to for now, such as the dusk over a sleeping village. Null lets time run. */
  keeps: string | null = null;
  private rush = 0; // minutes still to hurry through
  private at: { from: string; to: string; k: number } = { from: '', to: '', k: 0 };

  constructor(map: MapDef) {
    this.live = fullMood(map.mood);
    const day = map.sky?.day?.length ? map.sky.day : [{ name: 'always', mood: map.mood, hold: 1, turn: 1 }];
    this.hours = day.map((h) => ({ ...h, mood: fullMood(h.mood) }));
    this.spells = map.sky?.weather ?? {};
    if (this.kinds) this.settle();
    this.blend();
  }

  /** How much of the current light belongs to a time of day, 0 to 1. Unknown names give 0. */
  share(name: string) { const { from, to, k } = this.at; return (from === name ? 1 - k : 0) + (to === name ? k : 0); }

  /** The light at one time of day, or the map's usual light when it has none by that name. */
  mood(name: string): FullMood { return (this.hours.find((h) => h.name === name) ?? this.hours[0]).mood; }

  /** Lets `dt` seconds pass. */
  advance(dt: number) {
    const hurry = Math.min(this.rush, dt / 3);
    this.rush -= hurry;
    clock += dt / 60 + hurry;
    for (const w of KINDS) now[w] = toward(now[w], this.want(w), dt, SETTLE);
    for (const w of KINDS) if (now[w] < 0.004) now[w] = 0;
    now.wet = now.rain > now.wet ? toward(now.wet, now.rain, dt, SOAK) : toward(now.wet, now.rain, dt, DRY);
    if (now.wet < 0.004) now.wet = 0;
    now.run += now.gust * dt * 6;
    this.blend();
  }

  /** Stays at one time of day and one set of weather, at once. Without a name, time or weather runs freely again. */
  hold(time?: string, weather?: string) {
    this.time = time ?? null;
    this.kinds = weather?.split(',') ?? null;
    this.settle();
    this.blend();
  }

  /** Lets time run from the start of an hour, such as the evening on which a village wakes. It is always the next one, so the clock never runs back. */
  begin(name: string) {
    const i = this.hours.findIndex((h) => h.name === name), long = (h: { hold: number; turn: number }[]) => h.reduce((s, { hold, turn }) => s + hold + turn, 0), day = long(this.hours);
    this.keeps = null;
    if (i < 0) return;
    const start = long(this.hours.slice(0, i));
    clock = start + Math.max(0, Math.ceil((clock - start) / day)) * day;
    this.rush = 0;
    this.blend();
  }

  /** Hurries through to the next time of day. */
  nextHour() {
    const { i, t } = this.locate(clock), h = this.hours[i];
    this.time = null;
    if (t < h.hold) clock += h.hold - t;
    this.rush = h.turn - Math.max(0, t - h.hold);
  }

  /** Changes to the next kind of weather and stays there. After the last one, weather runs freely again. */
  nextWeather() {
    const i = this.kinds ? KINDS.indexOf(this.kinds[0] as Weather) + 1 : 0;
    this.kinds = i < KINDS.length ? [KINDS[i]] : null;
  }

  private settle() { for (const w of KINDS) now[w] = this.want(w); now.wet = now.rain; }

  private want(w: Weather): number {
    if (this.event && w !== 'gust') return 0;
    if (this.kinds) return this.kinds.includes(w) ? 1 : 0;
    const s = this.spells[w], t = clock - CALM;
    if (!s || t < 0) return 0;
    const n = Math.floor(t / s.every), r = Math.abs(Math.sin((n + 1) * 127.1 + seed * 311.7 + KINDS.indexOf(w) * 74.7) * 43758.5453) % 1, start = n * s.every + r * (s.every - s.last);
    if (t < start || t > start + s.last) return 0;
    if (s.during && !s.during.includes(this.hours[this.locate(start + CALM).i].name)) return 0;
    return (s.power ?? 1) * (w === 'gust' ? 0.6 + 0.4 * Math.sin(clock * 60 * 0.55) : 1);
  }

  private locate(t: number) {
    const { hours } = this;
    t %= hours.reduce((s, h) => s + h.hold + h.turn, 0);
    let i = 0;
    while (t >= hours[i].hold + hours[i].turn && i < hours.length - 1) { t -= hours[i].hold + hours[i].turn; i++; }
    return { i, t };
  }

  private blend() {
    const { hours, live, at } = this, stay = hours.find((h) => h.name === (this.time ?? this.keeps));
    const { i, t } = stay ? { i: hours.indexOf(stay), t: 0 } : this.locate(clock), h = hours[i], next = hours[(i + 1) % hours.length];
    const k = smoothstep(t, h.hold, h.hold + h.turn);
    at.from = h.name; at.to = next.name; at.k = k;
    mixMood(live, h.mood, next.mood, k);
    this.cloud();
    this.veil?.(live);
    this.event?.(live);
    this.touch?.(live, now);
  }

  /** What the weather does to the light. */
  private cloud() {
    const { live: m } = this, { rain, fog } = now;
    if (!rain && !fog) return;
    const veil = Math.max(rain, fog * 0.45);
    // an overcast sky: the sun fades and the light from above takes over
    m.sunPower *= 1 - 0.55 * veil;
    m.skyPower *= 1 + 0.6 * veil;
    dull(m.sun, 0.3 * veil); dull(m.sky, 0.35 * veil); dull(m.bounce, 0.4 * veil);
    m.through.multiplyScalar(1 - 0.3 * veil); // leaves keep their colour in the rain, as wet autumn leaves do
    m.edge.multiplyScalar(1 - 0.15 * veil);
    m.airlit.multiplyScalar(1 - 0.35 * veil);
    for (const c of [m.backdrop, m.pale, m.warm, m.haze]) dull(c, 0.45 * veil, 1 - 0.12 * rain);
    dull(m.deep, 0.35 * veil);
    m.lightTint.lerp(grey.setRGB(0.97, 1.0, 1.03), 0.7 * veil);
    m.glimmer.shaft.multiplyScalar(1 - veil);
    m.glimmer.mote.multiplyScalar(1 - rain);
    // lamps matter more under cloud
    m.lanternPower = lerp(m.lanternPower, Math.max(m.lanternPower, 2), veil);
  }
}
