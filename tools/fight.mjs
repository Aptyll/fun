// Plays fights with a simple scripted hero and photographs moments of them, to check enemies without a graphics card.
// Usage: node tools/fight.mjs [--map=autumn] [--at=x,z] [--hero=stand|fight|dodge] [--from=0] [--to=6] [--every=0.5] [--zoom=0.5] [--size=960x540] [--out=shots/fight] [--stats]
// --stats draws nothing and prints how the fight went instead.   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [width, height] = (flags.size ?? '960x540').split('x').map(Number), out = flags.out ?? 'shots/fight', stats = 'stats' in flags;
const [x, z] = (flags.at ?? '-9,3').split(',').map(Number), from = +(flags.from ?? 0), to = +(flags.to ?? 6), every = +(flags.every ?? 0.5);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.stack));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${flags.map ? `&map=${flags.map}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
await page.evaluate(({ x, z, mode }) => {
  const { fun } = window, { hero, enemies, fight, warnings, combat, U, THREE } = fun, log = { beaten: [], taken: {}, falls: 0, evades: 0 };
  hero.place(x, z, -1.6);
  let t = 20, ready = 0;
  fight.on('death', (h) => { if (h.target === hero) log.falls++; else log.beaten.push(`${h.target.kind}@${(t - 20).toFixed(1)}`); });
  fight.on('hit', (h) => { if (h.target === hero) log.taken[h.kind] = Math.round((log.taken[h.kind] ?? 0) + h.lost); });
  fight.on('evade', () => log.evades++);
  const want = new THREE.Vector3();
  window.play = (seconds) => {
    for (let n = Math.round(seconds * 60); n > 0; n--) {
      const dt = fight.pace(1 / 60);
      t += dt;
      want.set(0, 0, 0);
      const foes = fight.within('enemy', hero.pos, 9).filter((e) => mode === 'fight' || e.hunting), foe = foes[0];
      if (foe && mode !== 'stand') {
        const danger = mode === 'dodge' && enemies.all.some((e) => e.warning?.progress > 0.72 && e.warning.covers(hero.pos, 0.3) || e.ring?.covers(hero.pos, 0.6) || (e.state === 'sweep' && Math.abs(Math.sin(Math.atan2(hero.pos.x - e.pos.x, hero.pos.z - e.pos.z) - e.aim)) * hero.pos.distanceTo(e.pos) < 1.1));
        want.subVectors(foe.pos, hero.pos).setY(0);
        const d = want.length() - foe.radius;
        want.normalize();
        if (danger && t > ready) { want.set(want.z, 0, -want.x); hero.vel.copy(want).multiplyScalar(3); hero.act('roll'); ready = t + 0.9; }
        else if (d < 1.7) { if (Math.abs(Math.atan2(Math.sin(Math.atan2(want.x, want.z) - hero.heading), Math.cos(Math.atan2(want.x, want.z) - hero.heading))) < 0.7) { want.set(0, 0, 0); if (t > ready) { hero.act('attack'); ready = t + 0.3; } } else want.multiplyScalar(0.3); }
      }
      U.uTime.value = t;
      warnings.update(t); combat.update(dt, t);
      hero.update(dt, t, want);
      enemies.update(dt, t);
    }
    return t;
  };
  window.report = () => ({ ...log, health: Math.round(hero.health.current), heat: enemies.heat, left: enemies.standing.length });
}, { x, z, mode: flags.hero ?? 'fight' });
if (stats) {
  const t0 = Date.now();
  await page.evaluate((s) => window.play(s), to);
  console.log(JSON.stringify(await page.evaluate(() => window.report())), `${((Date.now() - t0) / to / 60).toFixed(2)} ms per frame of game logic`);
} else {
  await page.evaluate((s) => window.play(s), from);
  for (let s = from, n = 0; s <= to + 1e-6; s += every, n++) {
    const data = await page.evaluate(({ every, first, zoom }) => {
      const t = window.play(first ? 1 / 60 : every), { hero } = window.fun;
      window.fun.frame(hero.pos.x, hero.pos.z, zoom, t);
      return document.querySelector('#view').toDataURL('image/jpeg', 0.92);
    }, { every, first: n === 0, zoom: +(flags.zoom ?? 0.5) });
    writeFileSync(`${out}/${String(n).padStart(3, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log(JSON.stringify(await page.evaluate(() => window.report())));
}
await browser.close();
