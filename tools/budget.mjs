// Counts what each view asks the graphics card to draw and compares it with the budget in docs/PERFORMANCE.md.
// Usage: node tools/budget.mjs [--url=http://localhost:5173/] [--map=autumn]   (needs playwright and a running `npm run dev`; the picture is tiny, so it is quick)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

/** Per frame, standing still on the high setting. */
const LIMIT = { triangles: 2.4e6, calls: 500, moving: 250e3, lamps: 6 };
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 64, height: 36 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${flags.map ? `&map=${flags.map}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
const rows = await page.evaluate(async () => {
  await window.fun.quests.everyone(); window.fun.quests.update(0.03, 1); // characters and quest models come a moment after play starts, and they count too
  const { world, scene, shot } = window.fun, { map } = world, out = [];
  let lamps = 0, moving = 0;
  scene.traverseVisible((o) => { if (o.isPointLight || o.isSpotLight) lamps++; });
  const size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  scene.traverseVisible((o) => { if (o.isMesh && o.castShadow && !o.isInstancedMesh) moving += size(o.geometry); });
  const roads = map.layout.paths.flatMap((p) => p.pts), spots = [[map.spawn.x, map.spawn.z], ...roads.filter((_, i) => i % 2 === 0)];
  for (const [x, z] of spots) {
    shot({ x, z, zoom: 1.2 });
    const { calls, tris } = shot({ x, z, zoom: 1.2 }); // the second frame has its shadows ready
    out.push({ x, z, calls, tris });
  }
  return { id: map.id, lamps, moving, out };
});
await browser.close();
let over = 0;
const check = (v, max) => { const bad = v > max; over += bad; return bad ? ' OVER' : ''; };
for (const { x, z, calls, tris } of rows.out)
  console.log(`${rows.id} (${x.toFixed(1)}, ${z.toFixed(1)})`.padEnd(24), `${(tris / 1e6).toFixed(2)} M triangles${check(tris, LIMIT.triangles)}`.padEnd(26), `${calls} draws${check(calls, LIMIT.calls)}`);
console.log(`lamps ${rows.lamps} of ${LIMIT.lamps}${check(rows.lamps, LIMIT.lamps)}, moving things ${Math.round(rows.moving / 1e3)}k of ${LIMIT.moving / 1e3}k triangles${check(rows.moving, LIMIT.moving)}`);
process.exit(over ? 1 : 0);
