// Pictures of the on-screen display in several states and window sizes, to shots/hud/.
// Usage: node tools/hud.mjs [--url=http://localhost:5173/] [--size=1600x900] [name ...]   (needs `npm run dev`, or a built game with --url)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [width, height] = (flags.size ?? '1600x900').split('x').map(Number);

/** Beaten health, health and energy left, moves used and how long ago, and what the mouse rests on. */
const STATES = {
  start: { earned: 0, health: 1, energy: 1 },
  fight: { earned: 780, health: 0.62, energy: 0.35, used: ['whirl', 'wave', 'guard'], after: 1.9 },
  low: { earned: 3300, health: 0.16, energy: 0.08, used: ['star'], after: 4 },
  full: { earned: 9000, health: 1, energy: 1 },
  level: { earned: 290, health: 0.8, energy: 0.7, learn: 20 },
  tip: { earned: 3300, health: 0.9, energy: 0.9, rest: '#hud [data-move=wave]' },
};

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +(flags.scale ?? 1) })).newPage();
page.on('pageerror', (e) => console.error('[pageerror]', e.stack));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${flags.soft ? '&soft' : ''}${flags.map ? `&map=${flags.map}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 180000 });
await page.evaluate(() => { const { x, z } = places.world.map.spawn; fun.shot({ x, z, h: 0.7, zoom: 1.05 }); });
mkdirSync('shots/hud', { recursive: true });
for (const [name, s] of Object.entries(STATES)) {
  if (names.length && !names.includes(name)) continue;
  await page.mouse.move(5, 5);
  await page.evaluate((s) => {
    const { hud, hero, THREE } = fun, still = new THREE.Vector3();
    hero.forms.fill({ earned: s.earned });
    hero.place(hero.pos.x, hero.pos.z, hero.heading);
    for (const m of s.used ?? []) { hero.renew(m); hero.act(m); for (let i = 0; i < 90; i++) { hero.update(1 / 60, (window.T = (window.T ?? 20) + 1 / 60), still); if (!hero.doing) break; } hero.energy.fill(); }
    for (let i = 0; i < (s.after ?? 0) * 60; i++) hero.update(1 / 60, (window.T += 1 / 60), still);
    hero.health.current = hero.health.max * s.health; hero.energy.current = hero.energy.max * s.energy;
    if (s.learn) { hud.update(1 / 60, 20); hero.forms.learn(s.learn); }
    for (let i = 0; i < (s.learn ? 12 : 200); i++) hud.update(1 / 30, 20 + i / 30);
  }, s);
  if (s.rest) { const b = await page.locator(s.rest).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(420); await page.evaluate(() => fun.hud.update(1 / 60, 30)); }
  await page.waitForTimeout(s.learn ? 350 : 250);
  await page.screenshot({ path: `shots/hud/${name}-${width}x${height}.jpg`, quality: 92, type: 'jpeg' });
}
await browser.close();
