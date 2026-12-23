import { GOODS, LANDS, N } from './cast';
import { chance, clamp } from './chance';
import { tell, when } from './chronicle';
import { crossing } from './carts';
import type { Call, CallKind, Living, Person } from './state';
import { feel, home, light, lose, stir, thank } from './village';
import { calls as called, go, name, scare } from './wild';

// People ask for help when they need it, and they ask whoever is near. Nobody is blamed for a call they never heard: only calls the player
// was told about, by being in that land while it was open, are held against them, and only a little.

const asks = (w: Living, kind: CallKind, about: number) => w.calls.some((c) => c.kind === kind && c.about === about);
const ask = (w: Living, kind: CallKind, village: number, who: number, about: number, days: number, why: number) => {
  if (kind !== 'raid' && kind !== 'light' && w.calls.filter((c) => c.village === village).length > 1) return; // nobody wants a list
  if (w.past.some((h) => h.kind === 'unanswered' && h.n === about && h.land === village && h.what !== 'a pack at the gate' && w.day - h.day < 80)) return; // they have stopped asking
  w.calls.push({ id: w.next++, kind, village, who, about, day: w.day, until: w.day + days, why, told: false });
};

export function calls(w: Living) {
  for (const p of w.packs) {
    if (p.prowl >= 0 && !asks(w, 'raid', p.id)) { const g = home(w, p.prowl); ask(w, 'raid', p.prowl, (g.find((q) => q.trade === 'guard') ?? g[0])?.id ?? -1, p.id, 6, p.whyProwl); }
    if (p.prowl < 0 && !p.calm && w.wilds[p.wild].fear > 0.55 && w.wilds[p.wild].freed && !asks(w, 'road', p.id)) {
      const v = w.villages[p.wild].lit ? p.wild : p.wild - 1;
      if (v >= 0 && w.villages[v].lit) { const t = home(w, v).find((q) => q.trade === 'trader'); if (t) ask(w, 'road', v, t.id, p.id, 14, w.wilds[p.wild].whyFear); }
    }
  }
  for (const c of w.carts) if (!c.back && c.left === 2 && w.wilds[crossing(c)].fear > 0.4 && !asks(w, 'guard', c.id)) ask(w, 'guard', c.from, c.lead, c.id, 1, w.wilds[crossing(c)].whyFear);
  for (const p of w.people) if (p.at === 'lost' && w.villages[p.home].lit && w.day - p.since === 2) ask(w, 'seek', p.home, p.kin >= 0 && w.people[p.kin].at === 'home' ? p.kin : home(w, p.home)[0]?.id ?? -1, p.id, 20, p.why);
  for (let v = 0; v < N; v++) {
    const x = w.villages[v];
    if (!x.lit) { if (x.won && !asks(w, 'light', v)) ask(w, 'light', v, -1, v, 999, x.whyGone); continue; }
    for (let g = 0; g < 5; g++) if (x.bare[g] >= 0 && w.day - when(w, x.bare[g]) === 3) ask(w, 'bring', v, home(w, v).find((q) => q.trade === 'healer' || q.trade === 'keeper')?.id ?? -1, v * 5 + g, 14, x.bare[g]);
  }
  for (const c of w.calls) if (w.you.land === c.village || (w.you.land === c.village + 1 && c.kind !== 'bring')) c.told = true;
  w.calls = w.calls.filter((c) => {
    if (over(w, c)) return false;
    if (w.day < c.until) return true;
    unanswered(w, c);
    return false;
  });
}

/** The matter has settled itself. */
function over(w: Living, c: Call) {
  switch (c.kind) {
    case 'raid': { const p = w.packs.find((q) => q.id === c.about); return !p || p.prowl !== c.village; }
    case 'road': { const p = w.packs.find((q) => q.id === c.about); return !p || w.wilds[p.wild].fear < 0.3; }
    case 'guard': { const k = w.carts.find((q) => q.id === c.about); return !k || k.you; }
    case 'seek': return w.people[c.about].at !== 'lost';
    case 'bring': return w.villages[c.village].bare[c.about % 5] < 0 || !w.villages[c.village].lit;
    case 'light': return w.villages[c.village].lit;
  }
}
export const matter = (w: Living, c: Call) => { switch (c.kind) {
  case 'raid': return 'a pack at the gate'; case 'road': return 'a pack on the road'; case 'guard': return 'a cart that needed company';
  case 'seek': return `${w.people[c.about].name}, lost in the mist`; case 'bring': return `no ${GOODS[c.about % 5]}`; case 'light': return 'a dark lamp'; } };

function unanswered(w: Living, c: Call) {
  if (!c.told || c.who < 0 || w.past.some((h) => h.kind === 'unanswered' && (h.who[0] === c.who || h.land === c.village) && w.day - h.day < 12)) return;
  const who = w.people[c.who];
  // someone who owes the player goes in their place
  const friend = c.kind === 'seek' || c.kind === 'road' ? home(w, c.village).find((p) => p.bond >= 2 && !p.hurt && p.trait !== 'timid' && p.trade !== 'child' && p.trade !== 'elder') : undefined;
  if (friend && chance(w, 'instead', friend.id) < 0.6) { instead(w, c, friend); return; }
  const id = tell(w, 'unanswered', { land: c.village, who: [c.who], what: matter(w, c), n: c.about, by: [c.why], you: 'left' });
  feel(w, c.who, who.trait === 'giving' ? -0.3 : who.trait === 'proud' ? -1.2 : -0.7, id);
  stir(w, c.village, -0.02, id); thank(w, c.village, -0.5, id);
  if (c.kind === 'seek') w.people[c.about].why = id;
  if (c.kind === 'road') { const p = w.packs.find((q) => q.id === c.about); if (p) { w.wilds[p.wild].whyFear = id; p.why = id; } }
  if (c.kind === 'guard') { const k = w.carts.find((q) => q.id === c.about); if (k) k.why = id; }
}
function instead(w: Living, c: Call, p: Person) {
  const id = p.why = tell(w, 'answered', { land: c.village, who: [p.id], what: matter(w, c), by: [c.why, p.why], you: 'left' });
  if (c.kind === 'seek') {
    const q = w.people[c.about];
    if (chance(w, 'instead2', p.id) < 0.6) { q.at = 'home'; q.since = w.day; const f = q.why = tell(w, 'foundby', { land: q.wild, who: [q.id, p.id], by: [id] }); q.wild = -1; p.why = f; stir(w, c.village, 0.12); }
    else lose(w, p, q.wild, [id]);
  } else {
    const k = w.packs.find((q) => q.id === c.about);
    if (!k) return;
    if (chance(w, 'instead2', p.id) * 6 > k.size * 0.6) { k.size -= 1.5; scare(w, k.wild, -0.25, id); p.trade = 'guard'; stir(w, c.village, 0.08); }
    else { p.hurt = 12; p.why = tell(w, 'hurt', { land: k.wild, who: [p.id], what: 'on the road', by: [id] }); }
  }
}

/** What the player can do. The game would call these when they really do it. Each returns how many days it takes. */
export type Deed = { do: 'go'; land: number } | { do: 'fight'; land: number } | { do: 'free'; land: number } | { do: 'light'; village: number } | { do: 'guard'; cart: number }
  | { do: 'seek'; person: number } | { do: 'bring'; good: number; from: number; to: number } | { do: 'stand'; village: number } | { do: 'rest' };

export function act(w: Living, d: Deed): number {
  const you = w.you, met = (v: number) => { for (const p of w.people) if (p.home === v && !p.met && p.at !== 'dead') p.met = true; };
  const answers = (kind: CallKind, about: number) => { const c = w.calls.find((q) => q.kind === kind && q.about === about); if (c) w.calls.splice(w.calls.indexOf(c), 1); return c; };
  you.stand = -1;
  switch (d.do) {
    case 'rest': return 1;
    case 'go': you.land = d.land; if (w.villages[d.land].lit) met(d.land); return 1;
    case 'fight': {
      you.land = d.land;
      const l = w.wilds[d.land], p = w.packs.filter((q) => q.wild === d.land).sort((a, b) => b.size - a.size)[0];
      if (!p) { l.small *= 0.4; if (l.small < 3) l.whySmall = tell(w, 'thinned', { land: d.land, you: 'did' }); return 2; }
      const c = answers('road', p.id), id = tell(w, 'beaten', { land: d.land, what: called(p), n: p.calm ? 1 : 0, by: [c?.why ?? -1, p.why], you: 'did' });
      l.small *= 0.55; if (l.small < 3) l.whySmall = id; p.size -= 3; p.nerve = clamp(p.nerve - 0.4); p.dread = clamp(p.dread + 0.6); p.why = id; p.calm = false; p.stirred = w.day; scare(w, d.land, -0.6, id);
      if (p.prowl >= 0) { answers('raid', p.id); stir(w, p.prowl, 0.1); p.prowl = -1; }
      if (c) { feel(w, c.who, 1, id); stir(w, c.village, 0.06); thank(w, c.village, 1, id); }
      if (p.size < 1.2) w.packs.splice(w.packs.indexOf(p), 1); else { if (p.wins || p.name) name(w, p, 'you', id); go(w, p, 'scattered', id); }
      return p.name ? 3 : 2;
    }
    case 'free': you.land = d.land; w.wilds[d.land].freed = true; w.wilds[d.land].fear = Math.min(0.2, w.wilds[d.land].fear); tell(w, 'freed', { land: d.land, you: 'did' }); return 4;
    case 'light': {
      const v = d.village, again = w.villages[v].won;
      you.land = v; answers('light', v);
      light(w, v, tell(w, again ? 'relit' : 'lit', { land: v, by: again ? [w.villages[v].whyGone] : [], you: 'did' })); met(v);
      return 1;
    }
    case 'guard': { const c = w.carts.find((q) => q.id === d.cart); if (!c) return 1; answers('guard', c.id); c.you = true; you.land = crossing(c); met(c.from); return 2; }
    case 'seek': {
      const p = w.people[d.person], c = answers('seek', p.id);
      if (p.at !== 'lost') return 1;
      you.land = p.wild; const wild = p.wild;
      p.at = 'home'; p.wild = -1; p.since = w.day; p.met = true;
      const id = tell(w, 'found', { land: wild, who: [p.id], by: [p.why], you: 'did' });
      feel(w, p.id, 2, id); if (p.kin >= 0) feel(w, p.kin, 1.5, id); if (c && c.who !== p.kin) feel(w, c.who, 0.7, id);
      stir(w, p.home, 0.1); thank(w, p.home, 1, id);
      return 3;
    }
    case 'bring': {
      const a = w.villages[d.from], b = w.villages[d.to], n = Math.min(4, a.stock[d.good] - 1), c = answers('bring', d.to * 5 + d.good);
      if (n < 1) return 1;
      a.stock[d.good] -= n; b.stock[d.good] += n; you.land = d.to; met(d.to); met(d.from);
      const id = tell(w, 'brought', { land: d.to, what: `${GOODS[d.good]} from ${LANDS[d.from].village}`, by: [c?.why ?? -1], you: 'did' });
      stir(w, d.to, 0.12); if (c) thank(w, d.to, 1, id); if (c) feel(w, c.who, 1, id);
      return 1;
    }
    case 'stand': you.land = d.village; you.stand = d.village; met(d.village); { const c = w.calls.find((q) => q.kind === 'raid' && q.village === d.village); if (c) feel(w, c.who, 0.5, c.why); } return 3;
  }
}
