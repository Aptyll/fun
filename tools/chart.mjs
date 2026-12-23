// Opens the map of a land after a walk along its road, into shots/chart/<map>.jpg, with the names and marks on it.
// Usage: node tools/chart.mjs [--size=1280x720] [--share=0.6] [map ...]   (needs a running `npm run dev`; `share` is how much of the road was walked)
import { mkdirSync } from 'node:fs';
import { flags, names, openBrowser, openGame, size } from './lib/game.mjs';

const view = size('1280x720'), out = flags.out ?? 'shots/chart', share = Number(flags.share ?? 0.6), browser = await openBrowser();
mkdirSync(out, { recursive: true });
for (const id of names.length ? names : ['autumn']) {
  const page = await openGame(browser, `still&map=${id}${flags.time ? `&time=${flags.time}` : ''}`, view);
  const info = await page.evaluate((share) => {
    const { chart, explored, hero, renderer } = fun, { arrive, spawn, way, layout } = places.world.map, from = arrive ?? spawn, road = [[from.x, from.z], ...[...layout.paths].sort((a, b) => b.pts.length - a.pts.length)[0].pts], n = Math.max(2, Math.round(road.length * share));
    let [x, z] = road[0];
    for (const [a, b] of road.slice(0, n)) { for (let i = 0; i <= 20; i++) explored.see(x + (a - x) * i / 20, z + (b - z) * i / 20, 0); x = a; z = b; }
    hero.place(x, z, -1.4); fun.tick(12);
    chart.open(); renderer.info.autoReset = false; renderer.info.reset();
    const t = performance.now(); chart.draw(1000); const first = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    for (let i = 1; i < 40; i++) { chart.passed += 0.1; explored.clear(0.1, x, z, chart.passed); }
    chart.draw(1100);
    return first;
  }, share);
  await page.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 92, animations: 'disabled' });
  console.log(id, JSON.stringify(info));
  await page.close();
}
await browser.close();
