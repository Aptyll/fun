import { read, write } from '../game/save';
import type { Move } from './moves';

/** An ability that can grow. Each has two forms, and the player settles on one. */
export type Ability = Extract<Move, 'whirl' | 'leap' | 'wave' | 'guard' | 'star' | 'roll'>;
export type FormId = 'sweep' | 'unbroken' | 'hearth' | 'twice' | 'fan' | 'homing' | 'charge' | 'escape' | 'mend' | 'carry' | 'shower' | 'draw';

export const ABILITIES: { move: Ability; name: string; forms: { id: FormId; name: string; does: string }[] }[] = [
  { move: 'whirl', name: 'Spin', forms: [
    { id: 'sweep', name: 'Sweeping spin', does: 'Reaches much further and throws enemies back.' },
    { id: 'unbroken', name: 'Unbroken spin', does: 'Keeps turning, for three times as many blows.' },
  ] },
  { move: 'leap', name: 'Leap', forms: [
    { id: 'hearth', name: 'Burning ground', does: 'The ground burns for four seconds where you land.' },
    { id: 'twice', name: 'Second leap', does: 'Leap again within three seconds. The second lands harder.' },
  ] },
  { move: 'wave', name: 'Ember wave', forms: [
    { id: 'fan', name: 'Three waves', does: 'Spreads out in a fan.' },
    { id: 'homing', name: 'Returning wave', does: 'Turns around and strikes again on its way back to you.' },
  ] },
  { move: 'guard', name: 'Ember guard', forms: [
    { id: 'mend', name: 'Warming guard', does: 'Each blow you catch gives back some health.' },
    { id: 'carry', name: 'Walking guard', does: 'Lasts more than twice as long, and you can walk with it.' },
  ] },
  { move: 'star', name: 'Falling star', forms: [
    { id: 'shower', name: 'Star shower', does: 'Six smaller stars fall over a wide area.' },
    { id: 'draw', name: 'Drawing star', does: 'Pulls enemies together before it lands.' },
  ] },
  { move: 'roll', name: 'Dodge', forms: [
    { id: 'charge', name: 'Rolling charge', does: 'Knocks enemies out of your way and breaks off their attacks.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];

/** Health of beaten enemies, added up, at which each choice opens. The first comes with the first pack on the road, the third with the end of the first map's fights. */
export const STEPS = [120, 560, 1450, 2600, 4200, 6000];
/** The abilities a new hero does not have yet, and at how much beaten health they come: the first before the plaza, the second before the Gatewarden. */
export const LEARNED: Partial<Record<Move, number>> = { guard: 300, star: 1000 };
const LEARNABLE = Object.keys(LEARNED) as Ability[];
/** Beaten health at which each level after the first begins. A level is never empty: it brings a choice of form or a new ability. */
export const LEVELS = [...new Set([...STEPS, ...Object.values(LEARNED)])].sort((a, b) => a - b);
/** No single enemy counts for more than this, so a boss brings one choice and not all of them. */
const MOST = 600;

/** `tried`: learned abilities used at least once. `picked` may also hold abilities or forms this version does not know. */
export interface SavedForms { version: number; earned: number; picked: Record<string, string>; tried?: string[] }
/** Goes up when the meaning of a stored field changes. Saves without one are from before there were versions, and read the same. */
const VERSION = 1;

/** Which form each ability has taken, and how many choices the player has earned. */
export class Forms {
  private earned = 0;
  private picked = new Map<Ability, FormId>();
  /** Choices made in a newer version, kept so they are there again when that version is. */
  private aside = new Map<string, string>();
  private used = new Set<string>();
  private watchers = new Set<(opened: boolean) => void>();
  /** Called with everything worth remembering after each change. */
  keep: (all: SavedForms) => void = () => {};

  has(id: FormId) { for (const f of this.picked.values()) if (f === id) return true; return false; }
  /** Whether the hero has this ability yet. */
  knows(move: Move) { return this.earned >= (LEARNED[move] ?? 0); }
  /** A learned ability that has never been used, if there is one. */
  get fresh() { return LEARNABLE.find((m) => this.knows(m) && !this.used.has(m)); }
  /** Remembers that an ability was used, so nothing points at it any more. */
  tried(move: Move) { if (move in LEARNED && !this.used.has(move)) { this.used.add(move); this.changed(false); } }

  of(move: Ability) { return this.picked.get(move); }
  /** Choices earned but not made yet. */
  get spare() { return Math.max(0, STEPS.filter((s) => s <= this.earned).length - this.picked.size); }
  /** 0 to 1 on the way to the next choice, or null when all have been earned. */
  get progress() {
    const i = STEPS.findIndex((s) => s > this.earned), from = STEPS[i - 1] ?? 0;
    return i < 0 ? null : (this.earned - from) / (STEPS[i] - from);
  }

  /** The hero's level, from 1. */
  get level() { return 1 + LEVELS.filter((s) => s <= this.earned).length; }
  /** Experience since this level began, and how much the next one takes. Null at the highest level. */
  get experience() {
    const i = LEVELS.findIndex((s) => s > this.earned), from = LEVELS[i - 1] ?? 0;
    return i < 0 ? null : { have: this.earned - from, need: LEVELS[i] - from };
  }
  /** The level that brings an ability. */
  levelOf(move: Move) { return 1 + LEVELS.filter((s) => s <= (LEARNED[move] ?? 0)).length; }

  /** Gives an ability this form. Picking the form it has lets go of it, so the choice can go to another ability. False when there is no choice left. */
  pick(id: FormId) {
    const { move } = ABILITIES.find((a) => a.forms.some((f) => f.id === id))!;
    if (!this.knows(move)) return false;
    if (this.picked.get(move) === id) this.picked.delete(move);
    else if (this.picked.has(move) || this.spare > 0) this.picked.set(move, id);
    else return false;
    this.aside.delete(move);
    this.changed(false);
    return true;
  }

  /** An enemy with this much health was beaten. */
  learn(health: number) {
    const before = this.spare, known = LEARNABLE.filter((m) => this.knows(m)).length;
    this.earned += Math.min(MOST, health); // counts on after the last step, in case a later version adds one
    this.changed(this.spare > before || LEARNABLE.filter((m) => this.knows(m)).length > known);
  }

  /** Takes over what was saved. Damaged parts are left out one by one. A form once chosen stays, even if `STEPS` has been raised since. */
  fill(saved: unknown) {
    const s = (saved && typeof saved === 'object' ? saved : {}) as { earned?: unknown; picked?: unknown; tried?: unknown };
    this.earned = Number.isFinite(s.earned) ? Math.max(0, s.earned as number) : 0;
    this.picked.clear();
    this.used = new Set(Array.isArray(s.tried) ? s.tried.filter((m) => typeof m === 'string') : []);
    this.aside.clear();
    for (const [move, id] of Object.entries(s.picked && typeof s.picked === 'object' ? s.picked : {})) {
      const form = ABILITIES.find((a) => a.move === move)?.forms.find((f) => f.id === id);
      if (form) this.picked.set(move as Ability, form.id);
      else if (typeof id === 'string') this.aside.set(move, id);
    }
    for (const w of this.watchers) w(false);
  }

  /** Runs after every change, with true when a new choice or ability has just come. */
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
