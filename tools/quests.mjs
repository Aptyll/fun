// Plays the quests of the later maps on foot, checks every step and takes pictures (shots/quest-<map>-*.jpg).
// Usage: node tools/quests.mjs [bellfrost moonwater reach glasswood] [--size=1280x720] [--scale=2] [--pictures=4-ring,9-home] [--out=shots] [--url=http://localhost:5173/]   (needs playwright and a running `npm run dev`)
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
const picture = async (n, zoom = 1, wait = 0.04) => { if (flags.pictures && !flags.pictures.split(',').includes(n)) return; await go(wait, undefined, undefined, { zoom, show: true }); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/quest-${map}-${n}.jpg`, quality: 92, type: 'jpeg' }); };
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
    await walk([-20, 1.0], [ax - 0.6, az + 2.2]);
    await press(); await go(0.3);
    const first = await bubble(), hint = [first, ...await listen()];
    ok('the bell-ringer tells of the sheep', hint.length === 2 && /sheep/.test(hint[0]) && /waiting/.test(hint[1]), hint);
    await press(); await press(); await go(0.3); await picture('10-sheep', 0.7);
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
  async reach() {
    await go(0.5);
    const [tx, tz] = await person();
    await walk([-2.6, 3.2], [-8, 6.2], [-13.6, 4.4], [tx + 0.6, tz + 1.9]);
    await press(); await go(0.3); await picture('1-asked', 0.9);
    const said = [await bubble(), ...await listen()];
    ok('the little captain asks', said.length === 3 && (await quest('ship')).step === 1, [said, await quest('ship')]);
    await walk([-20, 3.8], [-27.4, 4.4], [-33, 1.2]); await go(1); await picture('2-footprints', 0.8);
    await walk([-41.4, -3.6], [-44.6, -11.4], [-44, -13.2]); await go(0.2); await picture('3-fan', 0.8);
    ok('the fan offers itself', (await bubble()).includes('Lift the fan'), await bubble());
    await press(); await go(0.5);
    const slow = (await stats()).moveSpeed;
    await go(0.6, undefined, undefined, { act: 'attack' });
    ok('swinging lets go of it', (await stats()).moveSpeed > slow && (await bubble()).includes('Lift the fan'), [slow, await stats(), await bubble()]);
    await press();
    await walk([-44.6, -11.4], [-41.4, -3.6]); await picture('4-carried', 0.8);
    await walk([-33, 1.2], [-27.4, 4.8]); await go(0.4);
    ok('it goes onto the launch', (await quest('ship')).found.length === 1, [await quest('ship'), await at()]);
    await walk([-29.6, 5.4], [-32.6, 8.6], [-33.8, 10]); await go(0.2); await picture('5-sail', 0.8);
    await press(); await walk([-32.6, 8.6]); await picture('6-sail-carried', 0.8); await walk([-28.6, 7.6]); await go(0.4);
    ok('the launch is whole', (await quest('ship')).step === 2, await quest('ship'));
    await walk([-26, 5], [-22.6, 5.4]); await go(0.3); await picture('7-ready', 0.8);
    ok('it asks for a flame', (await bubble()).includes('Give your flame'), await bubble());
    await press(); await go(1.2); await picture('8-giving', 0.8);
    await go(0.8);
    const left = (await stats()).now, full = await page.evaluate(() => window.fun.hero.health.max);
    ok('it costs most of the hero\'s flame, never all', left > 0 && left < full * 0.2, [left, full]);
    await go(1.9); await picture('9a-rising', 1.1); await go(1.8); await picture('9b-away', 1.4); await go(11.6); await picture('9c-home', 1.1);
    await go(8); await picture('9d-landed', 0.9);
    await walk([-20, 4.6], [tx + 0.6, tz + 1.9]); await go(1); await picture('9e-together', 0.9);
    const before = (await stats()).moveSpeed, told = await listen();
    ok('the thanks and the reward', (await quest('ship')).step === 4 && (await stats()).moveSpeed > before, [told, await quest('ship')]);
    await load(); await go(0.5);
    ok('it is all still there next time', (await quest('ship')).step === 4 && (await stats()).moveSpeed > before, await quest('ship'));
  },
  async glasswood() {
    await go(0.5);
    const [ux, uz] = await person();
    await walk([ux + 1.4, uz + 1.2]);
    await press(); await go(0.3); await picture('1-asked', 0.9);
    const said = [await bubble(), ...await listen()];
    ok('the old glassblower asks', said.length === 3 && (await quest('glass')).step === 1, [said, await quest('glass')]);
    const turn = async (n, name) => { for (let i = 0; i < 8 && !(await quest('glass')).found.includes(n); i++) { ok('a glass offers itself', (await bubble()).includes('Turn the glass'), await bubble()); await press(); await go(0.6); if (i === 0) await picture(name + '-turning', 1); } await picture(name + '-true', 1.1); };
    await walk([0.5, 1.6], [-2.2, 1.6], [-4.2, 2.6]); await go(0.2); await turn(0, '2-first');
    await walk([-6.4, 2.9], [-14.6, 0.6], [-16.8, 1.6]); await go(0.2); await turn(1, '3-second');
    await walk([-19.5, 3.4], [-24.4, 4.8]); await go(0.2); await turn(2, '4-third');
    ok('the light goes through', (await quest('glass')).step === 2, await quest('glass'));
    await go(1); await picture('5-through', 1.5);
    await walk([-19.5, 3.4], [-14.6, 0.6], [-6.4, 2.9], [-2.2, 1.6], [0.5, 1.8], [ux + 1.2, uz - 1.4]);
    const before = (await stats()).damage, told = await listen();
    ok('the thanks and the reward', (await quest('glass')).step === 3 && (await stats()).damage > before * 1.1, [told, await quest('glass')]);
    await load(); await go(0.5);
    ok('it is all still there next time', (await quest('glass')).step === 3 && (await stats()).damage > before * 1.1, await quest('glass'));
  },
};
for (map of only.length ? only : Object.keys(PLAYS)) {
  page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +(flags.scale ?? 1) });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 800)); });
  page.on('pageerror', (e) => { failed++; console.log('[pageerror]', e.message); });
  await load();
  await PLAYS[map]();
  await page.close();
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
