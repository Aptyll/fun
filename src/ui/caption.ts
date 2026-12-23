import { OPENING, PLACES } from '../story/lines';
import { busy } from './screens';

const CSS = `
#caption { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); width: min(620px, calc(100vw - 48px)); color: #f6e6d0; opacity: 0;
  font: italic 500 20px/1.45 Georgia, serif; letter-spacing: .02em; text-align: center; text-wrap: balance;
  text-shadow: 0 1px 3px #000, 0 2px 14px #000c; transition: opacity .8s; pointer-events: none; }
[data-device=touch] #caption { bottom: auto; top: calc(13% + 44px); font-size: 17px; }
`;
const KEY = 'story-seen', FADE = 0.8;

const seen = new Set<string>();
if (!new URLSearchParams(location.search).has('story')) {
  try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) seen.add(id); } catch { /* private window or damaged: start afresh */ }
}

/** Story lines low on the screen, one after another, while play goes on. Each group is shown once ever. */
export class Caption {
  private view = document.createElement('div');
  private queue: string[] = [];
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

  private once(id: string, lines: string[]) {
    if (seen.has(id)) return;
    seen.add(id);
    this.queue.push(...lines);
    try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* private window: lasts for this visit */ }
  }

  update(dt: number) {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= FADE) this.view.style.opacity = '0';
      return;
    }
    if (busy()) return; // let a conversation finish first
    const line = this.queue.shift();
    if (!line) return;
    this.view.textContent = line;
    this.view.style.opacity = '1';
    this.left = 2.4 + line.length * 0.045 + FADE; // time to read it without hurry
  }
}
