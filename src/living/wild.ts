import { BREAD, GLASS, GOODS, IRON, LANDS, LEADER, N } from './cast';
import { chance, clamp } from './chance';
import { fresh, tell, when } from './chronicle';
import type { Living, Pack } from './state';
import { count, die, home, stir, thank } from './village';

// What lives between the villages, and wants something of its own. Small creatures eat glowmoss. Hunters eat small creatures, fear the
// Wandering Hill, other packs and the player, and look at carts and villages only when they are hungry. So a road is safe when its pack is
// fed, not only when it is gone, and a traveller who kills everything small makes the hunters hungry.

export const calls = (p: Pack) => p.name || 'the pack';
export const MANY = 12;

/** The pack becomes someone: named after the first thing it did that people talk about. */
export function name(w: Living, p: Pack, after: keyof typeof LEADER, by: number) {
  if (p.name) return;
  const options = LEADER[after].filter((n) => !w.packs.some((q) => q.name === n));
  if (!options.length) return;
  p.name = options[Math.floor(chance(w, 'name', p.id) * options.length)];
  tell(w, 'named', { land: p.wild, what: p.name, by: [by] });
}

export function scare(w: Living, wild: number, by: number, because: number) {
  const l = w.wilds[wild];
  l.fear = clamp(l.fear + by);
  if (by > 0) l.whyFear = because;
}

export function wilds(w: Living, cold: number) {
  // the Hill
  const h = w.hill;
  if (w.day >= h.until) {
    const from = h.wild;
    if (from >= 0) { w.wilds[from].small = Math.min(MANY, w.wilds[from].small + 4); tell(w, 'moss', { land: from }); }
    if (h.wild + h.way < 0 || h.wild + h.way >= N) h.way = -h.way as 1 | -1;
    h.wild += h.way; h.until = w.day + 25 + Math.floor(chance(w, 'hill') * 30);
    const id = tell(w, 'hill', { land: h.wild });
    for (const p of [...w.packs]) if (p.wild === h.wild) go(w, p, 'driven', id);
  }
  for (let i = 0; i < N; i++) {
    const l = w.wilds[i];
    l.small = clamp(l.small + 0.11 * l.small * (1 - l.small / (cold ? MANY * 0.55 : MANY)) + 0.06, 0, MANY);
    if (l.small > 5) l.whySmall = -1;
    l.fear = clamp(l.fear - (w.packs.some((p) => p.wild === i) ? 0.008 : 0.03));
    // a land where nothing small is left has no glow at night, and nobody likes to cross it
    if (l.small < 3 && l.whySmall >= 0 && l.fear < 0.62) { l.fear += 0.045; l.whyFear = l.whySmall; if (l.fear > 0.5 && !w.past.some((h) => h.kind === 'still' && h.land === i && w.day - h.day < 30)) l.whyFear = tell(w, 'still', { land: i, by: [l.whySmall] }); }
    // too many small ones, and nothing that hunts them: they come for the stores
    if (l.small > 10.5 && !w.packs.some((p) => p.wild === i) && chance(w, 'pilfer', i) < 0.035) {
      const v = w.villages[i], g = [BREAD, GLASS][Math.floor(chance(w, 'crumbs', i) * 2)];
      if (v.lit && v.stock[g] > 3) { v.stock[g] -= 2; tell(w, 'pilfer', { land: i, what: GOODS[g], by: [tell(w, 'bloom', { land: i, by: [l.whyFear] })] }); }
    }
  }
  for (const p of [...w.packs]) hunt(w, p, cold);
  // new hunters come out of the mist, where there is food and no traveller
  // The better the villages do, the more there is to smell from far away. Ahead of the long cold they come in numbers.
  const lamps = w.villages.filter((v) => v.lit).length, food = w.wilds.reduce((a, l) => a + l.small, 0) / 45, glad = 4 * Math.max(0, w.villages.reduce((a, v) => a + (v.lit ? v.heart : 0), 0) / Math.max(1, lamps) - 0.6), ahead = cold && w.packs.length < 7 && (w.day % 110 === 85 || w.day % 110 === 88);
  if (ahead || (w.packs.length < 6 && chance(w, 'came') < 0.022 * (6 - w.packs.length) / 3 * (0.5 + lamps * 0.25) * food)) {
    let to = -1, m = 0;
    for (let i = 0; i < N; i++) { const s = w.wilds[i].small - 8 * w.packs.filter((q) => q.wild === i).length - (w.you.land === i ? 5 : 0) - (h.wild === i ? 20 : 0) + 3 * chance(w, 'camewhere', i); if (s > m) { m = s; to = i; } }
    if (to >= 0) { const gap = w.past.filter((x) => x.kind === 'beaten' && x.land === to && x.n === 1 && w.day - x.day < 50).pop(); w.packs.push(pack(w, to, 3 + chance(w, 'size') * 2.5 + lamps * 0.3 + (ahead ? 3 + w.day / 200 : 0) + glad, tell(w, ahead ? 'fledcold' : 'came', { land: to, by: [gap?.id ?? -1] }))); if (ahead) { const p = w.packs[w.packs.length - 1]; p.hunger = 0.7; p.nerve = 0.6; p.whyProwl = p.why; } }
  }
}

export const pack = (w: Living, wild: number, size: number, why: number): Pack => ({ id: w.next++, wild, size, hunger: 0.55, nerve: 0.35, dread: 0, name: '', wins: 0, calm: false, stirred: w.day, why, prowl: -1, since: w.day, whyProwl: -1 });

/** Where a pack would rather be. */
function worth(w: Living, p: Pack, i: number) {
  if (w.hill.wild === i) return -9;
  let s = w.wilds[i].small * 0.9;
  for (const q of w.packs) if (q !== p && q.wild === i) s -= q.size * (q.size > p.size ? 1 : 0.4);
  if (w.you.land === i) s -= p.dread * 9;
  for (const c of w.carts) if (p.hunger > 0.5 && (c.at + (c.to > c.at || (c.back && c.from > c.at) ? 1 : 0)) === i) s += 1;
  return s - (i === p.wild ? 0 : 1.5);
}

export function go(w: Living, p: Pack, kind: string, by: number, away = -1): boolean {
  let to = -1, m = -99;
  for (const i of [p.wild - 1, p.wild + 1]) if (i >= 0 && i < N && i !== away) { const s = worth(w, p, i); if (s > m) { m = s; to = i; } }
  if (to < 0 || m < -5) return false;
  if (p.prowl >= 0) { tell(w, 'turned', { land: p.prowl, what: calls(p), by: [by] }); p.prowl = -1; }
  p.wild = to; p.since = p.stirred = w.day; p.calm = false;
  const seen = w.you.land === to;
  p.why = tell(w, kind, { land: to, what: calls(p), by: [by], seen });
  scare(w, to, 0.04 * p.size, p.why);
  return true;
}

function hunt(w: Living, p: Pack, cold: number) {
  const l = w.wilds[p.wild], want = p.size * 0.085;
  p.dread = Math.max(0, p.dread - 0.006);
  // eat
  const got = Math.min(want, Math.max(0, l.small - 1.5) * 0.25);
  l.small -= got;
  p.hunger = clamp(p.hunger + 0.045 * (cold ? 1.25 : 1) - 0.075 * (got / want));
  if (p.hunger < 0.3) p.size = Math.min(12, p.size + 0.05);
  else if (p.hunger > 0.85) p.size -= 0.09;
  if (p.size < 1.2) { tell(w, 'left', { land: p.wild, what: calls(p), by: [p.why] }); w.packs.splice(w.packs.indexOf(p), 1); return; }
  if (p.hunger > 0.6 && fresh(w, p.whyProwl, 40) < 0) p.whyProwl = p.why = tell(w, 'hungry', { land: p.wild, what: calls(p), by: [l.whySmall, p.why] });
  if (p.size > 7 && p.nerve > 0.6 && !w.past.some((x) => x.kind === 'grew' && x.n === p.id)) p.why = tell(w, 'grew', { land: p.wild, what: calls(p), n: p.id, by: [p.why] });

  // A pack that eats well and is left alone settles. It is the best guard a road can have, until someone drives it off or its food is gone.
  if (!p.calm && p.hunger < 0.45 && w.day - p.stirred > 35 && w.hill.wild !== p.wild) { p.calm = true; p.why = tell(w, 'settled', { land: p.wild, what: calls(p), by: [p.why] }); scare(w, p.wild, -0.3, p.why); }
  else if (p.calm && p.hunger > 0.75) { p.calm = false; p.stirred = w.day; p.why = tell(w, 'unsettled', { land: p.wild, what: calls(p), by: [l.whySmall, p.why] }); scare(w, p.wild, 0.25, p.why); }

  // keep away from the traveller, and from a stronger pack
  if (p.dread > 0.5 && w.you.land === p.wild && chance(w, 'shy', p.id) < 0.25 && go(w, p, 'shy', p.why)) return;
  const rival = w.packs.find((q) => q !== p && q.wild === p.wild && q.size + (q.calm ? 2.5 : 0) >= p.size + (p.calm ? 2.5 : 0));
  if (rival && chance(w, 'rival', p.id) < 0.12) {
    rival.size -= 0.8; p.size -= 1.2; rival.nerve = clamp(rival.nerve + 0.1);
    const id = tell(w, 'fought', { land: p.wild, what: calls(p), by: [p.why, rival.why] });
    go(w, p, 'moved', id);
    return;
  }

  // hungry: another wild, or else the nearest lights
  if (p.prowl >= 0) { atTheGate(w, p); return; }
  if (!p.calm && p.hunger > 0.55 && w.day - p.since > 5 && chance(w, 'roam', p.id) < 0.3) {
    const here = worth(w, p, p.wild);
    if ([p.wild - 1, p.wild + 1].some((i) => i >= 0 && i < N && worth(w, p, i) > here + 1)) { go(w, p, 'moved', p.why); return; }
  }
  // full stores can be smelled from far away: a rich village tempts a pack that is only a little hungry, a poor one hardly
  const smell = (v: number) => w.villages[v].stock.reduce((a, s) => a + s, 0) / 70;
  if (!p.calm && p.hunger > 0.4 && p.size > 3.5 && chance(w, 'prowl', p.id) < 0.05 + 0.12 * p.nerve) {
    const near = [p.wild, p.wild - 1].filter((v) => v >= 0 && w.villages[v].lit && p.hunger > 0.95 - 0.8 * smell(v) && w.day - w.villages[v].raided > 40 && !w.packs.some((q) => q.prowl === v));
    if (!near.length) return;
    const v = near.reduce((a, b) => (strength(w, a) <= strength(w, b) ? a : b));
    p.prowl = v; p.since = w.villages[v].raided = w.day;
    p.whyProwl = tell(w, 'prowl', { land: v, what: calls(p), n: p.id, by: [p.why, l.whySmall] });
    stir(w, v, -0.03, p.whyProwl);
  }
}

/** How well a village can hold out: its guards, the iron they carry, its courage and whoever stands with them. */
export function strength(w: Living, v: number) {
  const x = w.villages[v];
  return x.thanks * 0.5 + count(w, v, 'guard') * (x.bare[IRON] >= 0 ? 0.8 : 1.6) + x.heart * 4 + w.bots.filter((b) => b.goal === 'stand' && b.about === v).length * 1.2 + (w.you.stand === v ? 12 : 0) - (x.bare[GLASS] >= 0 ? 1.5 : 0);
}

/** A pack never comes without a sign: it is seen around the village for at least four days first. */
function atTheGate(w: Living, p: Pack) {
  const v = p.prowl, x = w.villages[v], days = w.day - when(w, p.whyProwl);
  if (!x.lit) { p.prowl = -1; return; }
  if (p.hunger < 0.25) { tell(w, 'turned', { land: v, what: calls(p), by: [p.why] }); p.prowl = -1; return; }
  if (days < 4 || chance(w, 'raid', p.id) > 0.3) return;
  const guards = w.people.filter((q) => q.home === v && q.at === 'home' && q.trade === 'guard' && !q.hurt), bots = w.bots.filter((b) => b.goal === 'stand' && b.about === v);
  const attack = p.size * (0.75 + 0.5 * p.nerve) + (chance(w, 'luck', p.id) - 0.5) * 4, hold = strength(w, v), unanswered = w.past.filter((h) => h.kind === 'unanswered' && h.n === p.id && w.day - h.day < 6).map((h) => h.id);
  p.prowl = -1; p.since = p.stirred = w.day;
  if (attack < hold) {
    p.size -= w.you.stand === v ? 5 : 2.2; p.nerve = clamp(p.nerve - 0.35); p.hunger = Math.min(p.hunger, 0.6); if (w.you.stand === v) p.dread = clamp(p.dread + 0.6);
    const id = p.why = tell(w, 'repelled', { land: v, what: calls(p), who: guards.map((g) => g.id), bots: bots.map((b) => b.id), by: [p.whyProwl], you: w.you.stand === v ? 'did' : undefined });
    stir(w, v, 0.14); for (const g of guards) g.why = id;
    for (const b of bots) { b.fame++; b.why = id; }
    if (w.you.stand === v) { name(w, p, 'you', id); thank(w, v, 1.5, id); for (const q of home(w, v)) { q.bond = clamp(q.bond + 0.5, -3, 3); if (q.trade === 'hand' || q.trade === 'guard') q.why = id; } }
    if (p.size < 1.2) w.packs.splice(w.packs.indexOf(p), 1); else go(w, p, 'moved', id);
    return;
  }
  const id = p.why = tell(w, 'raid', { land: v, what: calls(p), n: p.id, by: [p.whyProwl, ...unanswered, x.bare[IRON]] });
  p.hunger = 0; p.wins++; p.nerve = clamp(p.nerve + 0.2); p.size = Math.min(12, p.size + 0.5);
  name(w, p, 'raid', id);
  for (let g = 0; g < 5; g++) x.stock[g] *= g === BREAD ? 0.45 : 0.7;
  stir(w, v, -0.18, id); scare(w, p.wild, 0.3, id);
  if (attack > hold + 2) { x.broken = w.day + 12; x.whyBroken = tell(w, 'broken', { land: v, by: [id] }); }
  const brave = guards.find((g) => g.trait === 'brave' && g.kin >= 0) ?? guards.find((g) => g.trait === 'brave');
  if (brave && attack > hold + 3.5 && chance(w, 'stand', brave.id) < 0.5 && die(w, brave, `held the gate of ${LANDS[v].village} until the children were across, and did not come back.`, [id])) return;
  for (const g of guards.slice(0, 2)) { g.hurt = 10; g.why = tell(w, 'hurt', { land: v, who: [g.id], what: 'at the gate', by: [id] }); }
}


/** What a pack is doing right now, for whoever draws it. Most of it has nothing to do with the player. */
export function doing(w: Living, p: Pack): 'fleeing' | 'hiding' | 'prowling' | 'quarrelling' | 'hunting' | 'searching' | 'resting' {
  if (w.hill.wild === p.wild) return 'fleeing';
  if (p.dread > 0.5 && w.you.land === p.wild) return 'hiding';
  if (p.prowl >= 0) return 'prowling';
  if (w.packs.some((q) => q !== p && q.wild === p.wild)) return 'quarrelling';
  return p.hunger < 0.25 ? 'resting' : w.wilds[p.wild].small > 2.5 ? 'hunting' : 'searching';
}
