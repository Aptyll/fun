// One staged fight on every map, saved to shots/brawl-<map>.jpg: a kill, a leaping slam and a wave of fire among enemies, with warnings on the ground.
// It also prints how strongly the warnings stand out in each picture (mean change they make to the pixels of their outlines, 0 to 255), so effects never bury them.
// Usage: npm run build, then node tools/brawl.mjs [--url=another running copy, to compare] [--size=760x500] [--zoom=0.55] [--calm] [--out=shots] [map ...]   (needs playwright; it serves the build itself)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), out = flags.out ?? 'shots';
const [width, height] = (flags.size ?? '760x500').split('x').map(Number);
const PLACES = { autumn: [-17.4, 5], bellfrost: [-4, 13], moonwater: [-31, 13], reach: [-35, 4], glasswood: [-8.4, 10.6] };
const names = args.filter((a) => !a.startsWith('--')), queue = names.length ? names : Object.keys(PLACES);
mkdirSync(out, { recursive: true });
const server = flags.url ? null : await serve(0), url = flags.url ?? `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const worker = async () => {
  for (let map; (map = queue.shift());) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1800)); });
    page.on('pageerror', (e) => console.log('[pageerror]', e.stack));
    if ('calm' in flags) await page.addInitScript(() => localStorage.setItem('fun.settings', JSON.stringify({ calm: true })));
    await page.goto(`${url}?still&map=${map}`);
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
    const { data, clear } = await page.evaluate(async ({ at: [x, z], zoom }) => {
      const { hero, enemies, fight, combat, warnings, U, THREE } = fun, view = document.querySelector('#view'), still = new THREE.Vector3(), H = 1.2, dt = 1 / 60;
      const kinds = [...new Set(places.world.map.encounters?.flatMap((e) => e.waves.flat().map((s) => s.kind)) ?? [])], kind = (i) => kinds[i % kinds.length] ?? 'rustling';
      if (!kinds.length) await enemies.enter([{ at: [x, z], wake: 0, waves: [[{ kind: 'rustling', x, z }]] }]); // a map without fights yet
      enemies.clear(); combat.clear(); hero.forms.fill(null);
      hero.place(x, z, H);
      const ring = [[1.6, 0.7], [2.6, -1.1], [0.6, 2.5], [3.9, 1.5], [-1.9, 1.3]].map(([a, b], i) => enemies.spawn(kind(i), x + a, z + b, { level: 1, elite: false }, true));
      ring.forEach((e, i) => { e.health.max = 1e4; e.health.current = i ? 1e4 : 1; e.rouse(0); Object.assign(e, { arena: { ...e.arena, turn: () => false } }); });
      const acts = [[0.3, 'attack'], [0.75, 'attack'], [1.5, 'leap', 2.6], [2.9, 'wave'], [3.7, 'whirl']], see = [0.58, 0.66, 0.9, 2.02, 2.12, 2.5, 3.3, 3.45, 3.98];
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), clear = [];
      c.width = view.width * 3; c.height = view.height * 3;
      let t = (window.__t = (window.__t ?? 40) + 30), n = 0;
      const t0 = t, shown = [[0.35, 1.0, 1.1, 0.4], [1.8, 1.0, 1.8, 0.8], [3.0, 1.2, 1.5, 0.2]];
      for (let now = 0; n < see.length;) {
        const d = fight.pace(dt); now += d; t = t0 + now;
        while (acts.length && now >= acts[0][0]) { const [, m, far] = acts.shift(); if (m === 'leap') ring[1].health.current = 1; hero.act(m, H, far); }
        while (shown.length && now >= shown[0][0]) { const [, s, a, b] = shown.shift(); const w = [{ shape: 'circle', radius: 1.5 }, new THREE.Vector3(hero.pos.x + a, hero.pos.y, hero.pos.z + b), 0, s]; warnings.start(...w); }
        U.uTime.value = t;
        warnings.update(t); combat.update(d, t); hero.update(d, t, still); enemies.update(d, t);
        if (now < see[n]) continue;
        const grab = () => { combat.kick.set(0, 0, 0); fun.frame(hero.pos.x + 0.9, hero.pos.z + 0.2, zoom, t); g.drawImage(view, (n % 3) * view.width, Math.floor(n / 3) * view.height); return g.getImageData((n % 3) * view.width, Math.floor(n / 3) * view.height, view.width, view.height).data; };
        grab(); // the first picture still moves the world on; the next two show one and the same moment
        warnings.update = () => { warnings.mesh.visible = false; }; const a = grab(); delete warnings.update; warnings.update(t); const b = grab(), diff = new Float32Array(a.length / 4);
        for (let i = 0; i < diff.length; i++) diff[i] = Math.hypot(a[i * 4] - b[i * 4], a[i * 4 + 1] - b[i * 4 + 1], a[i * 4 + 2] - b[i * 4 + 2]);
        diff.sort(); const top = diff.subarray(Math.floor(diff.length * 0.985)); clear.push(warnings.live.length ? Math.round(top.reduce((s, v) => s + v, 0) / top.length) : '-');
        n++;
      }
      return { data: c.toDataURL('image/jpeg', 0.9), clear };
    }, { at: PLACES[map], zoom: +(flags.zoom ?? 0.55) });
    writeFileSync(`${out}/brawl-${map}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
    console.log(map.padEnd(10), 'warnings stand out by', clear.join(' '));
    await page.close();
  }
};
await Promise.all([worker(), worker()]);
await browser.close(); server?.close();
