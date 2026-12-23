// Pictures of the gear screen with a full bag, saved to shots/gear-<name>.jpg.
// Usage: node tools/gear.mjs [--size=1600x900] [--text=1.5] [--marks=1] [name ...]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), out = flags.out ?? 'shots';
const [width, height] = (flags.size ?? '1600x900').split('x').map(Number);
mkdirSync(out, { recursive: true });

/** What to press after the screen opened. */
const VIEWS = {
  open: [],
  worn: ['hover:.worn .slot'],
  worse: ['hover:.bag .slot.has >> nth=-1'],
  good: ['hover:.bag .slot.better'],
  set: ['hover:.worn .slot >> nth=1'],
  piece: ['hover:.bag .slot:has(i:text("❖"))'],
  rework: ['right:.worn .slot >> nth=1', 'hover:.bench button >> nth=2'],
  clear: ['click:.tools button >> nth=1'],
};
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.setDefaultTimeout(8000);
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
if (flags.text || flags.marks) await page.addInitScript((s) => localStorage.setItem('fun.settings', s), JSON.stringify({ textSize: +(flags.text ?? 1), marks: !!flags.marks }));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`, { timeout: 60000 });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
for (const n of names.length ? names : Object.keys(VIEWS)) {
  await page.evaluate(async () => {
    const { hero, loot, pipe } = fun, { gear, screen } = loot, { makeItem, makePiece } = await import('/src/loot/items.ts');
    let seed = 7;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // the same finds every time
    if (screen.open) screen.toggle(false);
    gear.reset();
    for (const s of ['blade', 'cloak', 'mail', 'keepsake']) gear.take(s === 'cloak' || s === 'keepsake' ? makePiece('round', s, 3, r) : makeItem(3, s === 'mail' ? 'magic' : 'rare', s, r));
    gear.take(makePiece('round', 'blade', 4, r));
    gear.fresh.clear();
    const kinds = ['common', 'magic', 'common', 'rare', 'magic', 'common', 'magic', 'legendary', 'common', 'rare', 'common', 'magic', 'legendary', 'common'];
    kinds.forEach((k, i) => { gear.take(makeItem(2 + (i % 4), k, undefined, r)); if (i < 11) gear.fresh.clear(); });
    gear.gain(26);
    fun.enemies.clear(); // in play they wait while the screen is open, but not when frames are stepped by hand
    hero.place(-7, 2, 1.2);
    const draw = pipe.render;
    pipe.render = () => {}; // only the last frame is looked at
    window.__t ??= 20;
    screen.toggle(true);
    for (let i = 0; i < 90; i++) fun.step(1 / 60, (window.__t += 1 / 60), [0, 0]);
    pipe.render = draw;
    await new Promise((d) => setTimeout(d, 1500)); // models and pictures arrive
    fun.step(1 / 60, (window.__t += 1 / 60), [0, 0]);
  });
  for (const act of VIEWS[n]) {
    const [how, what] = [act.slice(0, act.indexOf(':')), act.slice(act.indexOf(':') + 1)];
    if (how === 'click') await page.locator(what).first().click(); else if (how === 'right') await page.locator(what).first().click({ button: 'right' }); else if (how === 'hover') await page.locator(what).first().hover(); else await page.keyboard.press(what);
  }
  await page.waitForTimeout(300);
  await page.evaluate(() => fun.tick((window.__t += 1 / 60)));
  await page.screenshot({ path: `${out}/gear-${n}.jpg`, quality: 92, type: 'jpeg' });
  console.log(n);
}
await browser.close();
