import { experienceOf, given, learnedAt, levelOf, RANK } from '../game/levels';
import { read, write } from '../game/save';
import type { Move } from './moves';

/**
 * What an ability is for. Every class has one of each, on the same keys, so gear can answer to "whatever strikes all around".
 * around: hits on all sides. arrive: takes the hero somewhere. ahead: travels forward. guard: protects. call: comes down where the player points.
 */
export type Role = 'around' | 'arrive' | 'ahead' | 'guard' | 'call' | 'dodge';
export interface AbilityInfo {
  move: Ability; role: Role; name: string; /** In a sentence: "your spin". */ short: string;
  forms: { id: FormId; name: string; does: string }[];
}

/** An ability that can grow. Each has two forms. The player settles on one, and may have both at higher levels, so they must work together. */
export type Ability = Extract<Move, 'whirl' | 'leap' | 'wave' | 'guard' | 'star' | 'roll'>;
export type FormId = 'sweep' | 'unbroken' | 'hearth' | 'twice' | 'fan' | 'homing' | 'charge' | 'escape' | 'mend' | 'carry' | 'shower' | 'draw';

/** The Emberblade's. Other classes have theirs in src/classes. */
export const ABILITIES: AbilityInfo[] = [
  { move: 'whirl', role: 'around', name: 'Spin', short: 'spin', forms: [
    { id: 'sweep', name: 'Sweeping spin', does: 'Reaches much further and throws enemies back.' },
    { id: 'unbroken', name: 'Unbroken spin', does: 'Keeps turning, for three times as many blows.' },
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

/** No single enemy counts for more than this times its strength, so the first boss brings one level and not all of them. */
const MOST = 600;

/**
 * `earned` is the experience, see src/game/levels.ts. `tried`: learned abilities used at least once. `picked` may also hold abilities or forms this
 * version does not know. `also`: the second form of abilities that have both. `ranks`: how often each ability was strengthened.
 */
export interface SavedForms { version: number; earned: number; picked: Record<string, string>; tried?: string[]; also?: Record<string, string>; ranks?: Record<string, number> }
/** Goes up when the meaning of a stored field changes. Saves without one are from before there were versions, and read the same. */
const VERSION = 1;
const entries = (o: unknown) => Object.entries(o && typeof o === 'object' ? o : {}) as [string, unknown][];

/** The hero's level and everything it brought: which abilities are known, which forms they have taken and how strong they have grown. */
export class Forms {
  private earned = 0;
  private picked = new Map<Ability, FormId>();
  private also = new Map<Ability, FormId>();
  private ranks = new Map<Ability, number>();
  /** Choices made in a newer version, kept so they are there again when that version is. */
  private aside = { picked: new Map<string, string>(), also: new Map<string, string>(), ranks: new Map<string, number>() };
  private used = new Set<string>();
  private watchers = new Set<(opened: boolean) => void>();
  private learnable: Ability[];
  /** Called with everything worth remembering after each change. */
  keep: (all: SavedForms) => void = () => {};

  constructor(readonly list: AbilityInfo[]) { this.learnable = list.filter((a) => learnedAt(a.role) > 1).map((a) => a.move); }

  has(id: FormId) { for (const m of [this.picked, this.also]) for (const f of m.values()) if (f === id) return true; return false; }
  /** 1 to 30. */
  get level() { return levelOf(this.earned); }
  /** Experience since this level began, and how much the next one takes. Null at the last level. */
  get experience() { return experienceOf(this.earned); }
  /** Experience since the very start. */
  get total() { return this.earned; }
  /** Whether the hero has this ability yet. */
  knows(move: Move) { const role = this.list.find((a) => a.move === move)?.role; return !role || this.level >= learnedAt(role); }
  /** The level that brings an ability. */
  levelOf(move: Move) { return learnedAt(this.list.find((a) => a.move === move)?.role ?? ''); }
  /** A learned ability that has never been used, if there is one. */
  get fresh() { return this.learnable.find((m) => this.knows(m) && !this.used.has(m)); }
  /** Remembers that an ability was used, so nothing points at it any more. */
  tried(move: Move) { if (this.learnable.includes(move as Ability) && !this.used.has(move)) { this.used.add(move); this.changed(false); } }

  /** The form an ability has, the first one if it has both. */
  of(move: Ability) { return this.picked.get(move); }
  /** Abilities that could still be given a first form. */
  get spare() { return Math.max(0, given('form', this.level) - this.picked.size); }
  /** Abilities that could still be given their second form. */
  get seconds() { return Math.max(0, given('second', this.level) - this.also.size); }
  /** Ranks earned but not given yet. */
  get points() { return Math.max(0, given('rank', this.level) - [...this.ranks.values()].reduce((n, r) => n + r, 0)); }
  rank(move: Move) { return this.ranks.get(move as Ability) ?? 0; }
  /** How much harder an ability strikes, and how much sooner it is ready, for the ranks it has. */
  might(move: Move) { return 1 + RANK.damage * this.rank(move); }
  quick(move: Move) { return 1 + RANK.sooner * this.rank(move); }

  /** Whether pressing this form would do anything. */
  can(id: FormId) {
    const { move } = this.owner(id);
    return this.knows(move) && (this.picked.has(move) || this.spare > 0);
  }
  private owner(id: FormId) { return this.list.find((a) => a.forms.some((f) => f.id === id))!; }

  /**
   * Gives an ability this form. A form it has already is let go, so the choice can go to another ability. The other form is swapped for this one,
   * or kept beside it when the hero may give an ability both. False when there is no choice left.
   */
  pick(id: FormId) {
    const { move } = this.owner(id), first = this.picked.get(move), second = this.also.get(move);
    if (!this.can(id)) return false;
    if (second === id) this.also.delete(move);
    else if (first === id) { if (second) { this.picked.set(move, second); this.also.delete(move); } else this.picked.delete(move); }
    else if (first && this.seconds > 0) this.also.set(move, id);
    else this.picked.set(move, id);
    this.aside.picked.delete(move); this.aside.also.delete(move);
    this.changed(false);
    return true;
  }

  /** Strengthens an ability by one rank, or with -1 takes one back to give to another. */
  raise(move: Ability, by: 1 | -1 = 1) {
    const now = this.rank(move), next = now + by;
    if (!this.knows(move) || next < 0 || next > RANK.most || (by > 0 && !this.points)) return false;
    if (next) this.ranks.set(move, next); else this.ranks.delete(move);
    this.changed(false);
    return true;
  }

  /** An enemy with this much health was beaten. `scale`: how much tougher than on the first walk enemies are here, for the most one of them counts. */
  learn(health: number, scale = 1) {
    const before = this.level;
    this.earned += Math.min(MOST * scale, health); // counts on after the last level, in case a later version adds one
    this.changed(this.level > before);
  }

  /** Takes over what was saved. Damaged parts are left out one by one. What was once chosen stays, even if levels ask for more since. */
  fill(saved: unknown) {
    const s = (saved && typeof saved === 'object' ? saved : {}) as { [K in keyof SavedForms]?: unknown }, { aside } = this;
    this.earned = Number.isFinite(s.earned) ? Math.max(0, s.earned as number) : 0;
    this.used = new Set(Array.isArray(s.tried) ? s.tried.filter((m) => typeof m === 'string') : []);
    for (const m of [this.picked, this.also, this.ranks, aside.picked, aside.also, aside.ranks]) m.clear();
    for (const part of ['picked', 'also'] as const) for (const [move, id] of entries(s[part])) {
      const form = this.list.find((a) => a.move === move)?.forms.find((f) => f.id === id);
      if (form && (part === 'picked' || (this.picked.has(move as Ability) && this.picked.get(move as Ability) !== id))) this[part].set(move as Ability, form.id);
      else if (typeof id === 'string' && !form) aside[part].set(move, id);
    }
    for (const [move, n] of entries(s.ranks)) {
      if (!Number.isInteger(n) || (n as number) < 1) continue;
      if (this.list.some((a) => a.move === move)) this.ranks.set(move as Ability, Math.min(RANK.most, n as number)); else aside.ranks.set(move, n as number);
    }
    for (const w of this.watchers) w(false);
  }

  /** Runs after every change, with true when a new level has just come. */
  watch(w: (opened: boolean) => void) { this.watchers.add(w); }

  private changed(opened: boolean) {
    const { aside } = this, all = <T>(kept: Map<string, T>, now: Map<string, T>) => Object.fromEntries([...kept, ...now]) as Record<string, T>;
    this.keep({ version: VERSION, earned: this.earned, picked: all<string>(aside.picked, this.picked), tried: [...this.used], also: all<string>(aside.also, this.also), ranks: all(aside.ranks, this.ranks) });
    for (const w of this.watchers) w(opened);
  }
}

/** Takes up where the last visit ended, and saves from now on. */
export function remember(forms: Forms) {
  forms.fill(read('abilities'));
  forms.keep = (all) => write('abilities', all);
}
