// Plays the quests of the later maps on foot, checks every step and takes pictures (shots/quest-<map>-*.jpg).
// Usage: node tools/quests.mjs [bellfrost moonwater reach glasswood] [--size=1280x720] [--out=shots] [--url=http://localhost:5173/]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let page, failed = 0, map = '';
const ok = (what, good, got = '') => { if (!good) failed++; console.log(good ? 'ok  ' : 'FAIL', `${map}: ${what}`, good ? '' : JSON.stringify(got)); };

const load = async () => {
  await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&map=${map}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
  await page.evaluate(async () => {
    const { fun } = window;
    fun.enemies.clear(); // the real enemies would stop a scripted walk
    await fun.quests.everyone();
    const draw = fun.pipe.render.bind(fun.pipe);
    window.clock ??= 12;
    let on = false;
    fun.pipe.render = (...a) => { if (on) draw(...a); };
    /** Walks towards (x, z) for up to `s` seconds, or just waits. Only the last frame is drawn, and only if asked. */
    window.go = (s, x, z, { stop = 0.4, zoom = 1, show = false, act } = {}) => {
      for (let i = 0, n = Math.ceil(s * 30); i < n; i++) {
        const dx = (x ?? fun.hero.pos.x) - fun.hero.pos.x, dz = (z ?? fun.hero.pos.z) - fun.hero.pos.z, d = Math.hypot(dx, dz);
        if (x !== undefined && d <= stop && !show) return true;
        on = show && i === n - 1;
        fun.step(1 / 30, (window.clock += 1 / 30), d > stop ? [dx / d, dz / d] : [0, 0], i === 0 ? act : undefined, zoom);
      }
      return x === undefined || Math.hypot(x - fun.hero.pos.x, z - fun.hero.pos.z) <= stop;
    };
  });
};
const go = (...a) => page.evaluate((a) => window.go(...a), a);
/** Walks through points and complains when one cannot be reached. */
const walk = async (...pts) => { for (const [x, z, stop = 0.5] of pts) if (!(await go(14, x, z, { stop }))) ok(`can walk to ${x.toFixed(1)}, ${z.toFixed(1)}`, false, await at()); };
const at = () => page.evaluate(() => { const { x, z } = window.fun.hero.pos; return [+x.toFixed(1), +z.toFixed(1)]; });
const bubble = () => page.evaluate(() => { const b = document.querySelector('#talk'); return b.classList.contains('on') ? b.textContent : ''; });
const quest = (id) => page.evaluate((id) => ({ ...window.fun.quests.log.of(id) }), id);
const stats = () => page.evaluate(() => ({ ...window.fun.hero.stats.now, now: window.fun.hero.health.current }));
const picture = async (n, zoom = 1, wait = 0.04) => { await go(wait, undefined, undefined, { zoom, show: true }); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/quest-${map}-${n}.jpg`, quality: 92, type: 'jpeg' }); };
/** Zooms in or out for the next picture without anything else happening. */
const press = async () => { await page.keyboard.press('t'); await go(0.04); };
/** Presses T until nobody speaks; returns what was said. */
const listen = async () => { const said = []; for (let i = 0; i < 12; i++) { await press(); const b = await bubble(); if (!(await page.evaluate(() => !!window.fun.quests.talk.with))) break; said.push(b); } return said; };
const person = () => page.evaluate(() => { const p = window.fun.quests.errands[0].folk[0].pos; return [p.x, p.z]; });

const PLAYS = {
  async bellfrost() {
    await go(0.5);
    const [ax, az] = await person();
    await walk([-20, 1.0], [ax - 0.6, az + 2.2]);
    await press();
    await go(0.3); await picture('1-asked', 0.7);
    const said = [await bubble(), ...await listen()];
    ok('the bell-ringer asks', said.length === 3 && (await quest('bell')).step === 1, [said, await quest('bell')]);
    await walk([-9.8, 1.2], [10, 0.8], [20, -2.4], [25.8, -1.9, 0.3]);
    await go(0.3);
    ok('the bell offers itself', (await bubble()).includes('Strike the bell'), await bubble());
    await picture('2-frozen');
    for (let i = 0; i < 3; i++) { await press(); await go(i < 2 ? 1.4 : 0.9); if (i === 1) await picture('3-ice', 0.8); }
    ok('three blows free it and it rings', (await quest('bell')).step === 2, await quest('bell'));
    await picture('4-ring', 1.35);
    let rings = 0;
    for (let i = 0; i < 60 && (await quest('bell')).step === 2; i++) { if (/Ring it again/.test(await bubble())) { await press(); rings++; } await go(1); if (i === 9) await picture('5-walking', 1.2); if (i === 16) await picture('6-arriving', 1.1); }
    ok('all of the lost reach the bell', (await quest('bell')).step === 3, [await quest('bell'), rings]);
    console.log('    rings needed', rings);
    await go(1.5); await picture('7-together', 0.9);
    await walk([26.4, -1.2], [22, -1.4], [15, -0.4], [10, 0.8]);
    await go(2.5); await picture('8-procession', 1.1);
    await walk([-9.8, 1.2], [ax - 0.6, az + 2.2]);
    await go(3);
    const before = (await stats()).armour, told = await listen();
    ok('the thanks and the reward', (await quest('bell')).step === 4 && (await stats()).armour === before + 10 && /armour/.test(told.at(-1) ?? ''), [told, await quest('bell')]);
    await go(6); await picture('9-home', 0.9);
    await load(); await go(0.5);
    ok('it is all still there next time', (await quest('bell')).step === 4 && (await stats()).armour === before + 10, await quest('bell'));
  },
  async moonwater() {
    const at = (u, v) => [u * Math.cos(0.3) + v * Math.sin(0.3), -u * Math.sin(0.3) + v * Math.cos(0.3)];
    await go(0.5);
    const [hx, hz] = await person();
    await walk(at(0, 0), at(-9, 0.2), [hx + 1.6, hz + 0.8]);
    await press(); await go(0.3); await picture('1-asked', 0.75);
    const said = [await bubble(), ...await listen()];
    ok('the gardener asks', said.length === 3 && (await quest('water')).step === 1, [said, await quest('water')]);
    await walk(at(-7.6, -0.9)); await go(0.2);
    ok('the lily gate offers itself', (await bubble()).includes('Turn the wheel'), await bubble());
    await press(); await go(1.0); await picture('2-wrong', 0.8); await go(1);
    ok('the wrong gate shuts again', (await quest('water')).found.length === 0 && (await bubble()).includes('Lowest first'), [await quest('water'), await bubble()]);
    await walk(at(-9, 1.5), at(-9, 5), at(-9, 10.8), at(-12, 13.6), at(-16.4, 13.9)); await go(0.2); await picture('3-lowest', 0.8);
    await press(); await go(3.1); await picture('4-open', 0.9);
    ok('the lowest gate opens', (await quest('water')).found.length === 1, await quest('water'));
    await walk(at(-12, 13.6), at(-9, 10.8), at(-9, 5), at(-9, 1), at(-16.6, -1.2)); await go(0.2); await picture('5-canal', 0.8);
    await press(); await go(3.1); await picture('6-canal-open', 0.9);
    ok('the canal gate opens', (await quest('water')).found.length === 2, await quest('water'));
    await walk(at(-7.6, -0.9)); await go(0.2); await press(); await go(3.1); await picture('7-lilies', 0.9);
    ok('the last gate opens', (await quest('water')).step === 2, await quest('water'));
    await walk([hx + 1.6, hz + 0.8]);
    const before = (await stats()).healthOnKill ?? 0, told = await listen();
    ok('the thanks and the reward', (await quest('water')).step === 3 && (await stats()).healthOnKill === before + 3, [told, await quest('water'), await stats()]);
    await load(); await go(0.5);
    ok('it is all still there next time', (await quest('water')).step === 3 && (await stats()).healthOnKill === before + 3, await quest('water'));
    await walk(at(0, 0), at(-9, 0.2)); await picture('8-later', 1.3);
  },
};
for (map of only.length ? only : Object.keys(PLAYS)) {
  page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 800)); });
  page.on('pageerror', (e) => { failed++; console.log('[pageerror]', e.message); });
  await load();
  await PLAYS[map]();
  await page.close();
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
