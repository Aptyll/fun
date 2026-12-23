// Renders fixed viewpoints to shots/<name>.jpg so visual passes can be compared like for like.
// Usage: node tools/shots.mjs [--size=1280x720] [--out=shots] [--map=autumn] [name ...]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const SHOTS = {
  key: { x: 2.6, z: -1.2, h: 2.0, fx: 3.6, fz: -0.6, zoom: 1.12 },
  portal: { x: 5.4, z: -1.4, h: 0.6, fx: 8.2, fz: -3.4, zoom: 0.62 },
  hero: { x: -1.2, z: 1.0, h: 0.7, zoom: 0.4 },
  run: { x: -14, z: 4.6, h: 1.7, run: 0.62, zoom: 0.62 },
  road: { x: -17, z: 5, h: -1.6, zoom: 1.0 },
  plaza: { x: -33, z: 3, h: 0.4, zoom: 1.15 },
  wild: { x: -46, z: 1.5, h: 0.4, zoom: 1.1 },
  run0: { x: -7, z: 2, h: 1.2, run: 0.620, zoom: 0.2 },
  run1: { x: -7, z: 2, h: 1.2, run: 0.712, zoom: 0.2 },
  run2: { x: -7, z: 2, h: 1.2, run: 0.804, zoom: 0.2 },
  run3: { x: -7, z: 2, h: 1.2, run: 0.896, zoom: 0.2 },
  run4: { x: -7, z: 2, h: 1.2, run: 0.988, zoom: 0.2 },
  run5: { x: -7, z: 2, h: 1.2, run: 1.080, zoom: 0.2 },
  rim: { x: -10, z: -15.5, h: 2.9, zoom: 1.0 },
  east: { x: 11, z: -1.5, h: 1.2, zoom: 1.3 },
  south: { x: -3, z: 16, h: 0.4, zoom: 1.1 },
};
// other maps have their own viewpoints: --map=glasswood
const GLASSWOOD = {
  key: { x: 3.4, z: 3.6, h: 4.4, fx: 3.0, fz: 2.0, zoom: 1.12 },
  elder: { x: -3.4, z: 1.6, h: 3.9, fx: -7.4, fz: -2.2, zoom: 1.25 },
  close: { x: -12.6, z: 2.4, h: 0.9, zoom: 0.55 },
  neck: { x: -29, z: 4.4, h: 4.6, fx: -29.5, fz: 0.5, zoom: 1.2 },
  grotto: { x: -48, z: -0.4, h: 3.6, fx: -48.5, fz: -3.6, zoom: 1.2 },
  south: { x: -8.4, z: 11.4, h: 0.6, zoom: 1.15 },
  gulf: { x: -26, z: -7, h: 4.0, fx: -28, fz: -12, zoom: 1.2 },
  walls: { x: -3, z: -13, h: 0.4, zoom: 1.0 },
  east: { x: 11.4, z: 1.2, h: 1.4, fx: 13, fz: 1, zoom: 1.3 },
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number);
const out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${flags.map ? `&map=${flags.map}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
const views = flags.map === 'glasswood' ? GLASSWOOD : SHOTS;
for (const n of names.length ? names : Object.keys(views).filter((n) => !/\d$/.test(n))) {
  const [info, data] = await page.evaluate((o) => {
    const i = window.fun.shot(o);
    return [i, document.querySelector('#view').toDataURL('image/jpeg', 0.93)];
  }, views[n]);
  writeFileSync(`${out}/${n}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(n, JSON.stringify(info));
}
await browser.close();
