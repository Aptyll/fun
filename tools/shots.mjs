// Renders fixed viewpoints to shots/<name>.jpg so visual passes can be compared like for like.
// Usage: node tools/shots.mjs [--size=1280x720] [--out=shots] [--map=autumn] [--time=night] [--soft=1] [name ...]   (needs playwright and a running `npm run dev`)
// --soft=1 with --url=<a built game> shows the first seconds of a visit, before full textures arrive.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url), { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();

// name: hero x, z and heading h, zoom, and optionally where to look (fx, fz) instead of at the hero
const PLACES = {
  bellfrost: {
    spring: { x: -0.4, z: 28.4, h: 2.6, fx: 1.6, fz: 27, zoom: 1.2 },
    pools: { x: 3.4, z: 25.4, h: 0.6, zoom: 0.75 },
    frozen: { x: 10.2, z: 27.4, h: 2.9, fx: 10, fz: 26, zoom: 0.7 },
    down: { x: -9, z: 23, h: 0, zoom: 1.15 },
    head: { x: -9, z: 15.4, h: 0, fz: 17, zoom: 1.1 },
    brink: { x: 0.6, z: 31, h: 0, fz: 31, zoom: 1.2 },
    arrive: { x: -27.4, z: -1.4, h: 1.4, zoom: 1.12 },
    road: { x: -17, z: 1.8, h: 1.5, run: 1.1, fx: -14, zoom: 1.0 },
    cabin: { x: -15.4, z: -4.2, h: 2.6, fz: -7, zoom: 0.95 },
    lake: { x: -4, z: 1.6, h: 1.3, run: 1.3, fx: 1.5, fz: -2.6, zoom: 1.15 },
    bell: { x: 23.6, z: -1.6, h: 2.2, fx: 26, fz: -4.4, zoom: 1.12 },
    south: { x: -4, z: 13, h: 1.4, run: 0.8, zoom: 1.1 },
    ice: { x: 3, z: 2.6, h: 0.8, zoom: 0.5 },
    east: { x: 32, z: -2.4, h: 1.4, fx: 34, zoom: 1.3 },
  },
  moonwater: {
    falls: { x: -1.6, z: 27.8, h: 2.4, fx: 1.4, fz: 25.4, zoom: 1.2 },
    behind: { x: 1.2, z: 22.2, h: 3.3, fz: 23.4, zoom: 0.8 },
    stairhead: { x: -5.4, z: 18.6, h: 0.2, fz: 20.4, zoom: 1.1 },
    key: { x: -3.4, z: 1.2, h: 2.2, fx: -1.4, fz: -0.2, zoom: 1.12 },
    pool: { x: -8.6, z: 1.8, h: 3.4, fx: -9.4, fz: -1.6, zoom: 0.85 },
    bridge: { x: -19, z: 6, h: -1.6, zoom: 1.05 },
    plaza: { x: -31, z: 13.6, h: 0.4, fz: 10.6, zoom: 1.15 },
    upper: { x: -14.5, z: -8.4, h: 1.2, zoom: 1.1 },
    lawn: { x: -9, z: 16.5, h: -1.4, zoom: 1.1 },
    brink: { x: -14, z: 22.6, h: 0.3, zoom: 1.15 },
    east: { x: 7.4, z: 1.2, h: 1.2, zoom: 1.3 },
    hero: { x: -3.4, z: 1.2, h: 0.7, zoom: 0.4 },
    wade: { x: -8.4, z: -1.8, h: 0.9, run: 0.4, go: 0.3, zoom: 0.42 },
    west: { x: -44, z: 9.6, h: 1.4, zoom: 1.2 },
    aqueduct: { x: -21.6, z: -6.6, h: 0.5, zoom: 1.3 },
    wheel: { x: -17.6, z: 5.4, h: 2.6, fx: -19, fz: 2.4, zoom: 0.85 },
    gate: { x: -34.4, z: -0.6, h: 3.2, fx: -34.6, fz: -1, zoom: 0.95 },
  },
  reach: {
    arch: { x: 2.8, z: -2.2, h: -0.8, fx: 1, fz: -1.6, zoom: 1.2 },
    ship: { x: -18, z: 5.4, h: 2.8, fx: -17, fz: -1.5, zoom: 1.2 },
    bow: { x: -8, z: 4.6, h: 2.6, fx: -8, fz: -2, zoom: 1.1 },
    camp: { x: -20, z: 1.4, h: 2.4, fx: -18, fz: -0.6, zoom: 0.62 },
    break: { x: -24.2, z: -6, h: 3.1, zoom: 0.8 },
    oasis: { x: -43.6, z: 5.4, h: -0.4, fx: -45, fz: 9, zoom: 1.12 },
    dunes: { x: -52.6, z: 0.4, h: 2.4, fx: -49, zoom: 1.2 },
    north: { x: -21, z: -19.4, h: 2.6, zoom: 1.2 },
    hoodoos: { x: -46, z: -15.4, h: 2.2, zoom: 1.2 },
    basin: { x: -64, z: 1, h: 4.6, fx: -67, fz: -1.5, zoom: 1.3 },
    pier: { x: -75, z: 0.6, h: 4.6, fx: -77.5, fz: -2.5, zoom: 1.2 },
    entrance: { x: -57, z: -0.6, h: 4.6, fx: -60, zoom: 1.2 },
    east: { x: 10, z: 1, h: 1.2, zoom: 1.3 },
    rim: { x: -9, z: 17, h: 0.3, zoom: 1.15 },
    sand: { x: -6, z: 5.6, h: 0.7, zoom: 0.4 },
  },
  glasswood: {
    key: { x: 3.4, z: 3.6, h: 4.4, fx: 3.0, fz: 2.0, zoom: 1.12 },
    elder: { x: -3.4, z: 1.6, h: 3.9, fx: -7.4, fz: -2.2, zoom: 1.25 },
    close: { x: -12.6, z: 2.4, h: 0.9, zoom: 0.55 },
    neck: { x: -29, z: 4.4, h: 4.6, fx: -29.5, fz: 0.5, zoom: 1.2 },
    grotto: { x: -48, z: -0.4, h: 3.6, fx: -48.5, fz: -3.6, zoom: 1.2 },
    brink: { x: 12.4, z: 3, h: 1.6, fx: 21, fz: -2, zoom: 1.3 },
    dark: { x: -41.2, z: -12.2, h: 3.6, zoom: 1.0 },
    chest: { x: -47.6, z: 12.6, h: 4.4, fz: 9, zoom: 1.2 },
    crown: { x: -49.5, z: -5, h: 3.1, fz: -7.5, zoom: 1.2 },
    south: { x: -8.4, z: 11.4, h: 0.6, zoom: 1.15 },
    gulf: { x: -26, z: -7, h: 4.0, fx: -28, fz: -12, zoom: 1.2 },
    walls: { x: -3, z: -13, h: 0.4, zoom: 1.0 },
    east: { x: 11.4, z: 1.2, h: 1.4, fx: 13, fz: 1, zoom: 1.3 },
  },
};
const AUTUMN = {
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
  puddles: { x: -17, z: 5, h: 0.6, zoom: 0.5 },
  south: { x: -3, z: 16, h: 0.4, zoom: 1.1 },
  gate: { x: -19.6, z: 14.6, h: -0.2, fx: -21, fz: 18, zoom: 1.0 },
  ledge: { x: -29.4, z: 31, h: 2.6, fx: -30.6, fz: 29.6, zoom: 1.2 },
  spring: { x: -36.4, z: 30.8, h: -1.4, fx: -39.6, fz: 29.6, zoom: 0.85 },
  shelter: { x: -30.4, z: 27.4, h: 3.3, fx: -30, fz: 27, zoom: 0.75 },
  bench: { x: -27.2, z: 34.4, h: 0.4, fx: -28, fz: 35, zoom: 1.1 },
  stair: { x: -21, z: 24.6, h: 0, zoom: 1.1 },
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const SHOTS = PLACES[flags.map] ?? AUTUMN;
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number);
const out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHECK_BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && !m.location().url.endsWith('/favicon.ico')) console.log(`[${m.type()}]`, m.text().slice(0, 1500), m.location().url); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${['map', 'time', 'weather', 'soft'].map((k) => (flags[k] ? `&${k}=${flags[k]}` : '')).join('')}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
for (const n of names.length ? names : Object.keys(SHOTS).filter((n) => !/\d$/.test(n))) {
  const [info, data] = await page.evaluate((o) => {
    const i = window.fun.shot(o);
    return [i, document.querySelector('#view').toDataURL('image/jpeg', 0.93)];
  }, SHOTS[n]);
  writeFileSync(`${out}/${n}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(n, JSON.stringify(info));
}
await browser.close();
