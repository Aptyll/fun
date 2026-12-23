import { experienceOf, given, learnedAt, levelOf } from '../game/levels';
import { read, write } from '../game/save';
import type { ClassForm } from '../classes/moves';
import type { Move } from './moves';

/**
 * What an ability is for. Every class has one of each, on the same keys, so gear can answer to "whatever strikes all around".
 * around: hits on all sides. arrive: takes the hero somewhere. ahead: travels forward. guard: protects. call: comes down where the player points.
 */
export type Role = 'around' | 'arrive' | 'ahead' | 'guard' | 'call' | 'dodge';
export interface AbilityInfo {
  move: Ability; role: Role; name: string; /** In a sentence: "your spin". */ short: string;
  /** What the plain ability does, and its picture in public/hud/, where the ones for its role in ui/hud.ts don't fit. */ does?: string; icon?: string;
  forms: { id: FormId; name: string; does: string }[];
}

/** An ability that can grow. Each has two forms. The player settles on one. */
export type Ability = Move;
export type FormId = 'sweep' | 'unbroken' | 'hearth' | 'twice' | 'fan' | 'homing' | 'charge' | 'escape' | 'mend' | 'carry' | 'shower' | 'draw' | ClassForm;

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

/** `earned` is the experience, see src/game/levels.ts. `tried`: learned abilities used at least once. `picked` may also hold abilities or forms this version does not know. */
export interface SavedForms { version: number; earned: number; picked: Record<string, string>; tried?: string[] }
/** Goes up when the meaning of a stored field changes. Saves without one are from before there were versions, and read the same. */
const VERSION = 1;

/** The hero's level and what it brought: which abilities are known, and which form each has taken. */
export class Forms {
  private earned = 0;
  private picked = new Map<Ability, FormId>();
  /** Choices made in a newer version, kept so they are there again when that version is. */
  private aside = new Map<string, string>();
  private used = new Set<string>();
  private watchers = new Set<(opened: boolean) => void>();
  private learnable: Ability[];
  /** Called with everything worth remembering after each change. */
  keep: (all: SavedForms) => void = () => {};

  constructor(readonly list: AbilityInfo[]) { this.learnable = list.filter((a) => learnedAt(a.role) > 1).map((a) => a.move); }

  has(id: FormId) { for (const f of this.picked.values()) if (f === id) return true; return false; }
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

  /** How far the ability on this key has been taken, 0 to 4 steps. Its effects grow with it. */
  lit(role: Role) { const a = this.list.find((x) => x.role === role); return a && this.picked.has(a.move) ? 1 : 0; }

  of(move: Ability) { return this.picked.get(move); }
  /** Choices earned but not made yet. */
  get spare() { return Math.max(0, given('form', this.level) - this.picked.size); }

  /** Gives an ability this form. Picking the form it has lets go of it, so the choice can go to another ability. False when there is no choice left. */
  pick(id: FormId) {
    const { move } = this.list.find((a) => a.forms.some((f) => f.id === id))!;
    if (!this.knows(move)) return false;
    if (this.picked.get(move) === id) this.picked.delete(move);
    else if (this.picked.has(move) || this.spare > 0) this.picked.set(move, id);
    else return false;
    this.aside.delete(move);
    this.changed(false);
    return true;
  }

  /** Experience for a beaten enemy, see `worth` in src/game/levels.ts. */
  learn(amount: number) {
    const before = this.level;
    this.earned += amount; // counts on after the last level, in case a later version adds one
    this.changed(this.level > before);
  }

  /** Takes over what was saved. Damaged parts are left out one by one. A form once chosen stays, even if levels ask for more since. */
  fill(saved: unknown) {
    const s = (saved && typeof saved === 'object' ? saved : {}) as { earned?: unknown; picked?: unknown; tried?: unknown };
    this.earned = Number.isFinite(s.earned) ? Math.max(0, s.earned as number) : 0;
    this.picked.clear();
    this.used = new Set(Array.isArray(s.tried) ? s.tried.filter((m) => typeof m === 'string') : []);
    this.aside.clear();
    for (const [move, id] of Object.entries(s.picked && typeof s.picked === 'object' ? s.picked : {})) {
      const form = this.list.find((a) => a.move === move)?.forms.find((f) => f.id === id);
      if (form) this.picked.set(move as Ability, form.id);
      else if (typeof id === 'string') this.aside.set(move, id);
    }
    for (const w of this.watchers) w(false);
  }

  /** Runs after every change, with true when a new level has just come. */
  watch(w: (opened: boolean) => void) { this.watchers.add(w); }

  private changed(opened: boolean) {
    this.keep({ version: VERSION, earned: this.earned, picked: Object.fromEntries([...this.aside, ...this.picked]), tried: [...this.used] });
    for (const w of this.watchers) w(opened);
  }
}

/** Takes up where the last visit ended, and saves from now on. */
export function remember(forms: Forms) {
  forms.fill(read('abilities'));
  forms.keep = (all) => write('abilities', all);
}
