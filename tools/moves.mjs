// Contact sheets of the hero's animations: one row of frames per move, saved to shots/moves-<name>.jpg.
// Usage: node tools/moves.mjs [--cell=360] [--zoom=0.2] [--low=25] [--h=1.2] [--studio] [--class=sage] [--wear=cloak-rare,mail-rare] [--blade=cleaver-rare] [name ...]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const span = (a, b, n) => Array.from({ length: n }, (_, i) => +(a + ((b - a) * i) / (n - 1)).toFixed(3));
const still = (acts, times) => times.map((after) => ({ acts, after }));
const SETS = {
  idle: span(9, 21, 7).map((t) => ({ t, after: 0.5 })),
  turnaround: span(0, 5.4, 7).map((h) => ({ h, after: 0.3 })),
  walk: span(1.0, 2.0, 8).map((run) => ({ run, go: 0.3 })),
  run: span(1.0, 1.54, 8).map((run) => ({ run })),
  strafe: span(1.0, 1.54, 8).map((run) => ({ run, h: 0.6, dir: 2.17 })),
  back: span(1.0, 1.54, 8).map((run) => ({ run, h: 0.6, dir: 3.74, go: 0.7 })),
  stop: span(0, 0.6, 7).map((after) => ({ run: 1, after })),
  slash: still([[0, 'attack']], [0.1, 0.18, 0.24, 0.28, 0.32, 0.38, 0.46, 0.6]),
  backslash: still([[0, 'attack'], [0.1, 'attack']], [0.46, 0.52, 0.56, 0.6, 0.64, 0.7, 0.8, 0.95]),
  leap: still([[0, 'leap']], [0.08, 0.14, 0.2, 0.28, 0.36, 0.42, 0.47, 0.5, 0.65, 0.9]),
  wave: still([[0, 'wave']], [0.08, 0.14, 0.18, 0.22, 0.26, 0.3, 0.4, 0.55]),
  slam: still([[0, 'slam']], [0.1, 0.2, 0.28, 0.35, 0.39, 0.43, 0.5, 0.75, 1.0]),
  whirl: still([[0, 'whirl']], [0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.7, 0.82, 1.1]),
  roll: still([[0, 'roll']], [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.5, 0.6, 0.8]),
  hit: still([[0, 'hit']], [0.04, 0.08, 0.16, 0.26, 0.4]),
  fall: still([[0, 'fall'], [1.7, 'rise']], [0.12, 0.4, 0.65, 0.95, 1.15, 1.4, 2.0, 2.35, 2.7, 3.2]),
  // with --blade=cleaver-...: reap, fell. With --blade=longblade-...: nick, flick, flurry, pierce. guard and chain suit every blade
  guard: still([[0, 'attack']], [1.5, 1.8]),
  reap: still([[0, 'attack']], [0.12, 0.24, 0.35, 0.42, 0.46, 0.52, 0.6, 0.7, 0.9, 1.15]),
  fell: still([[0, 'attack'], [0.3, 'attack']], [0.85, 0.95, 1.1, 1.22, 1.3, 1.36, 1.42, 1.6, 1.8, 2.2]),
  nick: still([[0, 'attack']], [0.04, 0.08, 0.11, 0.14, 0.18]),
  flick: still([[0, 'attack'], [0.1, 'attack']], [0.24, 0.28, 0.31, 0.34, 0.39]),
  flurry: still([[0, 'attack'], [0.1, 'attack'], [0.25, 'attack']], [0.46, 0.51, 0.55, 0.6, 0.64, 0.68, 0.72, 0.76]),
  pierce: still([[0, 'attack'], [0.1, 'attack'], [0.25, 'attack'], [0.5, 'attack']], [0.8, 0.88, 0.94, 0.97, 1.0, 1.04, 1.1, 1.2, 1.35, 1.6]),
  // with --class=sage
  mote: still([[0, 'attack']], [0.08, 0.13, 0.17, 0.22, 0.4]),
  glint: still([[0, 'attack'], [0.1, 'attack']], [0.3, 0.36, 0.4, 0.45, 0.6]),
  gleam: still([[0, 'attack'], [0.1, 'attack'], [0.3, 'attack']], [0.6, 0.68, 0.74, 0.8, 0.9]),
  flare: still([[0, 'flare']], [0.12, 0.2, 0.25, 0.32, 0.55]),
  lightstep: still([[0, 'lightstep']], [0.08, 0.14, 0.22, 0.32, 0.5]),
  beam: still([[0, 'beam']], [0.12, 0.24, 0.45, 0.7, 0.9]),
  haven: still([[0, 'haven']], [0.07, 0.15, 0.4, 0.7, 0.9]),
  beacon: still([[0, 'beacon']], [0.14, 0.24, 0.32, 0.45, 0.7]),
  runslash: [0.18, 0.26, 0.3, 0.34, 0.42, 0.5].map((x) => ({ run: 1 + x, acts: [[1, 'attack']] })),
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const cell = +(flags.cell ?? 360), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${flags.class ? `&class=${flags.class}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
await page.evaluate(() => window.fun.hero.forms.fill({ earned: 1e9 })); // knows every ability
if ('studio' in flags) await page.evaluate(() => { // bare floor, for judging poses quickly
  const { scene, hero, THREE } = window.fun;
  for (const o of scene.children) if (!o.isLight && o !== hero.root && o.children !== undefined && !o.isDirectionalLight) o.visible = !!o.target || o === hero.root;
  const f = new THREE.Mesh(new THREE.CircleGeometry(30, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b5f66, roughness: 0.95 }));
  f.position.y = 0.08; f.receiveShadow = true; scene.add(f);
});
const tag = [flags.wear?.replaceAll(',', '+'), flags.blade].filter(Boolean).map((s) => `-${s}`).join('');
for (const look of flags.wear?.split(',') ?? []) await page.evaluate((l) => window.fun.hero.worn.wear({ cloak: 'cloak', mail: 'mail' }[l.split('-')[0]] ?? 'charm', l), look);
if (flags.blade) await page.evaluate(async (id) => { // held and fought with, at the speed its kind has
  const { hero } = window.fun, kind = id.split('-')[0], { loadBlades } = await import('/src/items/art.ts'), { KINDS } = await import('/src/loot/items.ts'), kit = await loadBlades();
  hero.outfit.blade(kit.geo[id], kit.mat);
  hero.wield(kind);
  hero.stats.set('gear.blade', KINDS[kind].fixed);
}, flags.blade);
for (const n of names.length ? names : Object.keys(SETS)) {
  const t0 = Date.now();
  const data = await page.evaluate(({ set, base, cell }) => {
    const cols = Math.min(5, set.length), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = cols * cell; c.height = Math.ceil(set.length / cols) * cell;
    set.forEach((o, i) => { window.fun.shot({ ...base, ...o }); g.drawImage(document.querySelector('#view'), (i % cols) * cell, Math.floor(i / cols) * cell, cell, cell); });
    return c.toDataURL('image/jpeg', 0.9);
  }, { set: SETS[n], cell, base: { x: -7, z: 2, h: +(flags.h ?? 0.9), zoom: +(flags.zoom ?? 0.22), ...(flags.low ? { low: +flags.low } : {}) } });
  writeFileSync(`${out}/moves-${n}${tag}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(n, `${Date.now() - t0} ms`);
}
await browser.close();
