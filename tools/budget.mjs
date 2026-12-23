// Counts what each view asks the graphics card to draw and compares it with the budget in docs/PERFORMANCE.md.
// Usage: node tools/budget.mjs [--url=http://localhost:5173/] [--map=autumn]   (needs playwright and a running `npm run dev`; the picture is tiny, so it is quick)
import { flags, openBrowser, openGame } from './lib/game.mjs';

/** Per frame, standing still on the high setting. */
const LIMIT = { triangles: 2.4e6, calls: 300, first: 0.6e6, moving: 300e3, lamps: 6 };

const browser = await openBrowser();
const page = await openGame(browser, `still${flags.map ? `&map=${flags.map}` : ''}`, { width: 64, height: 36 });
const rows = await page.evaluate(async () => {
  window.fun.world.village?.settle(); // lit and full of people, which is when it costs most
  await window.fun.quests.everyone(); window.fun.quests.update(0.03, 1); await window.fun.quests.everyone(); // characters and quest models come a moment after play starts, and they count too
  const { world, scene, quality, shot } = window.fun, { map } = world, out = [];
  let lamps = 0;
  scene.traverseVisible((o) => { if (o.isPointLight || o.isSpotLight) lamps++; });
  const size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const movers = () => quality.sun.casting.reduce((n, o) => n + (o.isInstancedMesh ? 0 : o.geometry.userData.shade ? o.geometry.userData.shade.count / 3 : size(o.geometry)), 0);
  // shapes laid down as depth only, before painting: far cheaper than painted ones, so they have a limit of their own
  const first = () => { const f = { calls: 0, tris: 0 }; scene.traverseVisible((o) => { if (o.isMesh && o.material.name === 'first') { f.calls++; f.tris += size(o.geometry) * (o.count ?? 1); } }); return f; };
  const roads = map.layout.paths.flatMap((p) => p.pts), spots = [[map.spawn.x, map.spawn.z], ...roads.filter((_, i) => i % 2 === 0)];
  for (const [x, z] of spots) {
    shot({ x, z, zoom: 1.2 });
    const { calls, tris } = shot({ x, z, zoom: 1.2 }); // the second frame has its shadows ready
    const f = first();
    out.push({ x, z, calls: calls - f.calls, tris: tris - f.tris, first: f, moving: movers() });
  }
  return { id: map.id, lamps, out };
});
await browser.close();
let over = 0;
const check = (v, max) => { const bad = v > max; over += bad; return bad ? ' OVER' : ''; };
for (const { x, z, calls, tris, first, moving } of rows.out)
  console.log(`${rows.id} (${x.toFixed(1)}, ${z.toFixed(1)})`.padEnd(24), `${(tris / 1e6).toFixed(2)} M triangles${check(tris, LIMIT.triangles)}`.padEnd(26), `${calls} draws${check(calls, LIMIT.calls)}`.padEnd(16), `depth first ${(first.tris / 1e6).toFixed(2)} M in ${first.calls}${check(first.tris, LIMIT.first)}`.padEnd(26), `moving ${Math.round(moving / 1e3)}k${check(moving, LIMIT.moving)}`);
console.log(`lamps ${rows.lamps} of ${LIMIT.lamps}${check(rows.lamps, LIMIT.lamps)}`);
process.exit(over ? 1 : 0);
