import { own } from '../classes/who';
import type { Hidden } from '../maps/map';
import { HIDDEN, PLACES } from '../story/lines';
import { addStyle } from './dom';
import { Noted } from './noted';
import { busy } from './screens';

const CSS = `
#caption { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); width: min(620px, calc(100vw - 48px)); color: #f6e6d0; opacity: 0;
  font: italic 500 20px/1.45 Georgia, serif; letter-spacing: .02em; text-align: center; text-wrap: balance;
  text-shadow: 0 1px 3px #000, 0 2px 14px #000c; transition: opacity .8s; pointer-events: none; }
`;
const FADE = 0.8;

/** Stored when a line is shown, not when it is waiting, so leaving on the title screen does not lose the opening. */
const shown = new Noted(own('story-seen'), new URLSearchParams(location.search).has('story'));
const waiting = new Set<string>(); // its turn will come
/** The arrival line of a place, named by its map, has been shown: the hero was there. */
export const visited = (place: string) => shown.has(place);

/** Story lines low on the screen, one after another, while play goes on. Each group is shown once ever. */
export class Caption {
  private view = document.createElement('div');
  private queue: { id: string; line: string }[] = [];
  private left = 1.6; // seconds until the next line: first the loading screen clears, later the line on screen fades

  constructor() {
    addStyle(CSS);
    this.view.id = 'caption';
    this.view.setAttribute('role', 'status');
    document.body.append(this.view);
  }

  /** Call with the map's name when the hero arrives. */
  arrive(map: string) {
    if (PLACES[map]) this.once(map, [PLACES[map]]);
  }

  /** Call when the hero leaves a map: its lines make no sense on the next one. Those not shown yet wait for the next visit. */
  leave() {
    for (const { id } of this.queue) waiting.delete(id);
    this.queue = this.queue.filter((l) => !l.id);
    if (this.left > FADE) this.left = FADE;
  }

  /** A line that is not part of the story and may come again. */
  say(line: string) { this.queue.push({ id: '', line }); }

  /** Call every frame with where the hero is. */
  find(places: Hidden[] | undefined, x: number, z: number) {
    for (const { id, at, r } of places ?? []) if (!shown.has(id) && !waiting.has(id) && HIDDEN[id] && Math.hypot(x - at[0], z - at[1]) < r) this.once(id, [HIDDEN[id]]);
  }

  private once(id: string, lines: string[]) {
    if (shown.has(id) || waiting.has(id)) return;
    waiting.add(id);
    this.queue.push(...lines.map((line) => ({ id, line })));
  }

  update(dt: number) {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= FADE) this.view.style.opacity = '0';
      return;
    }
    if (busy()) { this.left = FADE; return; } // let the title screen or a conversation finish first
    const next = this.queue.shift();
    if (!next) return;
    if (next.id) shown.add(next.id);
    this.view.textContent = next.line;
    this.view.style.opacity = '1';
    this.left = 2.4 + next.line.length * 0.045 + FADE; // time to read it without hurry
  }
}
