import { settings } from '../game/settings';
import type { Stats } from '../game/stats';
import { keys, type KeyUse } from '../input/bindings';
import { compare, type Change } from '../loot/compare';
import type { Gear } from '../loot/gear';
import { aboutOf, nameOf, powerScale, slotOf, STATS, type Item } from '../loot/items';
import { POWERS } from '../loot/powertable';
import { SETS } from '../loot/sets';

// What every screen with items in it says about one, and how keys and a controller move between them. The gear screen and the counter share it.

const RARITY_NAME: Record<Item['rarity'], string> = { common: 'Common', magic: 'Magic', rare: 'Rare', legendary: 'Legendary' };
const WAYS: Partial<Record<KeyUse, [number, number]>> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
const ARROWS: Record<string, KeyUse> = { ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'down', ArrowUp: 'up' }; // always, and the player's own walking keys too

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
export const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;

export const title = (i: Item) => [el('h3', '', nameOf(i)), el('p', 'kind', `${RARITY_NAME[i.rarity]}, level ${i.level}. ${aboutOf(i)}`)];
export const powerOf = (i: Item) => el('p', 'power', i.power ? POWERS[i.power].text(powerScale(i)) : '');

/** Numbers before and after. */
export function changes(list: Change[]) {
  const t = el('table');
  for (const c of list) { const r = t.insertRow(); r.append(el('td', '', STATS[c.stat].name), el('td', '', c.from), el('td', '', '→'), el('td', c.good ? 'up' : 'down', settings.marks ? `${c.to} ${c.good ? '▲' : '▼'}` : c.to)); }
  return t;
}

/** An item against the worn one. The answer comes first, so that a long description never pushes it out of a low window. */
export function versus(i: Item, gear: Gear, stats: Stats): HTMLElement[] {
  const c = compare(i, gear.worn, stats), old = gear.worn[slotOf(i)], out: HTMLElement[] = [el('p', `says ${c.verdict}`, c.says), changes(c.changes)];
  if (i.power) out.push(powerOf(i));
  if (c.broken) out.push(el('p', 'down', `Gives up: ${SETS[c.broken].three}`));
  if (c.lost && old) out.push(el('p', 'down', `Gives up: ${POWERS[c.lost].text(powerScale(old))}`));
  return out;
}

/** Which way a key leads, if any. */
export function wayOf(code: string) { const use = ARROWS[code] ?? keys.use(code); return use && WAYS[use]; }

/** Focuses the next of `which` that way. Up and down never skip a row, so buttons between two grids are met from every column. */
export function stepTo(root: HTMLElement, which: string, [dx, dy]: [number, number]) {
  const at = document.activeElement?.getBoundingClientRect();
  if (!at) return;
  const ahead = [...root.querySelectorAll<HTMLElement>(which)].filter((b) => b.offsetParent).map((b) => {
    const r = b.getBoundingClientRect(), x = r.x + r.width / 2 - at.x - at.width / 2, y = r.y + r.height / 2 - at.y - at.height / 2;
    return { b, along: x * dx + y * dy, off: Math.abs(x * dy) + Math.abs(y * dx) };
  }).filter((o) => o.along > 8 && (dy || o.off < at.height / 2));
  const row = Math.min(...ahead.map((o) => o.along)) + (dy ? 12 : 0);
  ahead.filter((o) => o.along <= row).sort((a, b) => a.off - b.off)[0]?.b.focus();
}
