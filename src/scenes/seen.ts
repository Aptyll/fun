import { any, read, write } from '../game/save';

const again = new URLSearchParams(location.search).has('story');
const ids = () => { const v = read('scenes'); return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : null; };
const veteran = any() && ids() === null; // a game saved before there were scenes is past its opening

/** Remembers which scenes a player has watched, as part of the saved game, so a new game shows them again. So does `?story` in the address. */
export const seen = {
  has(id: string) { return !again && ((id === 'opening' && veteran) || !!ids()?.includes(id)); },
  add(id: string) { const all = ids() ?? []; if (!all.includes(id)) write('scenes', [...all, id]); },
};
