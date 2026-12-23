// How the land answers: six moments of one strong move, from just before it lands to well after. Saved to shots/land-<map>-<move>.jpg.
// Usage: node tools/land.mjs [--move=whirl|leap|roll] [--at=x,z] [--zoom=0.4] [--fight] [--out=shots] [map ...]   (needs a build). --fight adds enemies and warnings.
import { builtGame, flags, names, openBrowser, openGame, savePicture } from './lib/game.mjs';
const PLACES = { autumn: [-13, 7.6], bellfrost: [-4, 13], moonwater: [-31, 13], reach: [-35, 4], glasswood: [-8.4, 10.6] }, move = flags.move ?? 'whirl';
const game = await builtGame(), browser = await openBrowser();
for (const map of names.length ? names : ['autumn', 'bellfrost', 'moonwater']) {
  const page = await openGame(browser, `still&map=${map}`, { width: 620, height: 430, url: game.url });
  const data = await page.evaluate(({ at: [x, z], move, zoom, fight: busy }) => {
    const { hero, combat, fight, warnings, enemies, U, THREE } = fun, view = document.querySelector('#view'), still = new THREE.Vector3(), H = 0.9, times = [-0.03, 0.14, 0.3, 0.55, 0.9, 1.8];
    let s = 7, t = 60, n = 0, hit = Infinity; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = view.width * 3; c.height = view.height * 2;
    const step = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); combat.update(1 / 60, t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); };
    enemies.clear(); hero.place(x, z, H); fun.frame(x, z, zoom, t);
    for (let i = 0; i < 60; i++) step();
    if (busy) {
      for (const [a, b] of [[-2.4, 1], [2.6, 1.6], [1.2, -2.2]]) { const e = enemies.spawn(map2kind(), x + a, z + b, { level: 1, elite: false }, true); e.health.max = e.health.current = 1e4; e.rouse(0); }
      for (let i = 0; i < 30; i++) step();
      warnings.start({ shape: 'circle', radius: 1.5 }, new THREE.Vector3(x + 1.4, hero.pos.y, z + 1.2), 0, 1.8);
    }
    function map2kind() { return places.world.map.encounters?.[0]?.waves[0][0].kind ?? 'rustling'; }
    // a first go finds out when it lands; the second is the one in the pictures
    const go = () => hero.act(move, H, move === 'leap' ? 2.6 : undefined);
    const off = move === 'roll' ? 'act' : 'swing'; let from = 0, landed = 0;
    fight.on(off, () => { landed ||= t - from; });
    from = t; go(); for (let i = 0; i < 120; i++) step();
    hero.place(x, z, H); for (let i = 0; i < 400; i++) step();
    from = t; go(); hit = t + landed;
    while (n < 6) { step(); if (t - hit < times[n]) continue; combat.kick.set(0, 0, 0); fun.frame(hero.pos.x, hero.pos.z, zoom, t); g.drawImage(view, (n % 3) * view.width, Math.floor(n / 3) * view.height); n++; }
    return c.toDataURL('image/jpeg', 0.92);
  }, { at: flags.at ? flags.at.split(',').map(Number) : PLACES[map], move, zoom: Number(flags.zoom ?? 0.4), fight: 'fight' in flags });
  savePicture(`${flags.out ?? 'shots'}/land-${map}-${move}.jpg`, data);
  await page.close();
}
await browser.close(); game.close();
