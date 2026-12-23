// Plays a storm of falling stars with a simple player and saves pictures of chosen seconds to shots/storm/<map>-<second>.jpg.
// Usage: node tools/storm.mjs [--map=autumn] [--x=0 --z=0] [--at=6,12,20] [--size=1280x720] [--zoom=1.1] [--time=golden] [--stand=1] [--calm=1] [--film=14,20]   (needs playwright and a running `npm run dev`)
// The player dodges whatever is about to land on them and fetches starlight; --stand=1 leaves them standing. It prints how the storm went.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url), { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number), map = flags.map ?? 'autumn', at = (flags.at ?? '6,12,18,22,40,60,70,71.1,75').split(',').map(Number);
mkdirSync('shots/storm', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1800)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&map=${map}${flags.time ? `&time=${flags.time}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
await page.evaluate(({ flags }) => {
  const { fun } = window, { hero, events, enemies, warnings, combat, fight, world, THREE } = fun, stars = events.all.find((e) => e.id === 'stars');
  let s = +(flags.seed ?? 7);
  events.ctx.rng = Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  if (flags.calm) fun.set('calm', true);
  hero.place(+(flags.x ?? world.map.spawn.x), +(flags.z ?? world.map.spawn.z), 1);
  const P = (window.P = { t: 100, hurt: 0, shown: [], blows: 0, best: hero.health.max, landed: 0 });
  fight.on('hit', (h) => { if (h.target === hero) { P.hurt += h.lost; P.blows++; } });
  const begun = events.begin('stars');
  if (!begun) console.error('No room for a storm here');
  const dt = 1 / 60, move = new THREE.Vector3();
  P.run = (until, draw) => {
    while (events.now && stars.age < until) {
      const goals = stars.goals(), me = hero.pos, far = (g) => Math.hypot(g.at.x - me.x, g.at.z - me.z);
      move.set(0, 0, 0);
      if (!flags.stand) {
        const bad = goals.filter((g) => g.kind === 'avoid' && far(g) < g.radius + 1.1).sort((a, b) => far(a) - far(b));
        if (bad.length) { for (const g of bad) move.add(new THREE.Vector3(me.x - g.at.x, 0, me.z - g.at.z).normalize()); if (move.lengthSq() < 0.05) move.set(1, 0, 0); }
        else { const p = goals.filter((g) => g.kind === 'gather').sort((a, b) => far(a) - far(b))[0]; if (p) move.set(p.at.x - me.x, 0, p.at.z - me.z); }
        if (move.lengthSq() > 1) move.normalize();
      }
      P.t += dt;
      fun.U.uTime.value = P.t;
      hero.update(dt, P.t, move); enemies.update(dt, P.t); events.update(dt, false); warnings.update(P.t); combat.update(dt, P.t); fun.loot.update(dt, P.t); world.sky.advance(dt);
      if (hero.health.ratio < 0.3) hero.health.current = hero.health.max; // it is the picture that counts here
    }
    fun.frame(hero.pos.x + (+(flags.fx ?? 0)), hero.pos.z + (+(flags.fz ?? 0)), +(flags.zoom ?? 1.1), P.t);
    return { age: stars.age, gathered: stars.gathered, hurt: Math.round((P.hurt / hero.health.max) * 100), blows: P.blows, on: !!events.now };
  };
}, { flags });
if (flags.film) { // --film=14,20 writes every 1/24 s between those seconds to shots/storm/film/, for ffmpeg
  mkdirSync('shots/storm/film', { recursive: true });
  const [from, to] = flags.film.split(',').map(Number);
  for (let i = Math.round(from * 24); i < to * 24; i++) {
    const data = await page.evaluate((s) => { window.P.run(s); return document.querySelector('#view').toDataURL('image/jpeg', 0.92); }, i / 24);
    writeFileSync(`shots/storm/film/${String(i).padStart(5, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  }
} else for (const s of at) {
  const r = await page.evaluate((s) => window.P.run(s), s), data = await page.evaluate(() => document.querySelector('#view').toDataURL('image/jpeg', 0.92));
  writeFileSync(`shots/storm/${map}-${s}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`${s} s: ${r.gathered} gathered, ${r.blows} blows for ${r.hurt}% of full health${r.on ? '' : ', over'}`);
}
await browser.close();
