// How finds land and lie: one of each rank from the same throw, in flight, landing, just after and at rest, at game size and close. Saved to shots/treasure-<map>.jpg.
// Usage: node tools/treasure.mjs [--fight] [--kinds=blade,mail,cloak,keepsake] [map]   (needs a build). --fight throws them into a fight with warnings on the ground.
import { builtGame, flags, names, openBrowser, openGame, savePicture } from './lib/game.mjs';
const map = names[0] ?? 'autumn', game = await builtGame(), browser = await openBrowser(), page = await openGame(browser, `still&map=${map}`, { width: 480, height: 330, url: game.url });
const data = await page.evaluate(async ({ map, fight, kinds }) => {
  const { hero, loot, combat, warnings, enemies, U, THREE } = fun, view = document.querySelector('#view'), still = new THREE.Vector3(), times = [0.3, 0.62, 0.95, 1.5, 4.2], H = 0.6;
  const { spawn } = places.world.map, [x, z] = { autumn: [-9.5, 3], bellfrost: [-4, 13], reach: [-35, 4], glasswood: [-8.4, 10.6], moonwater: [-31, 13] }[map] ?? [spawn.x, spawn.z];
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = view.width * times.length; c.height = view.height * 2;
  let t = 60, n = 0;
  const step = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); combat.update(1 / 60, t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); loot.update(1 / 60, t); };
  let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; // the same finds every time
  enemies.clear(); hero.place(x - 1.7, z - 0.5, H);
  const kind = kinds.split(','), from = new THREE.Vector3(x - 0.6, hero.pos.y + 1, z - 1.4), throwAll = () => ['common', 'magic', 'rare', 'legendary'].forEach((rarity, k) => loot.loot.drop({ x: x - 0.5 + k * 1.35, z: z + 0.2 - k * 0.6 }, { rarity, slot: kind[k % kind.length], make: null, exact: true, from }));
  s = 7; throwAll(); // the models have to arrive once before anything can be judged
  for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 200)); if (loot.loot.lying.every((l) => l.model.children.length)) break; }
  for (const l of [...loot.loot.lying]) loot.loot.leave(l, true);
  for (let i = 0; i < 90; i++) step();
  if (fight) {
    for (const [a, b] of [[-3, 1], [3.6, 2.4], [1.2, -2.6]]) { const e = enemies.spawn('rustling', x + a, z + b, { level: 1, elite: false }, true); e.health.max = e.health.current = 1e4; e.rouse(0); }
    for (let i = 0; i < 30; i++) step();
    warnings.start({ shape: 'circle', radius: 1.5 }, new THREE.Vector3(x + 1.0, hero.pos.y, z + 0.6), 0, 1.6); hero.act('whirl', H);
  }
  s = 7; throwAll(); await new Promise((r) => setTimeout(r, 300));
  const t0 = t;
  while (n < times.length) { step(); if (t - t0 < times[n]) continue; for (const [r, zoom] of [0.55, 0.3].entries()) { fun.frame(x + 1.2, z + 0.1, zoom, t); g.drawImage(view, n * view.width, r * view.height); } n++; }
  return c.toDataURL('image/jpeg', 0.93);
}, { map, fight: 'fight' in flags, kinds: flags.kinds ?? 'blade,blade,mail,blade' });
savePicture(`${flags.out ?? 'shots'}/treasure-${map}.jpg`, data);
await browser.close(); game.close();
