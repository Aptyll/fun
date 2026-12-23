import { BREAD, CLOTH, GLASS, GOODS, IRON, LANDS, MEDICINE, N, animalOf, nameOf, TRAITS, type Trade } from './cast';
import { chance, clamp } from './chance';
import { find, fresh, tell, when } from './chronicle';
import type { Happening, Living, Person, Village } from './state';

// How a village lives. People make one thing and need five. Whatever is missing is missed in its own way:
//   bread     fear grows fastest, and people leave        iron    guards cannot hold a pack
//   medicine  a fever does not end, wounds heal slowly    cloth   the cold makes people ill
//   glass     lamps burn low, and people lose their way
// Fear makes people keep things back, which makes others go short: it spreads. So does giving.

/** What each of the five uses up in a day with ten people at home. */
const NEED = 0.115;
/** What one maker makes in a day. */
const MAKES = 0.32;
export const FULL = 14, THIN = 2;
/** How brave a village is when nothing happens. Help from the player lasts here. */
const calm = (x: Village) => 0.54 + 0.06 * x.thanks;

export const home = (w: Living, v: number) => w.people.filter((p) => p.home === v && p.at === 'home');
export const count = (w: Living, v: number, trade: Trade) => { let n = 0; for (const p of w.people) if (p.home === v && p.at === 'home' && p.trade === trade && !p.hurt) n++; return n; };
const best = <T>(a: T[], f: (p: T) => number) => { let b: T | undefined, m = -Infinity; for (const p of a) { const x = f(p); if (x > m) { m = x; b = p; } } return m > -Infinity ? b : undefined; };

/** Gives or takes courage, and remembers what mattered most lately. */
export function stir(w: Living, v: number, by: number, because = -1) {
  const x = w.villages[v];
  x.heart = clamp(x.heart + by);
  if (by < 0 && because >= 0 && (by <= -0.05 || fresh(w, x.whyHeart, 15) < 0)) x.whyHeart = because;
}
/** Someone thinks better or worse of the player. */
export function feel(w: Living, id: number, by: number, why: number) {
  if (id < 0) return;
  const p = w.people[id];
  p.bond = clamp(p.bond + by, -3, 3); p.why = why;
}
/** The player did something for a village, or was asked and did not. */
export function thank(w: Living, v: number, by: number, why: number) { const x = w.villages[v]; x.thanks = clamp(x.thanks + by, 0, 3); if (by > 0) x.whyThanks = why; }
/** One village thinks better or worse of another. */
export function owe(w: Living, v: number, to: number, by: number, why: number) { const x = w.villages[v]; x.tie[to] = clamp(x.tie[to] + by, -3, 3); x.whyTie[to] = why; }

/** Best explanation for why a good is short: the first of these that is true. -1 when nobody and nothing is to blame. */
function blame(w: Living, v: number, g: number): number {
  const x = w.villages[v];
  let from = -1, most = 0;
  for (let i = 0; i < N; i++) { let n = 0; for (const p of w.people) if (p.home === i && p.trade === 'maker' && p.makes === g && p.at === 'home') n++; if (n > most) { most = n; from = i; } }
  if (from === v) return x.broken > w.day ? x.whyBroken : fresh(w, x.whyGone, 60);
  // it was on its way and never came
  for (let i = w.past.length - 1; i >= 0 && w.day - w.past[i].day < 24; i--) { const h = w.past[i]; if (h.kind === 'robbed' && h.what === GOODS[g] && h.n === v) return h.id; }
  if (from < 0) { for (let i = 0; i < N; i++) if (w.villages[i].won && fresh(w, w.villages[i].whyGone, 80) >= 0 && i === g) return w.villages[i].whyGone; return -1; }
  const y = w.villages[from];
  if (y.hoard >= 0) return y.hoard;
  const [a, b] = [Math.min(from, v) + 1, Math.max(from, v)];
  let worst = -1, fear = 0.35;
  for (let i = a; i <= b; i++) if (w.wilds[i].fear > fear) { fear = w.wilds[i].fear; worst = w.wilds[i].whyFear; }
  if (worst >= 0) return worst;
  if (y.broken > w.day) return y.whyBroken;
  return fresh(w, y.whyGone, 60);
}

/** People long for something nearby, and pay more the less there is: 1 when there is plenty, about 4 when there is none. */
export const price = (x: Village, g: number) => 1 + 3 * Math.pow(clamp((10 - x.stock[g]) / 10), 1.5);

export function villages(w: Living, cold: number) {
  for (let v = 0; v < N; v++) {
    const x = w.villages[v];
    if (!x.lit) { kindle(w, v, x); continue; }
    const here = home(w, v), pop = here.length;
    if (!pop) continue;
    // using and making
    for (let g = 0; g < 5; g++) {
      if (!w.villages[g].won) continue; // nobody misses what nobody has brought since the lamps went out
      const use = NEED * pop / 10 * (g === CLOTH && cold ? 1.8 : 1) * (g === MEDICINE ? 0.5 + x.sick * 0.35 : 1);
      x.stock[g] = Math.max(0, x.stock[g] - use);
    }
    if (x.broken <= w.day) for (const p of here) if (p.trade === 'maker' && !p.hurt) x.stock[p.makes] = Math.min(FULL, x.stock[p.makes] + MAKES * (0.6 + x.heart * 0.6) * (x.shut >= 0 ? 0.5 : 1));
    // what runs short, and what people make of it
    let missing = 0;
    for (let g = 0; g < 5; g++) {
      const s = x.stock[g];
      if (x.short[g] < 0 && s < THIN) x.short[g] = tell(w, 'thin', { land: v, what: GOODS[g], by: [blame(w, v, g)] });
      // it takes some days from the first empty shelf to the last, whatever happens, so there is time to help
      if (x.short[g] >= 0 && x.bare[g] < 0 && s < 0.4) {
        if (w.day - when(w, x.short[g]) < 5) { x.stock[g] = 0.4; continue; }
        x.bare[g] = tell(w, 'bare', { land: v, what: GOODS[g], by: [x.short[g], blame(w, v, g)] });
      }
      if (x.short[g] >= 0 && s > THIN + 1.5) { if (x.bare[g] >= 0) tell(w, 'plenty', { land: v, what: GOODS[g], by: [x.bare[g]] }); x.short[g] = x.bare[g] = -1; }
      // The first weeks without are the hard ones. After that people make do: less good, but no longer frightening.
      if (x.bare[g] >= 0 && w.day - when(w, x.bare[g]) < 22) { missing++; stir(w, v, g === BREAD ? -0.022 : -0.009, x.bare[g]); }
    }
    x.thanks = Math.max(0, x.thanks - 0.006);
    if (x.heart < calm(x)) stir(w, v, 0.008); else stir(w, v, -0.011);
    if (!missing) stir(w, v, 0.004);
    // when lamps go out elsewhere, those who still have one look after it all the more
    for (const y of w.villages) if (y.won && !y.lit) stir(w, v, 0.006);

    // keeping things back
    if (x.hoard < 0 && x.heart < 0.4 && x.short.some((id) => id >= 0) && chance(w, 'hoard', v) < 0.12) x.hoard = tell(w, 'hoard', { land: v, by: [x.whyHeart, ...x.short.filter((id) => id >= 0).slice(0, 1)] });
    else if (x.hoard >= 0 && x.heart > 0.52) { tell(w, 'open', { land: v, by: [x.hoard] }); x.hoard = -1; }

    // a bad harvest, a flooded pit, a cracked kiln: nobody's fault, and a reason to need each other
    if (x.broken <= w.day && !w.villages.some((y) => y.broken > w.day) && chance(w, 'spoil', v) < 0.003) { x.broken = w.day + 24; x.whyBroken = tell(w, 'spoiled', { land: v, what: GOODS[v] }); }

    // illness
    const healer = count(w, v, 'healer') > 0;
    if (!x.sick) { if (chance(w, 'ill', v) < 0.003 * (cold ? 2 : 1) * (x.bare[CLOTH] >= 0 ? 3 : 1)) { x.sick = 1; x.whySick = tell(w, 'ill', { land: v, by: [x.bare[CLOTH]] }); } }
    else {
      const days = w.day - when(w, x.whySick);
      if (x.stock[MEDICINE] > 1 && days > (healer ? 5 : 10)) { x.stock[MEDICINE] -= 1; tell(w, 'cured', { land: v, by: [x.whySick] }); x.sick = 0; }
      else if (days > 40) { tell(w, 'cured', { land: v, by: [x.whySick] }); x.sick = 0; }
      else { if (days > 6) x.sick = Math.min(4, x.sick + 0.12); stir(w, v, -0.004 * x.sick, x.whySick); }
      // Nobody dies of a fever without warning: only after two weeks of it, with no medicine in the village for a week.
      const old = here.find((p) => p.trade === 'elder' && !p.dear);
      if (x.sick && old && days > 14 && x.bare[MEDICINE] >= 0 && w.day - when(w, x.bare[MEDICINE]) > 7 && chance(w, 'fever', v) < 0.06) die(w, old, 'did not wake from the fever.', [x.whySick, x.bare[MEDICINE]]);
    }

    // doors, and the lamp
    if (x.shut < 0 && x.heart < 0.22) { x.shut = tell(w, 'shutters', { land: v, by: [x.whyHeart] }); }
    else if (x.shut >= 0 && x.heart > 0.4) { tell(w, 'courage', { land: v, by: [x.shut] }); x.shut = -1; }
    else if (x.shut >= 0 && x.heart < 0.1 && w.day - when(w, x.shut) > 8 && w.villages.filter((y) => y.lit).length > 2) { darken(w, v); continue; } // the last two lamps are held, whatever comes

    // good times
    x.good = !missing && x.heart > 0.62 && !x.sick ? x.good + 1 : 0;
    if (x.good > 10 && w.day - x.feast > 70) {
      // a feast is always for something: someone who came back, a night that ended well, a neighbour who shared
      const why = best(w.past.filter((h) => h.land === v && w.day - h.day < 25 && ['found', 'foundby', 'wandered', 'repelled', 'repaid', 'courage', 'relit', 'kindled'].includes(h.kind)), (h: Happening) => h.day);
      if (why) { x.feast = w.day; stir(w, v, 0.12); 
        const feast = tell(w, 'feast', { land: v, what: why.who.length ? w.people[why.who[0]].name : '', by: [why.id] });
        const single = here.filter((p) => !p.dear && p.kin < 0 && p.trade !== 'child' && p.trade !== 'elder').sort((a, b) => a.since - b.since);
        if (single.length > 1 && chance(w, 'wed', v) < 0.6) { const a = single[0], b = single.filter((q) => q.she !== a.she).pop(); if (b) { a.kin = b.id; b.kin = a.id; a.packing = b.packing = 0; a.why = b.why = tell(w, 'wed', { land: v, who: [a.id, b.id], by: [feast, a.why, b.why] }); } }
      }
    }
    // strangers come where people are glad
    if (pop < 13 && x.heart > 0.6 && chance(w, 'stranger', v) < (pop < 9 ? 0.05 : 0.015)) {
      const p = born(w, v, (['hand', 'maker', 'guard', 'trader', 'hand'] as Trade[])[Math.floor(chance(w, 'trade', v) * 5)]);
      p.why = tell(w, 'stranger', { land: v, who: [p.id], by: [x.whyGone >= 0 && w.day - when(w, x.whyGone) < 60 ? x.whyGone : -1] });
    }
    if (pop < 14) for (const p of here) {
      const h = p.kin > p.id && !p.dear ? find(w, p.why) : undefined;
      if (h?.kind === 'wed' && w.day - h.day === 50) { const c = born(w, v, 'child'); c.dear = true; c.kin = p.id; c.why = tell(w, 'child', { land: v, who: [c.id], by: [h.id] }); stir(w, v, 0.05); }
    }
    work(w, v, x, here);
  }
}

/** A dark village does not have to wait for a hero: after a time glad neighbours bring a light over, and its own people light the lamp. */
function kindle(w: Living, v: number, x: Village) {
  if (!x.won || w.day - when(w, x.whyGone) < 20) return;
  for (const i of [v - 1, v + 1]) {
    const y = w.villages[i];
    if (y?.lit && y.heart > 0.55 && y.hoard < 0 && x.tie[i] > -1 && w.wilds[Math.max(i, v)].fear < 0.6 && chance(w, 'kindle', v, i) < 0.04) {
      const id = tell(w, 'kindled', { land: v, what: LANDS[i].village, by: [x.whyGone, y.whyTie[v]] });
      owe(w, v, i, 1.5, id); light(w, v, id);
      return;
    }
  }
}

/** The lamp burns: whoever belongs here and is lost sees it, and is home within days. */
export function light(w: Living, v: number, id: number) {
  const x = w.villages[v];
  x.lit = x.won = true; x.heart = 0.55; x.whyHeart = id; x.shut = x.hoard = -1; x.sick = 0; x.short = [-1, -1, -1, -1, -1]; x.bare = [-1, -1, -1, -1, -1];
  for (let g = 0; g < 5; g++) x.stock[g] = Math.max(x.stock[g], g === v ? 8 : 5);
  for (const p of w.people) if (p.at === 'lost' && p.home === v) { p.at = 'home'; p.wild = -1; p.since = w.day; p.why = id; p.bond = clamp(p.bond + 0.5, -3, 3); }
  // those who fled to a neighbour come back, unless they are glad where they are
  for (const p of w.people) if (p.born === v && p.home !== v && p.at === 'home' && w.villages[p.home].heart < 0.7 + chance(w, 'back', p.id) * 0.2) { const from = p.home; p.home = v; p.since = w.day; p.why = tell(w, 'gone', { land: v, who: [p.id], what: LANDS[from].village, n: from, by: [id] }); }
}

/** Someone new. */
export function born(w: Living, v: number, trade: Trade): Person {
  const id = w.people.length, k = w.names++;
  const p: Person = { arrived: w.day, id, name: nameOf(k, Math.abs(w.seed) % 47), she: k % 2 === 0, animal: animalOf(chance(w, 'animal', id)), trade, trait: TRAITS[Math.floor(chance(w, 'trait', id) * TRAITS.length)], makes: v, home: v, born: v, at: 'home', wild: -1, kin: -1,
    hurt: 0, bond: 0, why: -1, dear: false, met: false, since: w.day, followed: false, packing: 0 };
  w.people.push(p);
  return p;
}

/** Who does what: empty places are taken up, and people who were through something change. */
function work(w: Living, v: number, x: Village, here: Person[]) {
  if (chance(w, 'work', v) > 0.15) return;
  const free = here.filter((p) => p.trade === 'hand' && !p.dear && !p.hurt);
  if (!free.length) return;
  const gone = w.people.filter((p) => p.born === v && (p.home !== v || p.at === 'lost' || p.at === 'dead') && (p.trade === 'maker' || p.trade === 'healer' || p.trade === 'trader') && w.day - p.since > 10 && !p.followed);
  for (const old of gone) {
    if (here.filter((p) => p.trade === old.trade && (old.trade !== 'maker' || p.makes === old.makes)).length >= (old.trade === 'maker' ? 3 : 1)) continue;
    const p = best(free, (q) => (q.kin === old.id ? 5 : 0) + q.bond + chance(w, 'heir', q.id))!;
    p.trade = old.trade; p.makes = old.makes; old.followed = true;
    p.why = tell(w, 'took up', { land: v, who: [p.id, old.id], by: [old.why, x.whyGone] });
    return;
  }
  // whoever was saved, or saw others hurt, may take up a lantern themselves
  if (count(w, v, 'guard') < 4) {
    const p = best(free, (q) => { const h = find(w, q.why); return h && ['found', 'foundby', 'raid', 'repelled', 'held', 'hurt'].includes(h.kind) && q.trait !== 'timid' ? h.day : -Infinity; });
    if (p) { const h = find(w, p.why)!; p.trade = 'guard'; p.why = tell(w, 'guard', { land: v, who: [p.id], what: h.kind === 'found' || h.kind === 'foundby' ? 'after being found' : 'after what happened', by: [h.id] }); }
  }
}

const hash = (w: Living, id: number) => ((Math.imul(w.seed + 31 * id, 0x9e3779b1) >>> 0) % 1000) / 1000;

/** Those who find no work, no bread or no courage think about leaving. They pack for some days first, so there is time to change their mind. */
export function people(w: Living, cold: number) {
  for (const p of w.people) {
    if (p.at === 'dead') continue;
    if (p.at === 'lost') { lost(w, p); continue; }
    // Children who were there from the start grow up (this is a year or three to them), and what they saw decides what they become.
    if (p.trade === 'child' && !p.arrived && p.name !== 'Posy' && w.day > 200 + 150 * hash(w, p.id) && p.at === 'home' && w.villages[p.home].lit) {
      const h = find(w, p.why), brave = h && ['found', 'foundby', 'repelled', 'raid', 'brought', 'held'].includes(h.kind);
      p.trade = brave ? 'guard' : 'hand'; p.dear = true;
      p.why = tell(w, 'grown', { land: p.home, who: [p.id], what: brave ? 'joined the guard' : '', by: [p.why] });
    }
    const x = w.villages[p.home];
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - (x.stock[MEDICINE] > 0.5 ? 1 : 0.35));
    if (p.at !== 'home' || !x.lit) continue;
    if (p.trade === 'elder' && !p.dear && p.met && cold && chance(w, 'age', p.id) < 0.0007) { die(w, p, 'died in their sleep, very old, with the window lit.', []); continue; }
    if (p.dear || p.trade === 'child') continue;
    // home is where they began: some go back when the lamps there burn bright again
    if (p.home !== p.born && !p.packing && w.day - p.since > 50 && w.villages[p.born].lit && w.villages[p.born].heart > 0.66 && w.wilds.slice(Math.min(p.born, p.home) + 1, Math.max(p.born, p.home) + 1).every((l) => l.fear < 0.4) && chance(w, 'homesick', p.id) < 0.012) {
      p.home = p.born; p.since = w.day; p.why = tell(w, 'back', { land: p.born, who: [p.id], by: [p.why, w.villages[p.born].whyThanks] }); stir(w, p.born, 0.04); continue;
    }
    if (!p.packing) {
      const idle = p.trade === 'maker' && p.makes !== IRON && x.bare[IRON] >= 0 && w.day - when(w, x.bare[IRON]) > 12;
      const want = (x.heart < 0.32 ? 0.006 : 0) + (x.bare[BREAD] >= 0 && w.day - when(w, x.bare[BREAD]) > 5 ? 0.006 : 0) + (idle ? 0.006 : 0) + (p.trait === 'restless' ? 0.0004 : 0);
      if (want && chance(w, 'pack', p.id) < want * (p.trait === 'steady' ? 0.3 : p.trait === 'timid' ? 1.6 : 1) * (p.bond >= 2 ? 0.3 : 1)) {
        p.packing = w.day;
        p.why = tell(w, 'packing', { land: p.home, who: [p.id], by: [x.heart < 0.32 ? x.whyHeart : x.bare[BREAD] >= 0 ? x.bare[BREAD] : idle ? x.bare[IRON] : -1] });
      }
    } else if (w.day - p.packing > 7 && !(p.kin >= 0 && w.people[p.kin].home === p.home && w.people[p.kin].at === 'road')) { // nobody leaves while the one they love is on the road
      if (x.heart > 0.45 && x.bare[BREAD] < 0 && p.trait !== 'restless') { p.packing = 0; tell(w, 'stays', { land: p.home, who: [p.id], by: [p.why] }); continue; }
      // where to? somewhere glad, near, where their work is wanted and nobody holds a grudge
      let to = -1, m = 0.15;
      for (let i = 0; i < N; i++) {
        const y = w.villages[i];
        if (i === p.home || !y.lit || y.shut >= 0 || !w.wilds.slice(Math.min(i, p.home) + 1, Math.max(i, p.home) + 1).every((l) => l.freed)) continue;
        const s = y.heart - 0.06 * Math.abs(i - p.home) + (i === p.born ? 0.15 : 0) + 0.1 * x.tie[i] - (home(w, i).length > 15 ? 0.3 : 0) + 0.1 * chance(w, 'where', p.id, i);
        if (s > m + x.heart * 0.5) { m = s; to = i; }
      }
      p.packing = 0;
      if (to >= 0) {
        const from = p.home, with_ = p.kin >= 0 && !w.people[p.kin].dear && w.people[p.kin].home === from && w.people[p.kin].at === 'home' ? w.people[p.kin] : undefined; // families go together
        p.home = to; p.since = w.day;
        p.why = tell(w, 'gone', { land: to, who: with_ ? [p.id, with_.id] : [p.id], what: LANDS[from].village, n: from, by: [p.why] });
        if (with_) { with_.home = to; with_.since = w.day; with_.packing = 0; with_.why = p.why; }
        x.whyGone = p.why;
      }
    }
  }
}

/** Being lost: walking, being cold, then one light. Some see the lamp of home by themselves. */
function lost(w: Living, p: Person) {
  const x = w.villages[p.home], days = w.day - p.since;
  if (!x.lit || days < 4) return;
  // when nobody finds them, someone who loves them goes, whatever others say
  const k = p.kin >= 0 ? w.people[p.kin] : undefined;
  if (days > 9 && k && k.at === 'home' && k.trade !== 'child' && k.trait !== 'timid' && !k.hurt && chance(w, 'love', p.id) < 0.04) {
    const id = tell(w, 'went', { land: p.home, who: [k.id, p.id], by: [p.why] });
    if (chance(w, 'love2', p.id) < 0.65) { p.at = 'home'; p.since = w.day; const wild = p.wild; p.wild = -1; p.why = k.why = tell(w, 'foundby', { land: wild, who: [p.id, k.id], by: [id] }); stir(w, p.home, 0.1); }
    else { k.met ||= p.met; lose(w, k, p.wild, [id]); }
    return;
  }
  if (chance(w, 'way', p.id) < (x.bare[GLASS] >= 0 ? 0.004 : 0.012) + (days > 60 ? 0.03 : 0)) {
    p.at = 'home'; p.since = w.day; p.wild = -1;
    p.why = tell(w, 'wandered', { land: p.home, who: [p.id], by: [p.why] });
    stir(w, p.home, 0.06);
  }
}

export function lose(w: Living, p: Person, wild: number, by: number[]) {
  p.at = 'lost'; p.wild = wild; p.since = w.day; p.packing = 0;
  p.why = tell(w, 'lost', { land: wild, who: [p.id], by });
  stir(w, p.home, -0.07, p.why);
  return p.why;
}

/**
 * Death is allowed, never needed. It asks for all of these: they are not needed by the story and no child, the player has met them,
 * and nobody else died within about three hours of play. Otherwise they come through it. True if they died.
 */
export function die(w: Living, p: Person, how: string, by: number[]) {
  if (p.dear || p.trade === 'child' || !p.met || w.day - w.lastDeath < 60) return false;
  const v = p.home;
  p.at = 'dead'; p.since = w.day; w.lastDeath = w.day;
  const id = p.why = tell(w, 'dead', { land: v, who: [p.id], what: how, by });
  stir(w, v, -0.12, id);
  tell(w, 'mourned', { land: v, who: [p.id], by: [id] });
  if (p.kin >= 0) w.people[p.kin].why = id;
  w.villages[v].whyGone = id;
  return true;
}

/** A lamp goes out because nobody dares to tend it. Some people find another village; the others are lost in the mist, and can come back. One stays. */
export function darken(w: Living, v: number) {
  const x = w.villages[v], id = tell(w, 'dark', { land: v, by: [x.shut, x.whyHeart] });
  x.lit = false; x.shut = -1; x.hoard = -1; x.sick = 0; x.whyGone = id; x.whyHeart = id; x.good = 0;
  const here = home(w, v), stays = here.find((p) => p.trade === 'keeper') ?? here[0];
  for (const p of here) {
    if (p === stays) continue;
    p.packing = 0;
    const next = [v - 1, v + 1].filter((i) => i >= 0 && i < N && w.villages[i].lit && w.villages[i].heart > 0.35 && w.wilds[Math.max(i, v)].freed);
    if (!p.dear && next.length && chance(w, 'flee', p.id) < 0.4) { p.home = next[Math.floor(chance(w, 'flee2', p.id) * next.length)]; p.since = w.day; p.why = tell(w, 'gone', { land: p.home, who: [p.id], what: LANDS[v].village, n: v, by: [id] }); }
    else lose(w, p, chance(w, 'which', p.id) < 0.5 || v + 1 >= N ? v : v + 1, [id]);
  }
  for (const p of w.packs) if (p.prowl === v) p.prowl = -1;
}
