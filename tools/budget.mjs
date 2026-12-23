// Counts what each view asks the graphics card to draw and compares it with the budget in docs/PERFORMANCE.md.
// Usage: node tools/budget.mjs [--url=http://localhost:5173/] [--map=autumn]   (needs playwright and a running `npm run dev`; nothing is really drawn, so it is quick)
//        node tools/budget.mjs --all   one line for each map. On GitHub, a map that is over gets a warning there. Part of .github/workflows/look.yml.
import { flags, openBrowser, openGame } from './lib/game.mjs';
import { blind } from './visits.mjs';

/** Per frame, standing still on the high setting. */
const LIMIT = { tris: 2.4e6, calls: 300, first: 0.6e6, moving: 300e3, lamps: 7 };

/** In the page. Counts every view along the roads of the map being played. */
async function count() {
  window.fun.world.village?.settle(); // lit and full of people, which is when it costs most
  await window.fun.quests.everyone(); window.fun.quests.update(0.03, 1); await window.fun.quests.everyone(); // characters and quest models come a moment after play starts, and they count too
  const { THREE, camera, world, scene, quality, shot } = window.fun, { map } = world, out = [];
  let lamps = 0;
  scene.traverseVisible((o) => { if (o.isPointLight || o.isSpotLight) lamps++; });
  const size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const movers = () => quality.sun.casting.reduce((n, o) => n + (o.isInstancedMesh ? 0 : o.geometry.userData.shade ? o.geometry.userData.shade.count / 3 : size(o.geometry)), 0);
  // shapes laid down as depth only, before painting: far cheaper than painted ones, so they have a limit of their own
  const first = () => { const f = { calls: 0, tris: 0 }, view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); scene.traverseVisible((o) => { if (o.isMesh && o.material.name === 'first' && (!o.frustumCulled || view.intersectsObject(o))) { f.calls++; f.tris += size(o.geometry) * (o.count ?? 1); } }); return f; };
  const roads = map.layout.paths.flatMap((p) => p.pts), spots = [[map.spawn.x, map.spawn.z], ...roads.filter((_, i) => i % 2 === 0)];
  for (const [x, z] of spots) {
    shot({ x, z, zoom: 1.2 });
    const { calls, tris } = shot({ x, z, zoom: 1.2 }); // the second frame has its shadows ready
    const f = first();
    out.push({ x, z, calls: calls - f.calls, tris: tris - f.tris, first: f, moving: movers() });
  }
  return { id: map.id, lamps, out };
}

const millions = (n) => `${(n / 1e6).toFixed(2)} M`, WORDS = {
  tris: (n) => `${millions(n)} triangles`, calls: (n) => `${n} draws`, first: (n) => `${millions(n)} triangles of depth first`, moving: (n) => `${Math.round(n / 1e3)} k triangles of moving shadows`, lamps: (n) => `${n} lamps`,
};
/** The heaviest of each kind that is over its limit, in words. Empty when the map keeps to all of them. */
function over({ lamps, out }) {
  const most = Object.fromEntries(['tris', 'calls', 'first', 'moving'].map((k) => [k, out.map((v) => ({ n: k === 'first' ? v.first.tris : v[k], x: v.x, z: v.z })).reduce((a, b) => (b.n > a.n ? b : a))]));
  most.lamps = { n: lamps };
  return Object.entries(most).filter(([k, v]) => v.n > LIMIT[k]).map(([k, v]) => `${WORDS[k](v.n)}${v.x === undefined ? '' : ` at (${v.x.toFixed(1)}, ${v.z.toFixed(1)})`}, limit ${WORDS[k](LIMIT[k])}`);
}

const browser = await openBrowser(), before = (page) => page.addInitScript(blind);
const page = await openGame(browser, `still${flags.map ? `&map=${flags.map}` : ''}`, { width: 64, height: 36, before });
let bad = 0;
if ('all' in flags) {
  for (const id of await page.evaluate(() => Object.keys(places.MAPS))) {
    await page.evaluate(async (id) => { if (places.world.map.id !== id) await fun.travel(id); }, id);
    const rows = await page.evaluate(count), what = over(rows), top = (k) => Math.max(...rows.out.map((v) => v[k]));
    console.log(what.length ? `OVER ${id}: ${what.join('; ')}` : `ok   ${id}: at most ${WORDS.tris(top('tris'))}, ${WORDS.calls(top('calls'))}, ${WORDS.moving(top('moving'))}, ${WORDS.lamps(rows.lamps)}`);
    if (what.length && process.env.GITHUB_ACTIONS) console.log(`::warning title=${id} is over the graphics budget::${what.join('; ')}. See docs/PERFORMANCE.md`);
    bad += what.length;
  }
} else {
  const rows = await page.evaluate(count), check = (v, max) => { const is = v > max; bad += is; return is ? ' OVER' : ''; };
  for (const { x, z, calls, tris, first, moving } of rows.out)
    console.log(`${rows.id} (${x.toFixed(1)}, ${z.toFixed(1)})`.padEnd(24), `${(tris / 1e6).toFixed(2)} M triangles${check(tris, LIMIT.tris)}`.padEnd(26), `${calls} draws${check(calls, LIMIT.calls)}`.padEnd(16), `depth first ${(first.tris / 1e6).toFixed(2)} M in ${first.calls}${check(first.tris, LIMIT.first)}`.padEnd(26), `moving ${Math.round(moving / 1e3)}k${check(moving, LIMIT.moving)}`);
  console.log(`lamps ${rows.lamps} of ${LIMIT.lamps}${check(rows.lamps, LIMIT.lamps)}`);
}
await browser.close();
process.exit(bad ? 1 : 0);
