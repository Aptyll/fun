// Shows gear on the hero from the game camera, one column for each rarity, facing it and facing away. Saved to shots/worn-<kinds>.jpg.
// Usage: node tools/worn.mjs [--cell=420] [--zoom=0.24] [--night] [--of=rare,legendary] [kinds ...]   (kinds worn together are joined: cloak+mail+lantern; needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const sets = process.argv.slice(2).filter((a) => !a.startsWith('--')), cell = +(flags.cell ?? 420), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${'night' in flags ? '&time=night' : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
for (const set of sets.length ? sets : ['cloak+mail+lantern']) {
  const data = await page.evaluate(async ({ kinds, cell, zoom, of }) => {
    const { hero, shot } = window.fun, c = document.createElement('canvas'), g = c.getContext('2d'), slot = (k) => ({ cloak: 'cloak', mail: 'mail' }[k] ?? 'charm');
    c.width = cell * of.length; c.height = cell * 2;
    for (const [i, r] of of.entries()) {
      for (const s of ['cloak', 'mail', 'charm']) { const k = kinds.find((x) => slot(x) === s); await hero.worn.wear(s, k && `${k}-${r}`); }
      [0.9, 3.9].forEach((h, j) => { shot({ x: -7, z: 2, h, zoom, after: 0.6 }); g.drawImage(document.querySelector('#view'), i * cell, j * cell, cell, cell); });
    }
    return c.toDataURL('image/jpeg', 0.92);
  }, { kinds: set.split('+'), cell, zoom: +(flags.zoom ?? 0.24), of: (flags.of ?? 'common,magic,rare,legendary').split(',') });
  writeFileSync(`${out}/worn-${set}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(set);
}
await browser.close();
