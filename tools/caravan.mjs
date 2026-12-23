// Pictures of the lamp caravan at the moments that matter, or its fights played many times by a simple test player.
// Usage: node tools/caravan.mjs [road ambush dark market ...] [--time=night] [--size=1280x720] [--scale=1] [--out=shots]
//        node tools/caravan.mjs --fights=6 [--skill=0.7] [--gear=0] [--rarity=magic] [--idle]
// skill is the chance to dodge a warned blow; --idle walks along and does nothing. Needs playwright and a running `npm run dev`.
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

const fights = +(flags.fights ?? 0), map = flags.map ?? 'autumn';
/** Runs in the page: the event, a clock, and a way to let time pass. `drive` says where the hero wants to go. */
const setup = async ({ gear, rarity }) => {
  const f = window.fun, { events, hero, warnings, enemies, combat, THREE } = f, caravan = events.all.find((e) => e.id === 'caravan'), still = new THREE.Vector3();
  if (gear) { const { makeItem, SLOTS } = await import('/src/loot/items.ts'); for (const s of SLOTS) f.loot.gear.take(makeItem(gear, rarity, s, () => 0.5)); }
  await caravan.prepare();
  window.clock = 5;
  window.run = (seconds, drive, until) => {
    for (let i = 0; i < seconds * 60 && !until?.(); i++) {
      clock += 1 / 60; f.U.uTime.value = clock;
      const { want = still, face } = drive?.() ?? {};
      hero.update(1 / 60, clock, want, face); combat.update(1 / 60, clock); warnings.update(clock); events.update(1 / 60, true); enemies.update(1 / 60, clock);
    }
  };
  window.begin = async () => { events.leave(); events.wait = 1e9; hero.health.heal(1e5); hero.place(-30, 17, 1); events.begin('caravan'); await new Promise((r) => setTimeout(r, 30)); return caravan; };
  /** Beside the wagon, `side` metres to its left. */
  window.beside = (side = -2.6, ahead = 0.4) => { const b = caravan.body, s = Math.sin(b.heading), c = Math.cos(b.heading); hero.place(b.root.x + c * side + s * ahead, b.root.z - s * side + c * ahead, b.heading); };
};
const MOMENTS = { // each begins with the hero far away and time standing still
  road: { zoom: 1, async go(c) { run(9); beside(2.7, 1.2); run(1.2); } },
  close: { zoom: 0.5, async go(c) { run(9.6); beside(2.9, 1.0); run(0.4); } },
  team: { zoom: 0.42, async go(c) { run(6); beside(2.6, 3.4); run(0.6); } },
  ambush: { zoom: 1, async go(c) { run(9, null, () => c.s > c.traps[0].plan.at * c.road.length - 0.4); beside(2.9, 1); run(4, null, () => c.trap); run(2.3); } },
  dark: { zoom: 0.8, async go(c) { run(12); beside(3.2, 1); run(3, null, () => c.trap); for (const e of c.fighters()) e.vanish(); c.health.current = 0; c.stop(); run(2.4); beside(2.6, 0.2); run(1.6); } },
  market: { zoom: 0.8, async go(c) { c.traps = []; run(9); c.s = c.road.length - 7; run(3); for (const w of c.body.walkers) c.body.spot(w, w.at); run(9, null, () => c.outcome); beside(3.1, -2.1); fun.hero.heading = 2.6; run(6.5); } },
  last: { zoom: 1.05, async go(c) { c.traps[0].done = c.traps[1].done = true; run(30, null, () => c.s > c.traps[2].plan.at * c.road.length - 0.4); beside(2.9, -1); run(4, null, () => c.trap); run(3); } },
  trail: { zoom: 1.3, async go(c) { c.traps = []; run(26); beside(2.6, -4); run(1); } },
};

const browser = await openBrowser(), page = await openGame(browser, `still&map=${map}${flags.time ? `&time=${flags.time}` : ''}`, fights ? { width: 64, height: 40 } : { ...size('1280x720'), scale: +(flags.scale ?? 1) });
await page.evaluate(setup, { gear: +(flags.gear ?? 0), rarity: flags.rarity ?? 'magic' });
if (!fights) for (const name of names.length ? names : Object.keys(MOMENTS)) {
  const { zoom, go } = MOMENTS[name];
  const picture = await page.evaluate(async ({ go, zoom }) => {
    const c = await begin(); await (0, eval)(`({ ${go} })`).go(c);
    const { pos } = fun.hero;
    fun.frame((pos.x + c.at.x) / 2, (pos.z + c.at.z) / 2, zoom, clock);
    return document.querySelector('#view').toDataURL('image/jpeg', 0.93);
  }, { go: go.toString(), zoom });
  savePicture(`${flags.out ?? 'shots'}/caravan-${name}${flags.time ? `-${flags.time}` : ''}.jpg`, picture);
  console.log(name);
}
/** One journey, from the bells to the market, with a player who fights whatever attacks and lights the lamps when they are out. */
const journey = async ({ skill, react, idle }) => {
  const c = await begin(), { hero, warnings, fight, THREE } = fun, V = THREE.Vector3, dread = new WeakMap(), from = clock, log = { hits: 0, hurt: 0, wagon: 0, low: 1, wagonLow: 1, falls: 0, ambush: 0 }, marks = [];
  beside(0.4, -2.8);
  if (!window.watched) { window.watched = true; fight.on('hit', (h) => { const o = window.tally; if (h.target === hero) { o.hits++; o.hurt += h.lost; } else if (h.target.kind === 'caravan') o.wagon += h.lost; }); }
  window.tally = log;
  let trap = null, since = 0;
  run(400, () => {
    log.low = Math.min(log.low, hero.health.ratio); log.wagonLow = Math.min(log.wagonLow, c.health.ratio);
    if (hero.health.dead) { log.falls++; hero.health.heal(1e5); hero.act('rise'); }
    if (c.trap !== trap) { if (trap) marks.push(Math.round(clock - since)); trap = c.trap; since = clock; }
    if (trap) log.ambush += 1 / 60;
    const b = c.body, s = Math.sin(b.heading), k = Math.cos(b.heading), place = new V(b.root.x + k * 0.5 - s * 2.9, 0, b.root.z - s * 0.5 - k * 2.9), go = place.sub(hero.pos).setY(0), walk = { want: go.length() > 0.5 ? go.clone().normalize().multiplyScalar(Math.min(1, go.length() / 2)) : new V() };
    if (idle) return walk;
    const w = warnings.live.find((w) => w.gone > clock && w.end > clock && clock - w.start >= react && w.covers(hero.pos, 0.3));
    if (w && !dread.has(w)) dread.set(w, Math.random() < skill);
    if (w && dread.get(w)) { const want = new V().subVectors(hero.pos, w.at).setY(0).normalize(); if (w.end - clock < 0.35 && hero.doing !== 'roll') hero.act('roll'); return { want, face: Math.atan2(want.x, want.z) }; }
    const foe = c.fighters().filter((e) => e.hunting).sort((p, q) => p.pos.distanceTo(hero.pos) - q.pos.distanceTo(hero.pos))[0];
    if (!foe) return walk;
    const to = new V().subVectors(foe.pos, hero.pos).setY(0), d = to.length() - foe.radius; to.normalize();
    if (d < 1.4 && Math.random() < 0.14) hero.act('attack');
    return { want: d > 1.1 ? to : new V(), face: Math.atan2(to.x, to.z) };
  }, () => c.outcome);
  return { end: c.outcome, seconds: Math.round(clock - from), ambushes: marks.join(' '), stops: c.stops, hits: log.hits, hurt: Math.round(log.hurt), low: +log.low.toFixed(2), falls: log.falls, wagonHurt: Math.round(log.wagon), wagonLow: +log.wagonLow.toFixed(2), wagonMax: c.health.max, ...(c.outcome ? {} : { stuck: [c.mood, c.raising, hero.pos.x.toFixed(1), hero.pos.z.toFixed(1), c.at.x.toFixed(1), c.at.z.toFixed(1), ...c.fighters().filter((e) => e.hunting).map((e) => `${e.kind} ${e.state} ${e.pos.x.toFixed(1)},${e.pos.z.toFixed(1)} after ${e.target.kind}`)] }) };
};
for (let i = 0; i < fights; i++) console.log(`journey ${i + 1}`, JSON.stringify(await page.evaluate(`(${journey})(${JSON.stringify({ skill: +(flags.skill ?? 0.7), react: +(flags.react ?? 0.3), idle: 'idle' in flags })})`)));
await browser.close();
