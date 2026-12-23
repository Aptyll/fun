import { read, write } from '../game/save';
import { isPage, type PageId, PAGE } from './pages';

const SECTION = 'book';
let keep = true;
const pages: string[] = []; // in the order they were found; ids this version does not know stay in the list
const saved = read(SECTION) as { pages?: unknown } | null;
if (Array.isArray(saved?.pages)) for (const id of saved.pages) if (typeof id === 'string' && !pages.includes(id)) pages.push(id);

/** Which pages of the book the hero has found. Part of the saved game. */
export const pagesFound = {
  has: (id: PageId) => pages.includes(id),
  any: () => pages.some(isPage),
  /** How many of a map's pages are found, and how many there are. */
  of(map: string) { const all = (Object.keys(PAGE) as PageId[]).filter((id) => PAGE[id].map === map); return { got: all.filter(this.has).length, all: all.length }; },
  /** The newest one. */
  last: () => pages.filter(isPage).at(-1),
  /** True when it is new. */
  add(id: PageId) {
    if (pages.includes(id)) return false;
    pages.push(id);
    if (keep) write(SECTION, { version: 0, pages });
    return true;
  },
  /** For practice and test pages, which never touch saved progress. */
  forget() { keep = false; },
};
