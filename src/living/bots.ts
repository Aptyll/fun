import { LANDS, LIKES, MEDICINE } from './cast';
import { chance, clamp } from './chance';
import { fresh, tell } from './chronicle';
import { crossing } from './carts';
import type { Bot, Living } from './state';
import { stir } from './village';
import { calls, scare } from './wild';

// Adventurers go where they please. Each weighs what there is to do by their own temper, and none of them is waiting for the player.
// They never die: emberfolk who fall burn low and wake by a lit lamp. They never light a great lamp.

export function bots(w: Living) {
  if (!w.villages.some((v) => v.lit)) return; // before the first lamp nobody dares
  for (const b of w.bots) {
    if (b.hurt > 0) { rest(w, b); continue; }
    if (w.day < b.until) continue;
    finish(w, b);
    if (!b.hurt) choose(w, b);
  }
}

/** Being looked after is how a place becomes home. */
function rest(w: Living, b: Bot) {
  const v = b.wild, x = w.villages[v];
  b.hurt = Math.max(0, b.hurt - (x.lit && x.stock[MEDICINE] > 1 ? 1.5 : 0.5));
  if (!b.hurt && x.lit && x.heart > 0.55 && b.fond < 0) { b.fond = v; b.why = tell(w, 'fond', { land: v, bots: [b.id], by: [b.why] }); }
}

function choose(w: Living, b: Bot) {
  const like = LIKES[b.temper], near = (i: number) => 1 / (1 + 0.6 * Math.abs(i - b.wild)), love = (v: number) => (b.fond === v ? 2.2 : 1);
  let m = like.walk * 0.35 + 0.4 * chance(w, 'walk', b.id), goal: Bot['goal'] = 'walk', about = -1, to = b.wild, days = 4 + Math.floor(chance(w, 'days', b.id) * 5);
  const offer = (s: number, g: Bot['goal'], a: number, i: number, d: number) => { if (s > m) { m = s; goal = g; about = a; to = i; days = d; } };
  for (const p of w.packs) {
    if (p.prowl >= 0) { if (Math.abs(p.prowl - b.wild) < 2 && w.bots.filter((o) => o.goal === 'stand' && o.about === p.prowl).length < 4) offer(like.stand * 0.9 * near(p.prowl) * love(p.prowl), 'stand', p.prowl, p.prowl, 8); }
    else if (!p.calm && Math.abs(p.wild - b.wild) < 2 && (p.size < 3.4 + Math.min(3, b.fame * 0.2) + 1.8 * w.bots.filter((o) => o.goal === 'hunt' && o.about === p.id).length || (like.hunt > 5 && p.size < 6))) offer(like.hunt * 0.4 * near(p.wild) * (0.6 + w.wilds[p.wild].fear) * love(p.wild), 'hunt', p.id, p.wild, 3);
  }
  for (const c of w.carts) if (!c.back && w.wilds[crossing(c)].fear > 0.15) offer(like.guard * 0.5 * near(crossing(c)) * love(c.from), 'guard', c.id, crossing(c), 5);
  for (const p of w.people) if (p.at === 'lost' && w.villages[p.home].lit && w.day - p.since > 3) offer(like.seek * 0.35 * near(p.wild) * love(p.home) * (p.why >= 0 && b.why === p.why ? 1.5 : 1), 'seek', p.id, p.wild, 5);
  if (goal === 'walk') to = clamp(b.wild + (chance(w, 'way', b.id) < 0.5 ? -1 : 1), 0, LANDS.length - 1);
  b.goal = goal; b.about = about; b.wild = to; b.until = w.day + days;
}

function finish(w: Living, b: Bot) {
  if (b.goal === 'hunt') {
    const p = w.packs.find((q) => q.id === b.about);
    if (p && p.wild === b.wild) {
      const with_ = w.bots.filter((o) => o !== b && o.goal === 'hunt' && o.about === p.id && !o.hurt), all = [b, ...with_], ids = all.map((o) => o.id);
      if (all.length * 2.6 + b.fame * 0.15 + (chance(w, 'bout', b.id) - 0.5) * 3 > p.size * (0.6 + 0.4 * p.nerve)) {
        p.size -= 1.6 * all.length; p.nerve = clamp(p.nerve - 0.15);
        const id = p.why = tell(w, 'cleared', { land: b.wild, bots: ids, what: calls(p), by: [b.why, p.why] });
        scare(w, b.wild, -0.2, id);
        for (const o of all) { o.fame++; o.why = id; o.goal = 'walk'; o.until = w.day; }
        if (p.size < 1.2) w.packs.splice(w.packs.indexOf(p), 1);
      } else {
        const id = tell(w, 'beatenback', { land: b.wild, bots: ids, what: calls(p), by: [p.why] });
        p.nerve = clamp(p.nerve + 0.08);
        for (const o of all) { o.goal = 'walk'; o.hurt = 10; o.why = id; }
      }
    }
  } else if (b.goal === 'seek') {
    const p = w.people[b.about];
    if (p?.at === 'lost' && chance(w, 'find', b.id, p.id) < 0.55) {
      p.at = 'home'; p.wild = -1; p.since = w.day; b.fame++;
      const id = p.why = b.why = tell(w, 'foundby', { land: b.wild, who: [p.id], bots: [b.id], by: [p.why, b.why] });
      stir(w, p.home, 0.09);
      if (p.kin >= 0) w.people[p.kin].why = id;
    }
  }
  b.goal = 'walk'; b.about = -1; b.why = fresh(w, b.why, 80);
}
