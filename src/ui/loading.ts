import type { MapDef } from '../maps/map';
import { size } from '../world/files';
import { ember, flood, type Light, mistOf, PORTAL, type Spot, thin, traveller, view } from './between';

/** What covers the world while a land is loaded: at the start, and on every journey by portal. index.html holds its styles and what shows before this code runs. */
const veil = document.querySelector<HTMLElement>('#veil')!;
const words = veil.querySelector<HTMLElement>('p')!, name = veil.querySelector<HTMLElement>('h2')!, stand = veil.querySelector<HTMLElement>('.fire')!;
const got: Record<string, number> = {}, fire = ember();
stand.replaceChildren(traveller(), fire.root);
fire.grow(0);

let scene: HTMLElement | null = null, light: Light = mistOf('autumn');

/** Puts the land ahead behind the words. */
function show(map: MapDef, lit = false) {
  scene?.remove();
  scene = view(map.id, lit);
  name.textContent = map.name;
  words.textContent = map.loading;
  veil.prepend(scene);
  return scene;
}

/** Call when the game starts, with the land it starts in. */
export function begin(map: MapDef) {
  light = mistOf(map.id);
  show(map).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: 'backwards' });
}

/** Call once when a model or texture starts loading; the returned function takes the bytes received so far. */
export function track(file: string) {
  got[file] = 0;
  return (bytes: number) => {
    got[file] = bytes;
    const names = Object.keys(got), have = names.reduce((n, k) => n + got[k], 0), all = names.reduce((n, k) => n + size(k), 0);
    fire.grow(Math.min(1, have / Math.max(1, all)) * 0.85);
  };
}

/** Everything has arrived. Resolves once the message is on screen, because building the scene then blocks the page for a moment. */
export function arrived() {
  fire.grow(1);
  words.textContent = 'Lighting the lamps';
  return new Promise((done) => setTimeout(done, 60));
}

/** Covers the screen again while the hero travels: the portal's light rises from `from` and fills it, and the land ahead comes out of the light. The fire only grows with models not downloaded before. */
export async function lower(map: MapDef, from: Spot, lit = false) {
  for (const k of Object.keys(got)) delete got[k];
  fire.grow(0);
  light = PORTAL;
  veil.className = 'on the-way';
  const sight = show(map, lit), front = [sight, veil.querySelector<HTMLElement>('.tell')!], hidden = front.map((el) => el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' }));
  const flash = await flood(veil, light, from, 450);
  hidden.forEach((a) => a.cancel());
  for (const el of front) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'ease-in-out', fill: 'backwards' });
  setTimeout(() => flash.remove(), 700);
}

/** Lets the player see the world again, first round `to`: the hero on a journey, or the fire itself at the start. */
export function lift(to?: Spot) {
  const f = stand.getBoundingClientRect(), at = to ?? { x: f.x + f.width / 2, y: f.y + f.height / 2 }, old = scene;
  veil.classList.remove('on');
  veil.classList.add('gone');
  performance.mark('play'); // tools/check.mjs counts what is downloaded before the first of these marks
  veil.querySelectorAll('.light').forEach((l) => l.remove());
  void thin(veil, light, at, 1400).then(() => { if (scene === old && veil.classList.contains('gone')) { scene?.remove(); scene = null; } }); // its pictures are not kept while playing
}
export const remove = () => veil.remove();

export function fail(why: string) {
  words.textContent = why;
  name.textContent = '';
  words.style.top = '46%'; // alone in the middle, with room for two lines
  stand.remove();
}
