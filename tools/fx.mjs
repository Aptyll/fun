// Contact sheets of the combat effects, saved to shots/fx-<name>.jpg: each cell is a moment after the hit, swing or drop.
// Usage: node tools/fx.mjs [--cell=480] [--zoom=0.3] [name ...]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const HIT = [0.02, 0.06, 0.14, 0.3];
const SETS = {
  metal: { surface: 'metal', times: HIT }, stone: { surface: 'stone', times: HIT }, leaf: { surface: 'leaf', times: HIT }, ember: { surface: 'ember', times: HIT }, arcane: { surface: 'arcane', times: HIT },
  heavy: { surface: 'metal', power: 2.2, times: HIT },
  drop: { drop: true, times: [0.15, 0.4, 0.56, 0.66, 0.85, 2.4], zoom: 0.62 },
  loot: { drop: true, times: [2.6], zoom: 0.55, wide: true },
  take: { drop: true, taken: true, times: [2.45, 2.55, 2.65, 2.8], zoom: 0.55 },
  slash: { act: ['attack'], times: [0.24, 0.27, 0.3, 0.33, 0.38, 0.45] },
  backslash: { act: ['attack', 'attack'], times: [0.55, 0.58, 0.61, 0.65, 0.7, 0.76] },
  slam: { act: ['slam'], times: [0.36, 0.39, 0.42, 0.45, 0.5, 0.6] },
  whirl: { act: ['whirl'], times: [0.24, 0.32, 0.4, 0.5, 0.62, 0.75], zoom: 0.36 },
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), cell = +(flags.cell ?? 480), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1800)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
for (const n of names.length ? names : Object.keys(SETS)) {
  const S = SETS[n], w = S.wide ? Math.round(cell * 1.9) : cell;
  await page.setViewportSize({ width: w, height: cell });
  const data = await page.evaluate(({ S, w, h, zoom, x, z }) => {
    const { fun } = window, V = (...a) => new fun.THREE.Vector3(...a), cols = S.times.length === 4 ? 4 : Math.min(3, S.times.length);
    dispatchEvent(new Event('resize'));
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = cols * w; c.height = Math.ceil(S.times.length / cols) * h;
    let t = (window.__t = (window.__t ?? 20) + 10);
    S.times.forEach((end, i) => {
      fun.combat.clear();
      t += 5;
      const y = fun.hero.constructor.floor(x, z), dt = 1 / 60, still = V(), drops = [], acts = [...(S.act ?? [])];
      fun.hero.place(x - (S.act ? 0 : 1.1), z + (S.act ? 0 : 0.7), 0.95);
      fun.combat.update(dt, t);
      fun.hero.update(dt, t, still);
      if (S.surface) fun.combat.impact(V(x, y + 1, z), { dir: V(1, 0.15, 0.2), surface: S.surface, power: S.power, floor: y });
      if (S.drop) ['common', 'magic', 'rare', 'legendary'].forEach((r, k) => { const px = x - 2.4 + k * 1.7, pz = z - 0.6; drops.push(fun.combat.loot(V(x, y + 1, z), V(px, fun.hero.constructor.floor(px, pz), pz), r)); });
      let taken = false;
      for (let s = dt; s <= end + 1e-6; s += dt) {
        if (acts.length) fun.hero.act(acts.shift());
        fun.hero.update(dt, t + s, still);
        if (S.taken && s > 2.4 && !taken) { taken = true; drops.forEach((d) => d.take(V(x - 1.1, y + 1.1, z + 0.7))); }
        fun.combat.update(dt, t + s);
      }
      fun.combat.kick.set(0, 0, 0);
      fun.frame(x, z, zoom, t + end);
      g.drawImage(document.querySelector('#view'), (i % cols) * w, Math.floor(i / cols) * h, w, h);
    });
    return c.toDataURL('image/jpeg', 0.92);
  }, { S, w, h: cell, zoom: +(flags.zoom ?? S.zoom ?? 0.3), x: +(flags.x ?? -9), z: +(flags.z ?? 3) });
  writeFileSync(`${out}/fx-${n}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(n);
}
await browser.close();
