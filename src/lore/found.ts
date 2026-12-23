import { read, write } from '../game/save';
import { isPage, type PageId, PAGE } from './pages';

const SECTION = 'book';

/** Which pages of the book the hero has found. Part of the saved game. */
export class PagesFound {
  private keep = true;
  private pages: string[] = []; // in the order they were found; ids this version does not know stay in the list

  constructor() {
    const saved = read(SECTION) as { pages?: unknown } | null;
    if (Array.isArray(saved?.pages)) for (const id of saved.pages) if (typeof id === 'string' && !this.pages.includes(id)) this.pages.push(id);
  }

  has(id: PageId) { return this.pages.includes(id); }

  /** How many of a map's pages are found, and how many there are. */
  of(map: string) {
    const all = (Object.keys(PAGE) as PageId[]).filter((id) => PAGE[id].map === map);
    return { got: all.filter((id) => this.has(id)).length, all: all.length };
  }

  /** The newest one. */
  last() { return this.pages.filter(isPage).at(-1); }

  /** True when it is new. */
  add(id: PageId) {
    if (this.has(id)) return false;
    this.pages.push(id);
    if (this.keep) write(SECTION, { version: 0, pages: this.pages });
    return true;
  }

  /** For practice and test pages, which never touch saved progress. */
  forget() { this.keep = false; }
}

/** The hero's own. */
export const pagesFound = new PagesFound();
