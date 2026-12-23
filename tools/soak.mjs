// Plays the built game for a long time in fast motion and fails when something keeps growing: memory, listeners, page elements, things in the world.
// A simple bot fights at every encounter, breaks things, picks up what drops, falls now and then, and travels round all maps lap after lap.
// Usage: npm run build && node tools/soak.mjs [--laps=4] [--minutes=3]      `minutes` is play time on each map in each lap.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const laps = Number(flags.laps ?? 4), minutes = Number(flags.minutes ?? 3);
const server = await serve(0), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } }), cdp = await page.context().newCDPSession(page), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|parallel_shader/.test(m.text())) errors.push(m.text().slice(0, 400)); });
await page.goto(`http://127.0.0.1:${server.address().port}/?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
await cdp.send('Performance.enable');

/** In the page: `seconds` of play on this map. Drawing is off except for the last frame, which puts everything new on the graphics card. */
const play = (seconds) => page.evaluate(async (seconds) => {
  const { fun, places } = window, { hero, enemies, fight, fall, healthBar, skills, loot, pipe } = fun, map = places.world.map;
  const S = (window.soak ??= { clock: 12, foes: 0, falls: 0, finds: 0, draw: pipe.render.bind(pipe), heard: false });
  if (!S.heard) { S.heard = true; fight.on('death', ({ target }) => { if (target === hero) S.falls++; else if (target.side === 'enemy') S.foes++; }); }
  pipe.render = () => {};
  const dt = 1 / 30, spots = [...(map.encounters ?? []).map((e) => e.at), ...fun.props?.chests.map((c) => [c.front.x, c.front.z]) ?? [], ...map.lamps.slice(0, 4)];
  const each = Math.max(8, seconds / Math.max(1, spots.length));
  let act = 0;
  for (let i = 0, n = Math.round(seconds / dt), spot = -1; i < n; i++) {
    const s = Math.floor((i * dt) / each) % Math.max(1, spots.length);
    if (s !== spot && !hero.down && spots.length) { spot = s; const a = Math.random() * 6.28; hero.place(spots[s][0] + Math.sin(a), spots[s][1] + Math.cos(a), 0); }
    const foe = fight.within('enemy', hero.pos, 14)[0], prop = foe ? null : fight.within('prop', hero.pos, 5)[0], find = loot.loot.nearest(1).at;
    const to = foe ?? prop ?? (find && { pos: find, radius: -1 }), dx = to ? to.pos.x - hero.pos.x : 0, dz = to ? to.pos.z - hero.pos.z : 0, d = Math.hypot(dx, dz) || 1;
    const close = to && to.radius > 0 && d < to.radius + 1.5;
    if (close && !hero.doing) hero.heading = Math.atan2(dx, dz);
    if (i % 1500 === 1400) fight.strike(hero, { from: null, damage: 1e6, kind: 'test' }); // a fall now and then
    fall.update(dt);
    S.clock += dt;
    fun.step(dt, S.clock, to && !close ? [dx / d, dz / d] : [0, 0], close && i % 6 === 0 ? (['attack', 'attack', 'attack', 'whirl', 'attack', 'leap', 'wave', 'roll'])[act++ % 8] : undefined);
    healthBar.update(dt, S.clock); skills.update(dt);
    if (i % 300 === 0) await new Promise((r) => setTimeout(r)); // models and timers get their turn
    if (loot.gear.bag.length > 12) while (loot.gear.bag.length > 3) loot.gear.melt(loot.gear.bag[0]);
  }
  pipe.render = S.draw;
  fun.tick(S.clock);
}, seconds);

const measure = async () => {
  await page.waitForTimeout(1700); // labels and other short timers end
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const inside = await page.evaluate(() => {
    const { scene, renderer, fight, hero, loot, warnings } = fun, count = (o) => { let n = 0; o.traverse(() => n++); return n; };
    return { objects: count(scene), geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length,
      fighters: fight.fighters.size, blockers: places.layout.BLOCKERS.length, fightListeners: Object.values(fight.heard).reduce((n, l) => n + l.length, 0),
      statSources: hero.stats.sources.size, statWatchers: hero.stats.watchers.length, gearWatchers: loot.gear.watchers.length, lying: loot.loot.lying.length };
  });
  return { heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(2), nodes: m.Nodes, pageListeners: m.JSEventListeners, ...inside };
};

// everything that is loaded once and kept, such as the models of all items, comes first, or it would look like growth
await page.evaluate(async () => {
  const { loot, hero } = fun, made = [];
  for (let i = 0; i < 600; i++) { const o = loot.loot.drop(hero.pos, { rarity: ['common', 'magic', 'rare', 'legendary'][i % 4], exact: true }), k = `${o.make ?? ''}${o.kind}-${o.rarity}`; if (made.includes(k)) loot.loot.leave(loot.loot.lying.at(-1), true); else made.push(k); }
  await new Promise((r) => setTimeout(r, 4000));
  fun.frame(hero.pos.x, hero.pos.z, 1, 12);
  loot.leave(); loot.gear.reset();
});
const route = await page.evaluate(() => { const ids = Object.keys(places.MAPS), at = ids.indexOf(places.world.map.id); return [...ids.slice(at), ...ids.slice(0, at)]; }), rows = [];
for (let lap = 0; lap <= laps; lap++) {
  for (const id of route) {
    await page.evaluate((id) => places.world.map.id !== id && fun.travel(id), id);
    await play(minutes * 60);
  }
  await page.evaluate((id) => fun.travel(id), route[0]);
  await page.evaluate(async () => { const { boss } = fun; if (!boss.now) await boss.load(); fun.tick(soak.clock); });
  rows.push(await measure());
  const { foes, falls } = await page.evaluate(() => soak);
  console.log(`lap ${lap}: ${((lap + 1) * route.length * minutes).toFixed(0)} min played, ${foes} foes, ${falls} falls\n   ${Object.entries(rows.at(-1)).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
await browser.close(); server.close();
// the first lap fills caches; what still rises on every lap after it is a leak
const grows = Object.keys(rows[0]).filter((k) => { const v = rows.slice(1).map((r) => r[k]), up = v.slice(1).filter((x, i) => x > v[i]).length, rise = v.at(-1) - v[0]; return v.length > 1 && up === v.length - 1 && rise > (k === 'heapMB' ? 1.5 : 0) ; });
if (errors.length) console.log(`Errors:\n  ${[...new Set(errors)].slice(0, 8).join('\n  ')}`);
console.log(grows.length ? `FAIL: still growing every lap: ${grows.join(', ')}` : 'Nothing kept growing.');
process.exit(grows.length || errors.length ? 1 : 0);
