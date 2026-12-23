// Simulated players. Each looks at the world as a real one could (calls they were told about, what is near) and decides what to do next.
// They are crude on purpose: they stand for ways of playing, not for people. Each returns a deed (see src/living/calls.ts) or nothing.

/** The main story: free a land's guardian, light its lamp, one land after the other. `pace`: days of other play between two steps. */
const story = (w, m, pace) => {
  if (w.day < (m.next ?? 0)) return;
  for (let i = 0; i < 5; i++) {
    if (!w.wilds[i].freed) { m.next = w.day + 2; return { do: 'free', land: i }; }
    if (!w.villages[i].won) { m.next = w.day + pace; return { do: 'light', village: i }; }
  }
};
const lit = (w) => w.villages.flatMap((v, i) => (v.lit ? [i] : []));
const reach = (w) => w.wilds.flatMap((l, i) => (l.freed ? [i] : []));
/** Where to get what is missing: the village with the most of it, if it can spare some. */
const source = (w, good, not) => { let from = -1, n = 5; for (const i of lit(w)) if (i !== not && w.villages[i].stock[good] > n) { n = w.villages[i].stock[good]; from = i; } return from; };
const answer = (w, c) => {
  switch (c.kind) {
    case 'raid': return { do: 'stand', village: c.village };
    case 'road': { const p = w.packs.find((q) => q.id === c.about); return p && { do: 'fight', land: p.wild }; }
    case 'guard': return { do: 'guard', cart: c.about };
    case 'seek': return { do: 'seek', person: c.about };
    case 'bring': { const from = source(w, c.about % 5, c.village); return from >= 0 ? { do: 'bring', good: c.about % 5, from, to: c.village } : undefined; }
    case 'light': return { do: 'light', village: c.village };
  }
};
const URGENT = { light: 6, raid: 5, seek: 4, bring: 3, guard: 2, road: 1 };
const pick = (w, can) => w.calls.filter((c) => c.told && can(c)).sort((a, b) => URGENT[b.kind] - URGENT[a.kind]).map((c) => answer(w, c)).find(Boolean);
/** Nothing asked for: walk somewhere, fight a little on the way. */
const wander = (w, rnd, lands) => { const at = lands[Math.floor(rnd() * lands.length)] ?? 0; return rnd() < 0.5 ? { do: 'fight', land: at } : { do: 'go', land: at }; };
const biggest = (w, lands) => w.packs.filter((p) => lands.includes(p.wild)).sort((a, b) => b.size - a.size)[0];

export const PLAYERS = {
  ordinary: { what: 'does a bit of everything: answers one call in three, fights, strolls, sorts their bag', next: (w, m, rnd) => { const s = story(w, m, 14); if (s) return s; const r = rnd(); return (r < 0.35 ? pick(w, () => true) : r < 0.6 ? { do: 'rest' } : undefined) ?? wander(w, rnd, reach(w)); } },
  helper: { what: 'answers whoever asks, the most urgent first', next: (w, m, rnd) => story(w, m, 14) ?? (rnd() < 0.6 ? pick(w, () => true) : undefined) ?? wander(w, rnd, reach(w)) },
  fighter: { what: 'fights everywhere, never listens to anyone', next: (w, m, rnd) => { const s = story(w, m, 14); if (s) return s; const p = biggest(w, reach(w)); return rnd() < 0.75 ? { do: 'fight', land: p ? p.wild : reach(w)[Math.floor(rnd() * reach(w).length)] ?? 0 } : { do: 'go', land: reach(w)[Math.floor(rnd() * reach(w).length)] ?? 0 }; } },
  avoider: { what: 'helps, but never goes back to Bellfrost after its lamp', next: (w, m, rnd) => story(w, m, 14) ?? pick(w, (c) => c.village !== 1 && !(c.kind === 'road' && w.packs.some((p) => p.id === c.about && p.wild === 1)) && !(c.kind === 'seek' && w.people[c.about].wild === 1)) ?? wander(w, rnd, reach(w).filter((i) => i !== 1)) },
  favourite: { what: 'lives for Lilybank and ignores everyone else', next: (w, m, rnd) => {
    const s = story(w, m, 14); if (s) return s;
    if (!w.villages[2].won) return wander(w, rnd, reach(w));
    const c = pick(w, (q) => q.village === 2); if (c) return c;
    const thin = w.villages[2].short.findIndex((id) => id >= 0), from = thin >= 0 ? source(w, thin, 2) : -1; // brings things before anyone asks
    if (from >= 0) return { do: 'bring', good: thin, from, to: 2 };
    return rnd() < 0.6 ? { do: 'go', land: 2 } : { do: 'fight', land: rnd() < 0.5 ? 2 : 3 }; } },
  hurrier: { what: 'runs through the story, then only strolls', next: (w, m, rnd) => story(w, m, 2) ?? { do: 'go', land: Math.floor(rnd() * 5) } },
  idler: { what: 'plays the story, then stands in Hearthwick', next: (w, m) => story(w, m, 14) ?? { do: 'go', land: 0 } },
  nobody: { what: 'does nothing at all from the first minute', next: () => ({ do: 'rest' }) },
};

/** Plays one world for `days`. `change(w, deed)` may replace what the player does: that is how two futures of one world are compared. */
export function play(L, seed, name, days = 400, { change, each } = {}) {
  const w = L.world.create(seed), m = {}, P = PLAYERS[name];
  let k = seed * 7919 + 17; const rnd = () => { k = (Math.imul(k ^ (k >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return ((k ^ (k >>> 13)) >>> 0) / 4294967296; };
  let busy = 0;
  for (let d = 0; d < days; d++) {
    if (busy <= 0) { let deed = P.next(w, m, rnd) ?? { do: 'rest' }; if (change) deed = change(w, deed) ?? deed; busy = L.calls.act(w, deed); }
    busy--;
    L.world.step(w);
    each?.(w);
  }
  return w;
}
