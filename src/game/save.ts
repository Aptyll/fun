// Progress kept in this browser between visits. Each part of the game owns one named section and checks what it reads:
// it may come from an older or newer version, or be damaged. Settings such as music do not belong here, so a new game leaves them alone.
// Each hero has their own copy of every section except those in SHARED; src/classes/who.ts names them.
// How to add a section, or change what one holds without losing anyone's progress: docs/SAVING.md

import { type ClassId, own } from '../classes/who';

const KEY = (section: string) => `fun.save.${section}`;
const PREFIX = KEY('');
const BACK = 'fun.back.';     // each section as it was one change ago, used when the section itself is damaged
const BROKEN = 'fun.broken.'; // damaged text, set aside so it could be repaired by hand
const BEFORE = 'fun.before.'; // the section as another version of the game left it
const PLAYING = 'fun.playing'; // which tab may write

/** Sections all heroes share. Starting a new game with one of them leaves these alone. */
const SHARED = ['pet'];

type Kept = Record<string, unknown>;
/** Step n turns what version n stored into what version n + 1 stores. Sections without a version count as version 0. */
export type Steps = ((old: never) => unknown)[];

const at = (key: string) => (key === PLAYING ? key : SHARED.some((s) => key.endsWith(`.${s}`)) ? `shared:${key}` : own(key));
const get = (key: string) => { try { return localStorage.getItem(at(key)); } catch { return null; } };
const put = (key: string, text: string) => { try { localStorage.setItem(at(key), text); return true; } catch { return false; } };
const drop = (key: string) => { try { localStorage.removeItem(at(key)); } catch { /* nothing stored */ } };
const plain = (o: unknown): o is Kept => typeof o === 'object' && o !== null && !Array.isArray(o);

/** What each section held when it was read. Fields this version does not know are written back as they were. */
const seen = new Map<string, Kept>();

/** What was stored, brought up to the version `steps` leads to. Null when there is nothing or it is beyond help. */
export function read(section: string, steps: Steps = []): unknown {
  for (const from of [KEY(section), BACK + section]) {
    const text = get(from);
    if (!text) continue;
    try {
      let o: unknown = JSON.parse(text);
      if (typeof o !== 'object' || !o) throw new Error('not a section');
      const version = plain(o) ? Number(o.version) || 0 : 0;
      if (steps.length && version !== steps.length) put(BEFORE + section, text);
      for (const step of steps.slice(version)) o = step(o as never);
      if (plain(o)) seen.set(section, o);
      if (from !== KEY(section)) put(KEY(section), text); // the good copy takes the damaged one's place
      return o;
    } catch (e) {
      console.warn(`Saved ${section} could not be read`, e);
      if (from === KEY(section)) { put(BROKEN + section, text); drop(from); }
    }
  }
  return null;
}

/** Stores a section. False in a private window, with storage full or in a tab that lost its turn: then it lasts for this visit only. */
export function write(section: string, value: unknown) {
  if (!mine()) return false;
  const text = JSON.stringify(plain(value) ? { ...seen.get(section), ...value } : value), old = get(KEY(section));
  if (text === old) return true;
  if (old) put(BACK + section, old);
  return put(KEY(section), text);
}

/** True when there is a game to go back to, with the hero being played or another one. Time spent looking at the title is not one. */
export function any(id?: ClassId) {
  try { return Object.keys(localStorage).some((k) => k.startsWith(own(PREFIX, id)) && k !== own(KEY('clock'), id)); } catch { return false; }
}

/** Forgets all progress of the hero being played. Reload the page afterwards, so every part starts from nothing; until then nothing more is stored. */
export function wipe() {
  try { for (const k of Object.keys(localStorage)) if ([PREFIX, BACK, BROKEN, BEFORE, 'fun.quests'].some((p) => k.startsWith(own(p)))) localStorage.removeItem(k); } catch { /* nothing stored */ }
  seen.clear();
  over = true;
}

// --- one tab at a time: the one opened last plays, so an older tab can never write old progress over newer

const me = Math.random().toString(36).slice(2);
let over = false; // this page may not store anything any more
let lost: (() => void) | null = null; // set once this tab has asked for its turn

function mine() {
  if (!over && lost) { const now = get(PLAYING); if (now && now !== me) { over = true; lost(); } }
  return !over;
}

/** Call before the first `read`. From now on only this tab stores progress, until another one is opened: then `onLost` runs. */
export function takeTurn(onLost: () => void) {
  lost = onLost;
  put(PLAYING, me);
  addEventListener('storage', (e) => { if (e.key === PLAYING) mine(); });
  addEventListener('pageshow', () => mine()); // back from the browser's memory of recent pages
}

// --- the page may end without warning, so what is not stored at once is stored when it goes out of sight

const last: (() => void)[] = [];
/** Runs `store` when the page is hidden or left, once a game has begun. For small things that are not worth storing on every change. */
export function whenLeaving(store: () => void) {
  if (last.push(store) > 1) return;
  const all = () => { if (any()) last.forEach((f) => f()); }; // a look at the title must leave the next visit a new game
  document.addEventListener('visibilitychange', () => { if (document.hidden) all(); });
  addEventListener('pagehide', all);
}
