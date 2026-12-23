import { CLOTH, GOODS, LANDS, MEDICINE, N } from './cast';
import { chance, clamp } from './chance';
import { fresh, tell, when } from './chronicle';
import type { Cart, Living, Person } from './state';
import { die, feel, FULL, lose, owe, price, stir, thank } from './village';
import { name, scare } from './wild';

// Traders carry what one village has too much of to where it is missed. They decide by themselves where to go, and whether they dare to.

/** The wilds a cart crosses on the way from a to b. */
const between = (a: number, b: number) => { const r: number[] = []; for (let i = Math.min(a, b) + 1; i <= Math.max(a, b); i++) r.push(i); return r; };
export const crossing = (c: Cart) => { const goal = c.back ? c.from : c.to; return goal > c.at ? c.at + 1 : c.at; };

export function carts(w: Living) {
  for (const p of w.people) if (p.trade === 'trader' && p.at === 'home' && !p.hurt && !p.packing && w.villages[p.home].lit && chance(w, 'trade', p.id) < 0.45) setOut(w, p);
  for (const c of [...w.carts]) {
    if (c.left > 1) { c.left--; if (c.left === 1) meet(w, c); continue; }
    c.at += (c.back ? c.from : c.to) > c.at ? 1 : -1;
    if (c.at === (c.back ? c.from : c.to)) arrive(w, c); else c.left = 2;
  }
}

function setOut(w: Living, p: Person) {
  const v = p.home, x = w.villages[v];
  let best: { g: number; to: number; s: number; gift: boolean; passing: boolean } | null = null, scared = -1, scaredOf = 0, scaredGood = 0;
  const dare = p.trait === 'brave' ? 0.75 : p.trait === 'timid' ? 0.35 : 0.52;
  for (let to = 0; to < N; to++) {
    const y = w.villages[to];
    if (to === v || !y.lit) continue;
    const way = between(v, to);
    if (way.some((i) => !w.wilds[i].freed)) continue;
    for (let g = 0; g < 5; g++) {
      if (x.stock[g] < 5 || y.stock[g] > 8) continue;
      if (w.carts.some((c) => c.to === to && c.good === g && !c.back && c.from === v)) continue;
      const bare = y.bare[g] >= 0;
      if (x.hoard >= 0) { // asked, and kept it back
        if (bare && chance(w, 'ask', v, to) < 0.1 && !w.past.some((h) => h.kind === 'refused' && h.land === v && h.n === to && w.day - h.day < 40)) { const id = tell(w, 'refused', { land: v, what: GOODS[g], n: to, by: [x.hoard, y.bare[g]] }); owe(w, to, v, -1, id); }
        continue;
      }
      const debt = x.tie[to], passing = x.thanks >= 0.8 && fresh(w, x.whyThanks, 40) >= 0, gift = bare && debt > -1 && (passing ? x.heart > 0.45 : x.heart > 0.6 && (debt >= 1 || x.stock[g] > 9));
      const s = price(y, g) - (x.stock[g] > 7 ? 1.1 : 1.35) - 0.15 * way.length + (gift ? 1.5 : 0) + 0.3 * debt + 0.2 * chance(w, 'liking', p.id, to * 5 + g);
      const danger = Math.max(...way.map((i) => w.wilds[i].fear));
      if (g === v && bare && debt <= -1 && x.stock[g] > 8) { // they remember being refused, and do not send any either
        if (!w.past.some((h) => h.kind === 'grudge' && h.land === v && h.n === to && w.day - h.day < 60)) tell(w, 'grudge', { land: v, what: GOODS[g], n: to, by: [x.whyTie[to], y.bare[g]] });
        continue;
      }
      if (danger > dare + (bare ? 0.12 : 0)) { if (s > 1.2 && danger > scaredOf) { scaredOf = danger; scared = way.find((i) => w.wilds[i].fear === danger)!; scaredGood = g; } continue; }
      if (s > 0.3 && (!best || s > best.s)) best = { g, to, s, gift, passing };
    }
  }
  if (!best) {
    if (scared >= 0 && !w.past.some((h) => h.kind === 'stayed' && h.n === scared && w.day - h.day < 25)) p.why = tell(w, 'stayed', { land: v, who: [p.id], what: GOODS[scaredGood], n: scared, by: [w.wilds[scared].whyFear] });
    return;
  }
  const load = Math.min(9, x.stock[best.g] - 2.5) * (x.bare[CLOTH] >= 0 ? 0.7 : 1);
  x.stock[best.g] -= load; p.at = 'road';
  const guards: number[] = [];
  const danger = Math.max(...between(v, best.to).map((i) => w.wilds[i].fear));
  if (danger > 0.2) { const g = w.people.find((q) => q.home === v && q.at === 'home' && q.trade === 'guard' && !q.hurt); if (g) { g.at = 'road'; guards.push(g.id); } }
  w.carts.push({ id: w.next++, from: v, to: best.to, at: v, left: 2, good: best.g, load, gift: best.gift, back: false, lead: p.id, guards, bots: [], you: false, why: best.gift ? (best.passing ? x.whyThanks : x.whyTie[best.to]) : -1 });
}

/** Halfway across. A pack that is fed lets a cart go by. */
function meet(w: Living, c: Cart) {
  const i = crossing(c), l = w.wilds[i];
  // small creatures carry their glow along the road. Where hardly any are left it is dark between the lamps, and people stray
  if (l.small < 2.6 && l.whySmall >= 0 && !c.you && chance(w, 'stray', c.id) < 0.05) {
    const q = w.people[c.guards[0] ?? c.lead];
    lose(w, q, i, [l.whySmall]); drop(c, q);
    if (q.id === c.lead) { homeward(w, c); return; }
  }
  c.bots = w.bots.filter((b) => b.goal === 'guard' && b.about === c.id && b.wild === i).map((b) => b.id);
  for (const p of w.packs) {
    if (p.wild !== i || p.prowl >= 0 || p.calm || p.hunger < 0.35 || chance(w, 'meet', p.id, c.id) > p.hunger * (0.35 + p.nerve * 0.4)) continue;
    const lead = w.people[c.lead], guards = c.guards.map((id) => w.people[id]), v = c.from;
    const attack = p.size * (0.7 + 0.5 * p.nerve) + (chance(w, 'ambush', p.id, c.id) - 0.5) * 4, hold = 1.5 + guards.length * 1.8 + c.bots.length * 2 + (c.you ? 11 : 0);
    if (attack < hold) {
      p.size -= c.you ? 4 : 1; p.nerve = clamp(p.nerve - 0.15); if (c.you) p.dread = clamp(p.dread + 0.4);
      const id = p.why = tell(w, 'held', { land: i, pack: p.name, who: [lead.id, ...c.guards], bots: c.bots, what: GOODS[c.good], by: [p.why, c.why], you: c.you ? 'did' : undefined });
      scare(w, i, -0.15, id); c.why = id;
      for (const b of c.bots) { w.bots[b].fame++; w.bots[b].why = id; }
      if (c.you) { thank(w, v, 1, id); for (const q of [lead, ...guards]) feel(w, q.id, 1, id); }
      if (p.size < 1.2) w.packs.splice(w.packs.indexOf(p), 1);
      return;
    }
    // it takes the load; the people get away, most of the time
    const asked = w.past.filter((h) => h.kind === 'unanswered' && h.n === c.id).map((h) => h.id);
    const id = tell(w, 'robbed', { land: i, pack: p.name, who: [lead.id], bots: c.bots, what: GOODS[c.good], n: c.back ? c.from : c.to, by: [p.why, l.whyFear, ...asked] });
    p.why = id; p.stirred = w.day; p.hunger = Math.max(0, p.hunger - 0.25 - c.load * 0.07); p.wins++; p.nerve = clamp(p.nerve + 0.15); c.load = 0; lead.why = id;
    name(w, p, GOODS[c.good], id); scare(w, i, 0.3, id); stir(w, v, -0.04, id);
    for (const b of c.bots) { w.bots[b].hurt = 8; w.bots[b].goal = 'rest'; w.bots[b].why = id; }
    const hard = attack - hold, out = [lead, ...guards], brave = guards.find((g) => g.trait === 'brave') ?? (lead.trait === 'brave' ? lead : undefined);
    if (brave && hard > 3 && chance(w, 'last', brave.id) < 0.35 && die(w, brave, `stood in the road in ${LANDS[i].wild} until ${out.length > 1 ? 'the others were' : 'the cart horse was'} away, and was found in the morning.`, [id])) { drop(c, brave); if (c.lead === brave.id) { homeward(w, c); return; } }
    else if (hard > 1) {
      const q = out[Math.floor(chance(w, 'who', c.id) * out.length)];
      if (chance(w, 'lost', q.id) < 0.45) { lose(w, q, i, [id]); drop(c, q); if (q === lead) { homeward(w, c); return; } }
      else { q.hurt = 9; q.why = tell(w, 'hurt', { land: i, who: [q.id], what: `on the road in ${LANDS[i].wild}`, by: [id] }); }
    }
    return;
  }
}
const drop = (c: Cart, p: Person) => { c.guards = c.guards.filter((id) => id !== p.id); };
/** Nobody leads the cart any more: the others walk home. */
function homeward(w: Living, c: Cart) {
  for (const id of c.guards) if (w.people[id].at === 'road') w.people[id].at = 'home';
  w.carts.splice(w.carts.indexOf(c), 1);
}

function arrive(w: Living, c: Cart) {
  const v = c.at, x = w.villages[v];
  const unload = () => {
    if (c.load < 0.5) return;
    if (!x.lit) return; // a dark village: the cart turns round with its load
    const need = x.bare[c.good] >= 0 || (x.short[c.good] >= 0 && w.day - when(w, x.short[c.good]) > 5), why = x.bare[c.good] >= 0 ? x.bare[c.good] : x.short[c.good], bare = x.bare[c.good] >= 0;
    x.stock[c.good] = Math.min(FULL, x.stock[c.good] + c.load);
    if (need) {
      const again = c.gift && w.villages[c.from].tie[v] >= 1 && !c.back;
      const id = tell(w, again ? 'repaid' : c.gift && !c.back ? 'gift' : 'arrived', { land: v, who: [c.lead], what: GOODS[c.good], n: c.from, by: [why, c.why] });
      stir(w, v, bare ? 0.12 : 0.05); if (!c.back) { owe(w, v, c.from, c.gift ? 1.2 : 0.3, id); if (again) w.villages[c.from].tie[v] -= 0.8; }
      if (c.you) thank(w, v, 0.7, id);
      if (c.you) for (const q of w.people) if (q.home === v && q.at === 'home') q.bond = clamp(q.bond + 0.2, -3, 3);
    }
    c.load = 0;
  };
  unload();
  if (c.back || !w.villages[c.from].lit) {
    for (const id of [c.lead, ...c.guards]) if (w.people[id].at === 'road') { w.people[id].at = 'home'; if (!w.villages[w.people[id].home].lit) lose(w, w.people[id], w.people[id].home, [w.villages[w.people[id].home].whyGone]); }
    w.carts.splice(w.carts.indexOf(c), 1);
    return;
  }
  // home again, with whatever is needed there
  c.back = true; c.left = 2; c.you = false; c.gift = false;
  const y = w.villages[c.from];
  let g = -1, m = 0.4;
  if (x.lit && x.hoard < 0) for (let i = 0; i < 5; i++) if (x.stock[i] > 5) { const s = price(y, i) - price(x, i); if (s > m) { m = s; g = i; } }
  c.good = g < 0 ? MEDICINE : g; c.load = g < 0 ? 0 : Math.min(9, x.stock[g] - 2.5);
  if (g >= 0) x.stock[g] -= c.load;
}
