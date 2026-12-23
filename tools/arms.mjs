// Shows each item in the game: held on guard, resting on the shoulder, and lying under its beam. Saved to shots/arms-<kind>.jpg.
// Usage: node tools/arms.mjs [--cell=420] [kind ...]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const kinds = process.argv.slice(2).filter((a) => !a.startsWith('--')), cell = +(flags.cell ?? 420), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
for (const kind of kinds.length ? kinds : ['greatsword']) {
  const data = await page.evaluate(async ({ kind, cell }) => {
    const { fun } = window, { hero, combat, scene, THREE } = fun, art = await import('/src/items/art.ts'), own = [hero.sword.geometry, hero.sword.material], marks = ['common', 'magic', 'rare', 'legendary'];
    const kits = await Promise.all(marks.map((r) => art.loadLook(`${kind}-${r}`))), blade = ['greatsword', 'cleaver', 'longblade', 'millblade', 'icebreaker', 'heronblade', 'duneblade', 'shardblade'].includes(kind); // only blades are held
    const c = document.createElement('canvas'), g = c.getContext('2d'), view = document.querySelector('#view');
    c.width = cell * 4; c.height = cell * (blade ? 3 : 1);
    marks.forEach((r, i) => {
      const id = `${kind}-${r}`, kit = blade && kits[i];
      if (!kits[i].geo[id]) return; // what is made in one place has no common one
      if (kit) [hero.sword.geometry, hero.sword.material] = [kit.geo[id], kit.mat];
      const cellAt = (row) => g.drawImage(view, i * cell, row * cell, cell, cell);
      if (kit) fun.shot({ t: (window.__t ?? 30) + 4, x: -7, z: 2, h: 0.9, zoom: 0.2, acts: [[0, 'attack']], after: 1.2 }); if (kit) cellAt(0);
      if (kit) fun.shot({ t: (window.__t ?? 30) + 6, x: -7, z: 2, h: 0.6, zoom: 0.27, after: 0.5 }); if (kit) cellAt(1);
      const at = new THREE.Vector3(-9, hero.constructor.floor(-9, 3), 3), o = art.lying(id), t = (window.__t = (window.__t ?? 30) + 10); // effects expect a clock that never runs back
      o.position.copy(at); scene.add(o);
      combat.update(0.016, t); combat.loot(at.clone().setY(at.y + 1), at, r); combat.update(0.016, t + 2.5);
      hero.place(-14, 3, 1);
      hero.update(0.016, t + 2.5, new THREE.Vector3());
      fun.frame(-9, 2.6, 0.3, t + 2.5); cellAt(kit ? 2 : 0);
      scene.remove(o); combat.clear();
    });
    [hero.sword.geometry, hero.sword.material] = own;
    return c.toDataURL('image/jpeg', 0.92);
  }, { kind, cell });
  writeFileSync(`${out}/arms-${kind}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(kind);
}
await browser.close();
