// Plays "Light the road" from start to finish and checks every step, with pictures in shots/quest-*.jpg.
// Usage: node tools/quest.mjs [--size=1280x720] [--out=shots]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
let failed = 0;
const ok = (what, good, got = '') => { if (!good) failed++; console.log(good ? 'ok  ' : 'FAIL', what, good ? '' : got); };
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 800)); });
page.on('pageerror', (e) => { failed++; console.log('[pageerror]', e.message); });

const load = async () => {
  await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
  await page.evaluate(async () => {
    const { fun } = window; // the real enemies would stop a scripted walk; one is put back below
    fun.enemies.clear();
    await fun.quests.everyone();
    const draw = fun.pipe.render.bind(fun.pipe);
    let clock = 12, on = false;
    fun.pipe.render = (...a) => { if (on) draw(...a); };
    /** Walks towards (x, z) for up to `s` seconds, or just waits. Only the last frame is drawn, and only if asked. */
    window.go = (s, x, z, { stop = 0.4, zoom = 1, show = false } = {}) => {
      for (let i = 0, n = Math.ceil(s * 30); i < n; i++) {
        const dx = (x ?? fun.hero.pos.x) - fun.hero.pos.x, dz = (z ?? fun.hero.pos.z) - fun.hero.pos.z, d = Math.hypot(dx, dz);
        on = show && i === n - 1;
        fun.step(1 / 30, (clock += 1 / 30), d > stop ? [dx / d, dz / d] : [0, 0], undefined, zoom);
      }
    };
  });
};
const go = (...a) => page.evaluate((a) => window.go(...a), a);
const bubble = () => page.evaluate(() => { const b = document.querySelector('#talk'); return b.classList.contains('on') ? b.textContent : ''; });
const state = () => page.evaluate(() => ({ ...window.fun.quests.log.of('road'), lit: window.fun.world.lit.map((l) => +l.value.toFixed(2)), flame: window.fun.world.flame.map((l) => +l.value.toFixed(2)), max: window.fun.hero.health.max }));
const picture = async (n, zoom = 1) => { await go(0.7, undefined, undefined, { zoom, show: false }); await go(0.04, undefined, undefined, { zoom, show: true }); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/quest-${n}.jpg`, quality: 92, type: 'jpeg' }); };
/** Presses T until nobody speaks; returns what was said. */
const listen = async () => { const said = []; for (let i = 0; i < 12; i++) { await page.keyboard.press('t'); await go(0.04); const b = await bubble(); if (!(await page.evaluate(() => !!window.fun.quests.talk.with))) break; said.push(b); } return said; };

await load();
await go(0.5);
ok('unlit lamps keep the road warm, with no flame in the glass', (await state()).lit.every((v) => v > 0.9 && v < 1.1) && (await state()).flame.slice(0, -1).every((v) => v < 0.1), JSON.stringify(await state()));
ok('Barnaby shows he has news', (await bubble()) === '…', await bubble());
await picture('1-start');
await go(3, -3.2, -0.6, { stop: 0.2 });
ok('his name shows up close', (await bubble()).includes('Barnaby'), await bubble());
await page.keyboard.press('t');
await go(0.5);
await picture('2-talk', 0.6);
const asked = await listen();
ok('he asks for help', asked.length === 3 && (await state()).step === 1, JSON.stringify([asked, await state()]));
await go(3, -9.4, 5.0);
await picture('3-kindling', 0.6);
await go(2);
ok('the first lamp catches', (await state()).found.length === 1, JSON.stringify(await state()));
await go(1.2, -13, 4.4);
await picture('4-guide', 0.8);

// an enemy beside the second lamp keeps it dark
await page.evaluate(() => {
  const { fun } = window, { THREE, hero, fight } = fun;
  window.foe = { side: 'enemy', kind: 'test', pos: new THREE.Vector3(-24, 0, 1), radius: 0.4, height: 1, health: new hero.health.constructor(10), surface: 'leaf', weight: 1 };
  fight.add(window.foe);
});
await go(4, -20.6, 3.6);
await go(3);
ok('no lamp catches beside an enemy', (await state()).found.length === 1, JSON.stringify(await state()));
await page.evaluate(() => { const { fight, hero } = window.fun; fight.strike(window.foe, { from: hero, damage: 99, kind: 'test' }); fight.remove(window.foe); });
await go(2);
ok('it catches once the enemy is beaten', (await state()).found.length === 2, JSON.stringify(await state()));

await load(); // leave halfway and come back
ok('progress survives a reload', (await state()).found.length === 2 && (await state()).step === 1, JSON.stringify(await state()));
await go(12, -24, 5.2);
await go(3, -28.4, 8.4);
await go(1.5);
await go(4, -34, 2);
await go(3, -38.2, -2.6);
await go(2);
ok('all four lamps burn', (await state()).lit.slice(0, 4).every((v) => v > 1.3) && (await state()).flame.slice(0, 4).every((v) => v === 1), JSON.stringify([await state(), await page.evaluate(() => window.fun.hero.pos)]));
await picture('5-last-lamp');
await go(4, -34, 2);
await go(10, -9, 3.2);
await go(3, -3.4, -0.4, { stop: 0.2 });
const told = await listen();
ok('he tells of Maren and asks for a light', told.length === 3, JSON.stringify(told));
await go(0.7);
await picture('6-sharing', 0.6);
await go(1.5);
ok('the reward is given', (await state()).max === 120 && (await state()).step === 2 && /grows by 20/.test(await bubble()), JSON.stringify([await state(), await bubble()]));
await picture('7-thanks', 0.6);
await listen();
ok('nothing new to say afterwards', !(await page.evaluate(() => window.go(1, 0, 0))) && (await bubble()) !== '…', await bubble());
await load();
ok('the reward is still there next time', (await state()).max === 120 && (await state()).lit.slice(0, -1).every((v) => v > 1.5) && (await state()).flame.every((v) => v === 1), JSON.stringify(await state()));
await page.evaluate(() => window.fun.travel('bellfrost'));
await go(0.3);
ok('the next map runs without him', (await bubble()) === '' && (await state()).max === 120);
await page.evaluate(() => window.fun.travel('autumn').then(() => window.fun.quests.everyone()));
await go(0.3);
ok('travelling away and back keeps one Barnaby', (await page.evaluate(() => { let n = 0; window.fun.scene.traverse((o) => { if (o.userData.folk) n++; }); return n; })) === 1);
await browser.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
