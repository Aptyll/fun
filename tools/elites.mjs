// Fights one elite with a chosen power and photographs it, to judge how the power looks and reads. Saved to shots/elites/<kind>-<power>-<n>.jpg.
// Usage: node tools/elites.mjs [--map=autumn] [--at=-17,5] [--hero=stand|fight] [--with=2] [--from=0] [--to=6] [--every=1] [--zoom=0.6] [--size=960x540] [--fall] kind:power ...
//   --with: how many ordinary ones stand by. --fall: beats it at the start, to see what it leaves.   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), out = flags.out ?? 'shots/elites';
const [width, height] = (flags.size ?? '960x540').split('x').map(Number), [x, z] = (flags.at ?? '-17,5').split(',').map(Number), from = +(flags.from ?? 0), to = +(flags.to ?? 6), every = +(flags.every ?? 1);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.stack));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&soft${flags.map ? `&map=${flags.map}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
let start = 20;
for (const pair of args.filter((a) => !a.startsWith('--'))) {
  const [kind, power] = pair.split(':');
  start = await page.evaluate(({ kind, power, x, z, n, mode, t0, fall }) => {
    const { hero, enemies, fight, warnings, combat, U, THREE } = window.fun, want = new THREE.Vector3(), none = new THREE.Vector3();
    for (const e of [...enemies.standing]) fight.remove(e);
    enemies.clear();
    warnings.clear();
    hero.place(x, z, -1.6);
    hero.health.heal(1e9);
    const foe = enemies.spawn(kind, x - 3.4, z - 1, { level: 1, elite: true, power }, true);
    for (let i = 0; i < n; i++) enemies.spawn(kind, x - 2 + i * 3.5, z - 3.5 - i, { level: 1, elite: false }, true).rouse(0.1);
    foe.rouse(0, true);
    let t = t0, ready = 0;
    window.taken = {};
    if (!window.heard) { window.heard = true; fight.on('hit', (h) => { if (h.target === hero) window.taken[h.kind] = Math.round((window.taken[h.kind] ?? 0) + h.lost); }); }
    window.play = (seconds) => {
      for (let i = Math.round(seconds * 60); i > 0; i--) {
        const dt = fight.pace(1 / 60);
        t += dt;
        want.copy(none);
        if (mode === 'fight' && !foe.health.dead) { want.subVectors(foe.pos, hero.pos).setY(0); if (want.length() < foe.radius + 1.6) { if (t > ready) { ready = t + 0.35; hero.act('attack', Math.atan2(want.x, want.z)); } want.set(0, 0, 0); } else want.normalize(); }
        U.uTime.value = t;
        warnings.update(t); combat.update(dt, t); hero.update(dt, t, want); enemies.update(dt, t);
        if (hero.health.ratio < 0.3) hero.health.heal(1e9);
      }
      return t;
    };
    if (fall) { window.play(1.5); fight.strike(foe, { from: hero, damage: 1e6, kind: 'test', power: 1.5, push: 3 }); }
    return t;
  }, { kind, power, x, z, n: +(flags.with ?? 0), mode: flags.hero ?? 'stand', t0: start, fall: 'fall' in flags });
  await page.evaluate((s) => window.play(s), from);
  for (let s = from, n = 0; s <= to + 1e-6; s += every, n++) {
    const data = await page.evaluate(({ every, first, zoom }) => {
      const t = window.play(first ? 1 / 60 : every), { hero } = window.fun;
      window.fun.frame(hero.pos.x, hero.pos.z, zoom, t);
      return document.querySelector('#view').toDataURL('image/jpeg', 0.92);
    }, { every, first: n === 0, zoom: +(flags.zoom ?? 0.6) });
    writeFileSync(`${out}/${kind}-${power}-${n}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  }
  start += 100;
  console.log(pair, JSON.stringify(await page.evaluate(() => window.taken)));
}
await browser.close();
