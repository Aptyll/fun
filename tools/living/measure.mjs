// Measures one simulated world. judge.mjs runs this for thousands of them.
import { play, PLAYERS } from './players.mjs';

export const DAYS = 400, HOUR = 20; // a day is about three minutes of play
export const SETBACK = new Set(['bare', 'robbed', 'raid', 'broken', 'lost', 'hurt', 'dead', 'gone', 'dark', 'hoard', 'spoiled', 'ill']);
/** What a player would notice or hear people talk about. Everything else is only kept as a reason. */
export const NOTABLE = new Set([...SETBACK, 'lit', 'relit', 'kindled', 'found', 'foundby', 'wandered', 'answered', 'moved', 'driven', 'fought', 'grew', 'hill', 'cold', 'named', 'held', 'stayed', 'gift', 'repaid', 'refused', 'prowl', 'repelled', 'turned', 'took up', 'guard', 'stranger', 'feast', 'shutters', 'open', 'cleared', 'beatenback', 'fond', 'pilfer', 'fledcold', 'still', 'settled', 'unsettled', 'grudge', 'went', 'wed', 'child', 'grown', 'back']);
const LANDS = [0, 1, 2, 3, 4];

/** Plays a world and keeps every page of its chronicle. */
export function record(L, seed, name, days = DAYS, more = {}) {
  const pages = [];
  L.chronicle.archive.write = (h) => pages.push(h);
  const w = play(L, seed, name, days, more);
  L.chronicle.archive.write = null;
  return { w, pages };
}

/** Every page that led to this one, nearest first. */
export function roots(pages, h, deep = 12) {
  const at = new Map(pages.map((p) => [p.id, p])), out = [], seen = new Set([h.id]);
  let row = [h];
  for (let k = 1; k <= deep && row.length; k++) { const next = []; for (const p of row) for (const id of p.by) if (!seen.has(id)) { seen.add(id); const q = at.get(id); if (q) { next.push(q); out.push({ p: q, k }); } } row = next; }
  return out;
}

/** The sign that should have come first, and how many days before. Null when this kind of thing needs none. */
const SIGN = { bare: ['thin', 5], raid: ['prowl', 4], dark: ['shutters', 8], gone: [['packing', 'dark', 'lit', 'relit', 'kindled'], 0], dead: [['robbed', 'ill', 'raid', 'bare'], 0] };

export function measure(L, seed, name) {
  const days = { dark: 0, won: 0 }, run = [0, 0, 0, 0, 0], longest = [0, 0, 0, 0, 0]; let alive = 0, hill = 0, all = 0, afterAll = 0, heart = 0, us = 0;
  const t = performance.now();
  const { w, pages } = record(L, seed, name, DAYS, { each: (x) => {
    let lit = 0, won = 0;
    const near = x.packs.filter((p) => p.wild === x.you.land).map((p) => L.wild.doing(x, p)); if (near.some((d) => d !== 'hiding')) alive++; if (x.hill.wild === x.you.land) hill++;
    for (const v of LANDS) { const y = x.villages[v]; if (!y.won) continue; won++; heart += y.heart; if (y.lit) { lit++; run[v] = 0; } else longest[v] = Math.max(longest[v], ++run[v]); }
    days.won += won; days.dark += won - lit; if (won === 5) { afterAll++; if (!lit) all++; }
  } });
  us = (performance.now() - t) / DAYS * 1000;
  const n = {}; for (const h of pages) n[h.kind] = (n[h.kind] ?? 0) + 1;
  const notable = pages.filter((h) => NOTABLE.has(h.kind)), bad = notable.filter((h) => SETBACK.has(h.kind)), at = new Map(pages.map((p) => [p.id, p]));
  // quiet stretches, once the first lamp burns
  let quiet = 0, last = pages.find((h) => h.kind === 'lit')?.day ?? 0; for (const h of notable) { if (h.day < last) continue; quiet = Math.max(quiet, h.day - last); last = h.day; } quiet = Math.max(quiet, DAYS - last);
  let signed = 0, need = 0, early = 0, why = 0, deep = 0, blameless = 0;
  for (const h of bad) {
    const s = SIGN[h.kind], r = roots(pages, h);
    if (s) { need++; const hit = r.find(({ p }) => [s[0]].flat().includes(p.kind)); if (hit) { signed++; if (h.day - hit.p.day >= s[1]) early++; } }
    if (h.by.some((id) => at.has(id)) || ['spoiled', 'ill'].includes(h.kind)) why++; else blameless++;
    deep += Math.max(0, ...r.map((x) => x.k));
  }
  const wrong = w.people.filter((p) => p.at === 'dead' && (p.dear || p.trade === 'child')).length;
  return {
    seed, name, us, alive: alive / DAYS, hill: hill / DAYS, save: L.world.save(w).length, dark: days.won ? days.dark / days.won : 0, darks: n.dark ?? 0, all, longest: Math.max(...longest), endDark: w.villages.filter((v) => v.won && !v.lit).length, heart: days.won ? heart / days.won : 0,
    notable: notable.length, bad: bad.length, quiet, need, signed, early, why, deep: bad.length ? deep / bad.length : 0,
    late: notable.filter((h) => h.day > DAYS - 100).length, kinds: new Set(notable.map((h) => h.kind)).size,
    yours: notable.filter((h) => h.you === 'did').length, left: notable.filter((h) => h.you === 'left').length, witness: notable.filter((h) => h.seen && !h.you).length, seen: notable.filter((h) => h.seen).length,
    dead: n.dead ?? 0, wrong, lost: n.lost ?? 0, raids: n.raid ?? 0, repelled: n.repelled ?? 0, robbed: n.robbed ?? 0, gifts: (n.gift ?? 0) + (n.repaid ?? 0), moves: n.gone ?? 0, bare: n.bare ?? 0, feasts: n.feast ?? 0,
    // what the world has become, in numbers that can be compared between worlds
    end: LANDS.flatMap((v) => [w.villages[v].heart, w.villages[v].lit ? 1 : 0, w.people.filter((p) => p.home === v && p.at !== 'dead' && p.at !== 'lost').length / 12, w.wilds[v].fear]),
    mark: Object.fromEntries(Object.entries(notable.reduce((o, h) => { const k = `${h.kind}@${h.land}`; o[k] = (o[k] ?? 0) + 1; return o; }, {}))),
  };
}

/**
 * Two futures of one world: the player answers a call, or lets it pass. Everything before is the same, and in both the player then rests for
 * `days`, so whatever differs comes from that one choice. Luck does not differ: see src/living/chance.ts.
 */
export function fork(L, seed, name, days = 60) {
  const at = 80 + (seed * 37) % 220;
  let text = null, deed = null, kind = '', home = -1;
  const keep = L.world.save, urgent = { 'stand': 'raid', 'seek': 'seek', 'bring': 'bring', 'guard': 'guard', 'light': 'light', 'fight': 'road' };
  play(L, seed, name, at + 60, { change: (w, d) => {
    if (!text && w.day >= at && urgent[d.do] && (d.do !== 'fight' || w.calls.some((c) => c.kind === 'road' && c.told)) ) { text = keep(w); deed = d; kind = urgent[d.do]; home = d.village ?? d.to ?? (d.do === 'seek' ? w.people[d.person].home : d.do === 'guard' ? w.carts.find((c) => c.id === d.cart)?.from : w.calls.find((c) => c.kind === 'road')?.village) ?? 0; }
    return d; } });
  if (!text) return null;
  const go = (yes) => {
    const w = L.world.load(text), pages = [], had = new Set(w.past.map((h) => h.id));
    L.chronicle.archive.write = (h) => pages.push(h);
    let heart = 0, low = 1, busy = yes ? L.calls.act(w, deed) : 0;
    for (let d = 0; d < days; d++) { if (busy-- <= 0 && w.you.stand >= 0) w.you.stand = -1; L.world.step(w); heart += w.villages[home].heart / days; low = Math.min(low, w.villages[home].heart); }
    L.chronicle.archive.write = null;
    return { w, heart, low, pages: pages.filter((h) => !had.has(h.id)) };
  };
  const a = go(true), b = go(false), key = (h) => `${h.kind}|${h.land}|${h.what}|${h.who.join()}`, count = (p) => { const m = new Map(); for (const h of p) if (NOTABLE.has(h.kind)) m.set(key(h), [...(m.get(key(h)) ?? []), h]); return m; };
  const A = count(a.pages), B = count(b.pages), only = (x, y) => [...x].flatMap(([k, l]) => l.slice(y.get(k)?.length ?? 0));
  // Is what the world says about it true? Follow each page back to the choice itself, and see whether it is missing in the other future.
  const start = L.world.load(text).day, seed0 = (p, k) => p.pages.filter((h) => h.you === k && !h.far && h.day - start < 25).slice(0, 1).map((h) => h.id);
  const traced = (p, k, other) => { const from = new Set(seed0(p, k)), l = p.pages.filter((h) => NOTABLE.has(h.kind) && (from.has(h.id) || roots(p.pages, h, 5).some(({ p: q }) => from.has(q.id)))), o = new Set(other.pages.map(key)); return [l.length, l.filter((h) => !o.has(key(h))).length]; };
  const did = only(A, B), left = only(B, A), bad = (l) => l.filter((h) => SETBACK.has(h.kind));
  const there = (l) => bad(l).filter((h) => h.land === home || h.who.some((i) => a.w.people[i]?.home === home)).length, heart = (w) => w.villages.reduce((s, v) => s + (v.won ? v.heart : 0), 0), lit = (w) => w.villages.filter((v) => v.lit).length;
  const [t1, r1] = traced(a, 'did', b), [t2, r2] = traced(b, 'left', a);
  return { seed, name, kind, traced: t1 + t2, right: r1 + r2, thereDid: there(a.pages), thereLeft: there(b.pages), at: a.heart - b.heart, low: a.low - b.low, did: did.length, left: left.length, badDid: bad(did).length, badLeft: bad(left).length, same: [...A].reduce((s, [k, l]) => s + Math.min(l.length, B.get(k)?.length ?? 0), 0),
    said: left.filter((h) => h.you).length, saidDid: did.filter((h) => h.you).length, heart: heart(a.w) - heart(b.w), lit: lit(a.w) - lit(b.w), first: Math.min(99, ...[...did, ...left].map((h) => h.day)) - L.world.load(text).day,
    people: a.w.people.filter((p, i) => b.w.people[i] && (p.home !== b.w.people[i].home || p.at !== b.w.people[i].at || p.trade !== b.w.people[i].trade)).length };
}
export { PLAYERS };
