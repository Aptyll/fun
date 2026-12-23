import { experienceOf, learnedAt, levelOf, sparksBy } from '../game/levels';
import { read, write } from '../game/save';
import type { Move } from './moves';
import type { Choice, FollowId, TouchId } from './choices';
import { HEART, type Place, SHAPE, SHARED, type StepId, type StepInfo } from './paths';

/**
 * What an ability is for. Every class has one or two of each, on the same keys, so gear can answer to "whatever strikes all around".
 * around: hits on all sides. arrive: takes the hero somewhere. ahead: travels forward. guard: protects. call: comes down where the player points.
 */
export type Role = 'around' | 'arrive' | 'ahead' | 'guard' | 'call' | 'dodge';
export interface AbilityInfo {
  move: Ability; role: Role; name: string; /** In a sentence: "your spin". */ short: string;
  /** What it does without a shape, and its picture in public/hud/, where they differ from what is usual for the role. */
  does?: string; icon?: string;
  /** Its two shapes. They must work together, since mastery can join them. */
  forms: { id: FormId; name: string; does: string }[];
}

/** An ability that can grow. */
export type Ability = Extract<Move, 'whirl' | 'leap' | 'wave' | 'guard' | 'star' | 'roll' | 'watchfire'>;
export type FormId = 'sweep' | 'unbroken' | 'hearth' | 'twice' | 'fan' | 'homing' | 'charge' | 'escape' | 'mend' | 'carry' | 'shower' | 'draw' | 'twin' | 'recall';

/** The Emberblade's. Other classes have theirs in src/classes. */
export const ABILITIES: AbilityInfo[] = [
  { move: 'whirl', role: 'around', name: 'Spin', short: 'spin', forms: [
    { id: 'sweep', name: 'Sweeping spin', does: 'Reaches much further and throws enemies back.' },
    { id: 'unbroken', name: 'Unbroken spin', does: 'Keeps turning, for three times as many blows.' },
  ] },
  { move: 'watchfire', role: 'around', name: 'Watchfire', short: 'watchfire', does: 'Sets down a fire. It strikes whenever you land a blow near it.', forms: [
    { id: 'twin', name: 'Twin fires', does: 'Two smaller fires, one on each side of you.' },
    { id: 'recall', name: 'Homeward fire', does: 'Press again: it flies back to you through all in its way.' },
  ] },
  { move: 'leap', role: 'arrive', name: 'Leap', short: 'leap', forms: [
    { id: 'hearth', name: 'Burning ground', does: 'The ground burns for four seconds where you land.' },
    { id: 'twice', name: 'Second leap', does: 'Leap again within three seconds. The second lands harder.' },
  ] },
  { move: 'wave', role: 'ahead', name: 'Ember wave', short: 'wave', forms: [
    { id: 'fan', name: 'Three waves', does: 'Spreads out in a fan.' },
    { id: 'homing', name: 'Returning wave', does: 'Turns around and strikes again on its way back to you.' },
  ] },
  { move: 'guard', role: 'guard', name: 'Ember guard', short: 'guard', forms: [
    { id: 'mend', name: 'Warming guard', does: 'Each blow you catch gives back some health.' },
    { id: 'carry', name: 'Walking guard', does: 'Lasts more than twice as long, and you can walk with it.' },
  ] },
  { move: 'star', role: 'call', name: 'Falling star', short: 'star', forms: [
    { id: 'shower', name: 'Star shower', does: 'Six smaller stars fall over a wide area.' },
    { id: 'draw', name: 'Drawing star', does: 'Pulls enemies together before it lands.' },
  ] },
  { move: 'roll', role: 'dodge', name: 'Dodge', short: 'dodge', forms: [
    { id: 'charge', name: 'Rolling charge', does: 'Knocks enemies out of your way and breaks off their attacks.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];

/** A step as the player finds it. taken: lit and chosen. open: can be chosen now. spark: comes next, but no spark is left. later: not yet. */
export interface Step extends StepInfo { state: 'taken' | 'open' | 'spark' | 'later'; taken?: string; /** Choosing costs no spark, because the key is lit this far already. */ free: boolean }

/**
 * `earned` is the experience, see src/game/levels.ts. `picked`: the shape of each ability. `tried`: learned abilities used at least once.
 * `lit`: the steps each place has a spark in. `chosen`: what each ability does in the shared steps. `keys`: the ability on a key with two. `heart`: the passives.
 * Any of them may hold names this version does not know; they are kept.
 */
export interface SavedForms {
  version: number; earned: number; picked: Record<string, string>; tried?: string[];
  lit?: Record<string, string[]>; chosen?: Record<string, Record<string, string>>; keys?: Record<string, string>; heart?: Record<string, string>;
}
/** Goes up when the meaning of a stored field changes. Saves without one are from before there were versions, and read the same. */
const VERSION = 1;
const entries = (o: unknown) => Object.entries(o && typeof o === 'object' ? o : {}) as [string, unknown][];
const words = (o: unknown) => new Map(entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'));

/**
 * The hero's level and what the player made of it: sparks, the steps they light, and the choice made in each. A spark belongs to the key and a choice to
 * the ability, so another ability on the same key is as far along at once. Everything can be changed at any time, for nothing.
 */
export class Forms {
  private earned = 0;
  // as saved, checked when read: what this version does not know stays for the one that does
  private lights = new Map<string, Set<string>>();
  private chosen = new Map<string, Map<string, string>>(); // by move, and 'heart'
  private keys = new Map<string, string>();
  private used = new Set<string>();
  private watchers = new Set<(opened: boolean) => void>();
  private active = new Set<string>(); // shapes and passives in force
  private carried: AbilityInfo[] = [];
  /** Called with everything worth remembering after each change. */
  keep: (all: SavedForms) => void = () => {};

  /** `all`: every ability of the class in the order of the keys. Of two with the same role, a hero starts with the first. */
  constructor(readonly all: AbilityInfo[]) { this.settle(); }

  // --- level

  /** 1 to 30. */
  get level() { return levelOf(this.earned); }
  /** Experience since this level began, and how much the next one takes. Null at the last level. */
  get experience() { return experienceOf(this.earned); }
  /** Experience since the very start. */
  get total() { return this.earned; }
  /** Experience for a beaten enemy, see `worth` in src/game/levels.ts. */
  learn(amount: number) {
    const before = this.level;
    this.earned += amount; // counts on after the last level, in case a later version adds one
    this.changed(this.level > before);
  }

  // --- abilities and their keys

  /** The ability on each key, in the order of the keys. */
  get list(): readonly AbilityInfo[] { return this.carried; }
  /** The abilities the player can put on this key. */
  known(role: Role) { return this.all.filter((a) => a.role === role && this.knows(a.move)); }
  /** Puts an ability on its key. */
  put(move: Move) {
    const a = this.all.find((o) => o.move === move);
    if (!a || !this.knows(move)) return false;
    this.keys.set(a.role, move);
    this.changed(false);
    return true;
  }
  /** Whether the hero has learned this. */
  knows(move: Move) { return this.level >= this.levelOf(move); }
  /** The level that brings an ability. */
  levelOf(move: Move) { const a = this.all.find((o) => o.move === move); return a ? learnedAt(a.role, this.all.find((o) => o.role === a.role) !== a) : 1; }
  /** A learned ability on a key that has never been used, if there is one. */
  get fresh() { return this.carried.find((a) => this.unused(a))?.move; }
  /** A second ability for some key that the player has not looked at yet. */
  get offered() { return this.all.find((a) => !this.carried.includes(a) && this.unused(a)); }
  private unused(a: AbilityInfo) { return this.levelOf(a.move) > 1 && this.knows(a.move) && !this.used.has(a.move); }
  /** Remembers that an ability was used or looked at, so nothing points at it any more. */
  tried(move: Move) { if (this.all.some((a) => a.move === move && this.unused(a))) { this.used.add(move); this.changed(false); } }

  // --- sparks and steps

  /** Sparks not placed yet. */
  get sparks() { let n = sparksBy(this.level); for (const l of this.lights.values()) n -= l.size; return Math.max(0, n); }
  /** How many steps of a place are lit. */
  lit(place: Place) { return this.lights.get(place)?.size ?? 0; }
  /** The steps of a place, from the first to the last. */
  path(place: Place): Step[] {
    const a = this.carried.find((o) => o.role === place), lights = this.lights.get(place), ready = place === 'heart' || (!!a && this.knows(a.move));
    let next = true; // everything before is lit
    return this.steps(place, a).map((s) => {
      const on = !!lights?.has(s.id), id = on ? this.chosen.get(a?.move ?? 'heart')?.get(s.id) : undefined, taken = s.options.some((o) => o.id === id) ? id : undefined;
      const state = taken ? 'taken' : on ? 'open' : !ready || !next || this.level < s.level ? 'later' : this.sparks ? 'open' : 'spark';
      next &&= on;
      return { ...s, state, taken, free: on };
    });
  }
  private steps(place: Place, a?: AbilityInfo): StepInfo[] { return (place === 'heart' ? HEART : a ? [{ ...SHAPE, options: a.forms as Choice[] }, ...SHARED.map((s) => ({ ...s, options: s.options.map((o) => (o.id === 'mastery.both' ? { ...o, does: `${a.forms.map((f) => f.name).join(' and ')}, together.` } : o)) }))] : []).filter((s) => s.options.length); }
  /** Whether a choice can be made here now. */
  waits(place: Place) { return this.path(place).some((s) => s.state === 'open'); }

  /** Makes a choice: lights its step if that is next, or changes what a lit one does. False when that is not possible now. */
  take(place: Place, id: string) {
    const step = this.path(place).find((s) => s.options.some((o) => o.id === id));
    if (!step || step.state === 'spark' || step.state === 'later') return false;
    this.set(place, step.id, id);
    this.changed(false);
    return true;
  }
  /** Takes the last spark of a place back. The choices made there are remembered. */
  back(place: Place) {
    const last = this.path(place).filter((s) => s.free).pop();
    if (!last) return false;
    this.lights.get(place)!.delete(last.id);
    this.changed(false);
    return true;
  }
  /** Sets a choice without asking whether it is allowed, for a hero who only shows it. */
  preview(place: Place, id: string) {
    const step = this.steps(place, this.carried.find((o) => o.role === place)).find((s) => s.options.some((o) => o.id === id));
    if (step) { this.set(place, step.id, id); this.changed(false); }
  }
  private set(place: Place, step: StepId, id: string) {
    const of = this.carried.find((a) => a.role === place)?.move ?? 'heart';
    if (!this.lights.has(place)) this.lights.set(place, new Set());
    this.lights.get(place)!.add(step);
    if (!this.chosen.has(of)) this.chosen.set(of, new Map());
    this.chosen.get(of)!.set(step, id);
  }

  // --- what the game asks

  /** Whether a shape or passive is in force. With both shapes mastered, each of them is. */
  has(id: string) { return this.active.has(id); }
  /** What this ability leaves on enemies. */
  touch(move: Move) { return this.choice(move, 'touch') as TouchId | undefined; }
  /** What it sets off. */
  follow(move: Move) { return this.choice(move, 'follow') as FollowId | undefined; }
  mastery(move: Move) { return this.choice(move, 'mastery'); }
  /** How often it can be used before it has to rest. */
  uses(move: Move) { return this.mastery(move) === 'mastery.twice' ? 2 : 1; }
  private choice(move: Move, step: StepId) {
    const a = this.carried.find((o) => o.move === move);
    return a && this.lights.get(a.role)?.has(step) ? this.chosen.get(move)?.get(step) : undefined;
  }

  // --- by the id of a shape alone, for tools and until the ability screen asks for steps

  get spare() { return this.carried.some((a) => this.path(a.role)[0].state === 'open') ? this.sparks : 0; }
  of(move: Ability) { return this.choice(move, 'shape') as FormId | undefined; }
  /** Gives an ability this shape. One it has already is let go. */
  pick(id: FormId) {
    const a = this.carried.find((o) => o.forms.some((f) => f.id === id));
    if (!a) return false;
    if (this.of(a.move) !== id) return this.take(a.role, id);
    this.lights.delete(a.role); // the steps after it cannot stay without it
    this.changed(false);
    return true;
  }

  // --- keeping it

  /** Everything worth remembering, as plain data. */
  save(): SavedForms {
    const picked: Record<string, string> = {}, chosen: Record<string, Record<string, string>> = {};
    for (const [move, steps] of this.chosen) for (const [step, id] of steps) if (move !== 'heart') { if (step === 'shape') picked[move] = id; else (chosen[move] ??= {})[step] = id; }
    return {
      version: VERSION, earned: this.earned, picked, tried: [...this.used], lit: Object.fromEntries([...this.lights].map(([place, l]) => [place, [...l]])),
      chosen, keys: Object.fromEntries(this.keys), heart: Object.fromEntries(this.chosen.get('heart') ?? []),
    };
  }

  /** Takes over what was saved. Damaged parts are left out one by one. A lit step stays lit, even if levels bring fewer sparks since. */
  fill(saved: unknown) {
    const s = (saved && typeof saved === 'object' ? saved : {}) as { [K in keyof SavedForms]?: unknown }, list = (o: unknown) => new Set(Array.isArray(o) ? o.filter((m): m is string => typeof m === 'string') : []);
    this.earned = Number.isFinite(s.earned) ? Math.max(0, s.earned as number) : 0;
    this.used = list(s.tried);
    this.keys = words(s.keys);
    this.chosen = new Map(entries(s.chosen).map(([move, steps]) => [move, words(steps)]));
    this.chosen.set('heart', words(s.heart));
    for (const [move, id] of words(s.picked)) this.chosen.set(move, new Map([...(this.chosen.get(move) ?? []), ['shape', id]]));
    this.lights = new Map(entries(s.lit).map(([place, l]) => [place, list(l)]));
    // from before there were sparks: each shape was a choice earned
    if (!s.lit) for (const a of this.all) if (a.forms.some((f) => f.id === this.chosen.get(a.move)?.get('shape'))) this.lights.set(a.role, new Set(['shape']));
    this.settle();
    for (const w of this.watchers) w(false);
  }

  /** Runs after every change, with true when a new level has just come. */
  watch(w: (opened: boolean) => void) { this.watchers.add(w); }

  /** Works out what is on the keys and in force. It is asked for many times a frame. */
  private settle() {
    const roles = [...new Set(this.all.map((a) => a.role))];
    this.carried = roles.map((role) => { const both = this.all.filter((a) => a.role === role); return both.find((a) => a.move === this.keys.get(role) && this.knows(a.move)) ?? both[0]; });
    this.active.clear();
    for (const a of this.carried) {
      const shape = this.choice(a.move, 'shape');
      if (shape) this.active.add(shape);
      if (shape && this.mastery(a.move) === 'mastery.both') for (const f of a.forms) this.active.add(f.id);
    }
    for (const [step, id] of this.chosen.get('heart') ?? []) if (this.lights.get('heart')?.has(step)) this.active.add(id);
  }

  private changed(opened: boolean) {
    this.settle();
    this.keep(this.save());
    for (const w of this.watchers) w(opened);
  }
}

/** Takes up where the last visit ended, and saves from now on. */
export function remember(forms: Forms) {
  forms.fill(read('abilities'));
  forms.keep = (all) => write('abilities', all);
}
