// Which hero this visit is played with. Nothing here depends on the rest of the game, because the save needs it first.

export type ClassId = 'emberblade' | 'wayfinder' | 'sage' | 'forgeheart';
export const CLASS_IDS: ClassId[] = ['emberblade', 'wayfinder', 'sage', 'forgeheart'];
/** The first hero there was. Their progress keeps the names it had before there were others. */
const FIRST: ClassId = 'emberblade';
const KEY = 'fun.hero', EAGER = 'fun.eager';

const known = (id: unknown): id is ClassId => CLASS_IDS.includes(id as ClassId);
const chosen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const asked = new URLSearchParams(location.search).get('class');

/** Stays the same until the page is loaded again. `?class=wayfinder` overrules the choice, for trying one out. */
export const playing: ClassId = [asked, chosen()].find(known) ?? FIRST;

/** Holds the weapon in the left hand. Poses always say where the weapon goes (`grip`) and where the free hand goes (`free`); see hero/rig.ts. */
export const LEFTY = playing === 'wayfinder';

/** The name under which something is stored for one hero. Everyone has their own gear, quests and places; settings are shared. */
export const own = (key: string, id: ClassId = playing) => (id === FIRST ? key : `${id}:${key}`);

/** Plays another hero. It starts the page anew, so every part reads that hero's progress. */
export function become(id: ClassId) {
  try { localStorage.setItem(KEY, id); sessionStorage.setItem(EAGER, '1'); } catch { /* private window: the address carries the choice */ }
  const to = new URL(location.href);
  to.searchParams.delete('class');
  if (chosen() !== id) to.searchParams.set('class', id);
  if (to.href === location.href) location.reload(); else location.replace(to);
}

/** True once after `become`: the choice was already made, so the title need not ask to begin. */
export function eager() {
  try { const yes = sessionStorage.getItem(EAGER) !== null; sessionStorage.removeItem(EAGER); return yes; } catch { return false; }
}
