// Pictures of the party on screen: three members in different states, and someone who asks to come along. To shots/party/.
// Usage: node tools/party.mjs [--url=http://localhost:5173/] [--size=1600x900] [--scale=1] [--text=1]   (needs `npm run dev`, or a built game with --url)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.slice(2).split('='))), [width, height] = (flags.size ?? '1600x900').split('x').map(Number);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +(flags.scale ?? 1) })).newPage();
page.on('pageerror', (e) => console.error('[pageerror]', e.stack));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&soft`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 180000 });
await page.evaluate((text) => {
  if (text) fun.set('textSize', text);
  const { x, z } = places.world.map.spawn, { hero, party, together, THREE } = fun;
  fun.shot({ x, z, h: 0.7, zoom: 1.05 });
  const one = (id, name, level, classId, health, more) => ({ id, name, level, classId, health, maxHealth: 100, down: false, pos: hero.pos.clone().add(new THREE.Vector3(3, 0, 0)), consider: () => ({ yes: true, reason: 'mood' }), join() {}, leave() {}, lift() {}, refused() {}, ...more });
  party.gather([one('wren', 'Wren', 12, 'wayfinder', 86), one('tobin', 'Tobin', 11, 'emberblade', 34), one('hazel', 'Hazel', 9, 'sage', 0, { down: true })]);
  for (let i = 0; i < 90; i++) together.update(1 / 30);
  party.members[1].health = 24;
  party.members[2].pos.copy(hero.pos);
  for (let i = 0; i < 12; i++) together.update(1 / 30);
  window.last = one('bram', 'Bram', 12, 'forgeheart', 100);
}, +(flags.text ?? 0));
mkdirSync('shots/party', { recursive: true });
await page.screenshot(); // the first picture still shows them on their way in
await page.waitForTimeout(1800);
const shoot = (name) => page.screenshot({ path: `shots/party/${name}-${width}x${height}.jpg`, quality: 92, type: 'jpeg' });
await shoot('three');
const box = await page.locator('#party .face').first().boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(420);
await page.evaluate(() => { fun.together.update(1 / 60); });
await page.locator('#party .off').first().hover();
await page.waitForTimeout(100);
await shoot('remove');
await page.evaluate(() => { const { party, together } = fun; party.dismiss(party.members[2]); party.ask(window.last); together.update(4); });
await page.mouse.move(width / 2, height / 2);
await page.waitForTimeout(400);
await shoot('asks');
await browser.close();
