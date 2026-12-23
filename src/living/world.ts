import { BOTS, DEAR, FOLK, N } from './cast';
import { bots } from './bots';
import { calls } from './calls';
import { carts } from './carts';
import { chance } from './chance';
import { tell, tidy } from './chronicle';
import type { Living } from './state';
import { born, people, villages } from './village';
import { MANY, pack, wilds } from './wild';

// The living world: a handful of rules in which villages, traders, hunters and adventurers each look after themselves. How it works and what
// thousands of worlds showed: docs/LIVING_WORLD.md. Nothing in the game uses it yet. It knows nothing about pictures, sound or the browser.
//
//   const w = create(seed);
//   act(w, { do: 'light', village: 0 });   // what the player did (calls.ts)
//   step(w);                               // about every three minutes of play
//   w.calls, w.past, look(w, v)            // who asks for help, what happened and why, what a street looks like

export const VERSION = 1;
/** Every hundred days or so it turns cold for a while: less grows, everybody is hungrier. */
const YEAR = 110, COLD = 26;
export const cold = (w: Living) => (w.day % YEAR >= YEAR - COLD ? 1 : 0);

export function create(seed: number): Living {
  const w: Living = {
    version: VERSION, seed: seed | 0, day: 0, villages: [], wilds: [], people: [], packs: [], carts: [], bots: [], calls: [], past: [],
    hill: { wild: 0, until: 0, way: 1 }, you: { land: 0, stand: -1 }, next: 0, names: 0, lastDeath: -999,
  };
  for (let v = 0; v < N; v++) {
    const none = () => [-1, -1, -1, -1, -1];
    w.villages.push({ lit: false, won: false, heart: 0, whyHeart: -1, stock: [0, 0, 0, 0, 0], short: none(), bare: none(), hoard: -1, shut: -1, sick: 0, whySick: -1, broken: 0, whyBroken: -1, good: 0, feast: -999, raided: -999, whyGone: -1, tie: [0, 0, 0, 0, 0], whyTie: none(), thanks: 0, whyThanks: -1 });
    w.wilds.push({ small: MANY * (0.4 + 0.5 * chance(w, 'small', v)), fear: 0.2, whyFear: -1, freed: false, whySmall: -1 });
    const dear = DEAR.filter((d) => d.village === v), left = [...FOLK];
    for (const d of dear) { const i = left.indexOf(d.trade); if (i >= 0) left.splice(i, 1); Object.assign(born(w, v, d.trade), { name: d.name, animal: d.animal, trait: d.trait, dear: true, she: ['Nell', 'Posy', 'Isolde', 'Hester', 'Tamsin'].includes(d.name) }); w.names--; }
    for (const t of left) born(w, v, t);
    const mine = w.people.filter((p) => p.home === v);
    for (const d of dear) if (d.kin) { const a = mine.find((p) => p.name === d.name)!, b = mine.find((p) => p.name === d.kin); if (b) a.kin = b.id; }
    // half of the others belong together
    const free = mine.filter((p) => !p.dear).sort((a, b) => chance(w, 'kin', a.id) - chance(w, 'kin', b.id));
    for (let i = 0; i + 1 < free.length && i < 6; i += 2) { free[i].kin = free[i + 1].id; free[i + 1].kin = free[i].id; }
  }
  for (const p of w.people) { p.at = 'lost'; p.wild = p.home; } // the night the lamps went out
  BOTS.forEach(([name, temper], id) => w.bots.push({ id, name, temper, wild: Math.floor(chance(w, 'bot', id) * N), goal: 'walk', about: -1, until: Math.floor(chance(w, 'start', id) * 6), hurt: 0, bond: 0, why: -1, fame: 0, fond: -1, at: 'well' }));
  w.hill = { wild: Math.floor(chance(w, 'hillstart') * N), until: 20 + Math.floor(chance(w, 'hillstay') * 30), way: chance(w, 'hillway') < 0.5 ? -1 : 1 };
  for (let i = 0; i < 3; i++) { const at = Math.floor(chance(w, 'den', i) * N); if (at !== w.hill.wild) w.packs.push(pack(w, at, 3 + 3 * chance(w, 'densize', i), -1)); }
  return w;
}

/** One day of the world. */
export function step(w: Living) {
  w.day++;
  const c = cold(w), turn = w.day % YEAR;
  if (turn === YEAR - COLD) tell(w, 'cold', { land: 1 }); else if (!turn) tell(w, 'thaw', { land: 1 });
  wilds(w, c); carts(w); villages(w, c); people(w, c); bots(w); calls(w);
  if (w.day % 10 === 0) tidy(w);
}

/** What someone walking through the village would see: the economy without a single number. */
export function look(w: Living, v: number) {
  const x = w.villages[v], here = w.people.filter((p) => p.home === v && p.at === 'home');
  return {
    lamp: !x.lit ? 'dark' : x.shut >= 0 ? 'low' : 'bright',
    windows: here.length, doors: x.shut >= 0 ? 'shut' : 'open',
    stalls: x.stock.map((s, g) => (x.bare[g] >= 0 ? 'empty' : x.short[g] >= 0 ? 'thin' : s > 9 ? 'full' : 'fair')),
    packing: here.filter((p) => p.packing).map((p) => p.id), hurt: here.filter((p) => p.hurt).map((p) => p.id),
    locked: x.hoard >= 0, fever: x.sick > 0, wrecked: x.broken > w.day, feast: w.day - x.feast < 3,
  };
}

// Lists of things that look alike are saved as a table: the names of the columns once, then a row for each.
const TABLES = ['villages', 'wilds', 'people', 'packs', 'carts', 'bots', 'calls', 'past'] as const;
const short = (_: string, x: unknown) => (typeof x === 'number' && !Number.isInteger(x) ? Math.round(x * 1000) / 1000 : typeof x === 'boolean' ? +x : x);

/** The world as text. Numbers are rounded a little, so play on from what `load` gives only after really loading. */
export function save(w: Living) {
  const o: Record<string, unknown> = { ...w };
  for (const t of TABLES) { const rows = w[t] as unknown as Record<string, unknown>[], keys = rows.length ? Object.keys(rows[0]) : []; o[t] = [keys, ...rows.map((r) => keys.map((k) => r[k]))]; }
  return JSON.stringify(o, short);
}
const YES = new Set(['lit', 'won', 'dear', 'she', 'followed', 'met', 'calm', 'freed', 'gift', 'back', 'you', 'told', 'seen']);
export function load(text: string): Living {
  const o = JSON.parse(text) as Record<string, unknown>;
  for (const t of TABLES) {
    const [keys, ...rows] = o[t] as [string[], ...unknown[][]];
    o[t] = rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, YES.has(k) && typeof r[i] === 'number' ? !!r[i] : r[i]])));
  }
  return o as unknown as Living;
}
