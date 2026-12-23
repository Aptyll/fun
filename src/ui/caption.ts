import type { Hidden } from '../maps/map';
import { HIDDEN, OPENING, PLACES } from '../story/lines';
import { busy } from './screens';

const CSS = `
#caption { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); width: min(620px, calc(100vw - 48px)); color: #f6e6d0; opacity: 0;
  font: italic 500 20px/1.45 Georgia, serif; letter-spacing: .02em; text-align: center; text-wrap: balance;
  text-shadow: 0 1px 3px #000, 0 2px 14px #000c; transition: opacity .8s; pointer-events: none; }
`;
const KEY = 'story-seen', FADE = 0.8;

const seen = new Set<string>(); // shown before, or waiting its turn
if (!new URLSearchParams(location.search).has('story')) {
  try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) seen.add(id); } catch { /* private window or damaged: start afresh */ }
}
const shown = new Set(seen);
/** Whether the hero has been to another place before, in this visit or an earlier one. */
export const travelled = () => Object.keys(PLACES).some((p) => shown.has(p));
/** The arrival line of a place, named by its map, has been shown: the hero was there. */
export const visited = (place: string) => shown.has(place);

/** Story lines low on the screen, one after another, while play goes on. Each group is shown once ever. */
export class Caption {
  private view = document.createElement('div');
  private queue: { id: string; line: string }[] = [];
  private left = 1.6; // seconds until the next line: first the loading screen clears, later the line on screen fades

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.view.id = 'caption';
    this.view.setAttribute('role', 'status');
    document.body.append(this.view);
  }

  /** Call with the map's name when the hero arrives, including at the start. */
  arrive(map: string) {
    this.once('opening', OPENING);
    if (PLACES[map]) this.once(map, [PLACES[map]]);
  }

  /** Call every frame with where the hero is. */
  find(places: Hidden[] | undefined, x: number, z: number) {
    for (const { id, at, r } of places ?? []) if (!seen.has(id) && HIDDEN[id] && Math.hypot(x - at[0], z - at[1]) < r) this.once(id, [HIDDEN[id]]);
  }

  private once(id: string, lines: string[]) {
    if (seen.has(id)) return;
    seen.add(id);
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
    this.remember(next.id);
    this.view.textContent = next.line;
    this.view.style.opacity = '1';
    this.left = 2.4 + next.line.length * 0.045 + FADE; // time to read it without hurry
  }

  /** Saved when a line is shown, not when it is waiting, so leaving on the title screen does not lose the opening. */
  private remember(id: string) {
    if (shown.has(id)) return;
    shown.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...shown])); } catch { /* private window: lasts for this visit */ }
  }
}
