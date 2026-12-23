import type { Move } from './moves';

/** An ability that can grow. Each has two forms, and the player settles on one. */
export type Ability = Extract<Move, 'whirl' | 'leap' | 'wave' | 'roll'>;
export type FormId = 'gather' | 'unbroken' | 'hearth' | 'twice' | 'fan' | 'homing' | 'wake' | 'escape';

export const ABILITIES: { move: Ability; name: string; forms: { id: FormId; name: string; does: string }[] }[] = [
  { move: 'whirl', name: 'Spin', forms: [
    { id: 'gather', name: 'Gathering spin', does: 'Pulls enemies in, then strikes them all.' },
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
  { move: 'roll', name: 'Dodge', forms: [
    { id: 'wake', name: 'Fiery dodge', does: 'Burns whatever you roll through.' },
    { id: 'escape', name: 'Narrow escape', does: 'Dodge a blow, and your abilities return three seconds sooner.' },
  ] },
];

/** Health of beaten enemies, added up, at which each choice opens. The first comes with the first pack on the road, the third with the end of the first map's fights. */
export const STEPS = [90, 420, 1050, 2200];
/** No single enemy counts for more than this, so a boss brings one choice and not all of them. */
const MOST = 600;

export interface SavedForms { earned: number; picked: Partial<Record<Ability, FormId>> }

/** Which form each ability has taken, and how many choices the player has earned. */
export class Forms {
  private earned = 0;
  private picked = new Map<Ability, FormId>();
  private watchers = new Set<(opened: boolean) => void>();
  /** Called with everything worth remembering after each change. */
  keep: (all: SavedForms) => void = () => {};

  has(id: FormId) { for (const f of this.picked.values()) if (f === id) return true; return false; }
  of(move: Ability) { return this.picked.get(move); }
  /** Choices earned but not made yet. */
  get spare() { return STEPS.filter((s) => s <= this.earned).length - this.picked.size; }
  /** 0 to 1 on the way to the next choice, or null when all have been earned. */
  get progress() {
    const i = STEPS.findIndex((s) => s > this.earned), from = STEPS[i - 1] ?? 0;
    return i < 0 ? null : (this.earned - from) / (STEPS[i] - from);
  }

  /** Gives an ability this form. Picking the form it has lets go of it, so the choice can go to another ability. False when there is no choice left. */
  pick(id: FormId) {
    const { move } = ABILITIES.find((a) => a.forms.some((f) => f.id === id))!;
    if (this.picked.get(move) === id) this.picked.delete(move);
    else if (this.picked.has(move) || this.spare > 0) this.picked.set(move, id);
    else return false;
    this.changed(false);
    return true;
  }

  /** An enemy with this much health was beaten. */
  learn(health: number) {
    const before = this.spare;
    this.earned = Math.min(STEPS.at(-1)!, this.earned + Math.min(MOST, health));
    this.changed(this.spare > before);
  }

  /** Takes over what was saved. Anything damaged or unknown is left out. */
  fill(saved: unknown) {
    const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<SavedForms>;
    this.earned = Number.isFinite(s.earned) ? Math.min(STEPS.at(-1)!, Math.max(0, s.earned!)) : 0;
    this.picked.clear();
    for (const a of ABILITIES) {
      const id = s.picked?.[a.move];
      if (this.spare > 0 && a.forms.some((f) => f.id === id)) this.picked.set(a.move, id!);
    }
    for (const w of this.watchers) w(false);
  }

  /** Runs after every change, with true when a new choice has just opened. */
  watch(w: (opened: boolean) => void) { this.watchers.add(w); }

  private changed(opened: boolean) {
    this.keep({ earned: this.earned, picked: Object.fromEntries(this.picked) });
    for (const w of this.watchers) w(opened);
  }
}

const KEY = 'fun.abilities';
/** Remembers the forms in this browser. */
export function remember(forms: Forms) {
  try { forms.fill(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { /* damaged or blocked: start fresh */ }
  forms.keep = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window: lasts for this visit */ } };
}
