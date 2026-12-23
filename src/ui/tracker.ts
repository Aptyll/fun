import './theme';
import css from './tracker.css?inline'; // as text, because a strict host allows no style files
import { settings } from '../game/settings';
import type { Goal } from '../quests/goals';
import { hudScale, onHudScale } from './scale';

const FRESH = 14; // seconds a new step stays at full strength

/** What to do next and why, in two short lines at the upper right. One step at a time, never a list. */
export class Tracker {
  private root = document.createElement('div');
  private aim = document.createElement('b');
  private why = document.createElement('span');
  private shown = '';
  private kind = '';
  private fresh = 0;

  constructor() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.root.id = 'tracker';
    this.root.setAttribute('role', 'status');
    this.root.append(this.aim, this.why);
    document.body.append(this.root);
    onHudScale(() => { this.root.style.transform = `scale(${hudScale()})`; });
  }

  /** Once a frame. `fighting`: an enemy is after the hero, so it steps back. */
  update(dt: number, goal: Goal | null, fighting: boolean) {
    const text = goal ? goal.aim + goal.why : '';
    if (goal && text !== this.shown) {
      this.aim.textContent = goal.aim; this.why.textContent = goal.why;
      this.fresh = FRESH;
    }
    this.shown = text;
    if (!fighting) this.fresh -= dt; // a step that came up in a fight still gets its time
    const kind = !goal || !settings.tracker ? '' : fighting ? 'on quiet' : this.fresh > 0 ? 'on new' : 'on known';
    if (kind !== this.kind) this.root.className = this.kind = kind;
  }
}
