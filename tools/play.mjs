// Plays the first hour as a new player does: from the title, with real key presses and an ordinary clock, to the lit lamp of Hearthwick and the next step.
// The checks in tools/checks call the game's own functions, so they cannot see a key that does two things at once or a gate that a running hero slips through. This can.
// Usage: npm run build && node tools/play.mjs   (about 4 minutes; stops with an error at the first thing that goes wrong)
// Nothing is drawn and enemies are helped to fall, so it says nothing about looks or difficulty.
import { builtGame, openBrowser } from './lib/game.mjs';
import { blind } from './visits.mjs';

const game = await builtGame(), browser = await openBrowser(), context = await browser.newContext({ viewport: { width: 960, height: 540 } });
await context.addInitScript(blind);
const page = await context.newPage(), errors = [], began = Date.now();
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => errors.push(e.message));

const wait = (ms) => page.waitForTimeout(ms);
const until = (what, test, arg, timeout = 120000) => page.waitForFunction(test, arg, { timeout }).catch(async () => { throw new Error(`${what}. ${JSON.stringify(await now())}`); });
const now = () => page.evaluate(() => {
  const { hero, quests, stage } = window.fun ?? {};
  return hero && { map: places.world.map.id, x: +hero.pos.x.toFixed(1), z: +hero.pos.z.toFixed(1), level: hero.forms.level, scene: stage.on, guide: quests?.goal?.aim, words: document.querySelector('#talk.on')?.textContent };
});
const done = async (what) => { if (errors.length) throw new Error(`After "${what}" the game reported: ${errors[0]}`); console.log(`${((Date.now() - began) / 1000).toFixed(0).padStart(4)} s  ${what.padEnd(34)} ${JSON.stringify(await now())}`); };
const started = () => until('The game did not start', () => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'));
const control = (what) => until(what, () => !fun.stage.on && !fun.input.paused);

const down = new Set();
/** Holds exactly these keys. */
const hold = async (...keys) => {
  for (const k of [...down]) if (!keys.includes(k)) { await page.keyboard.up(k); down.delete(k); }
  for (const k of keys) if (!down.has(k)) { await page.keyboard.down(k); down.add(k); }
};
/** Walks to within `near` metres, and around what stands in the way. Enemies close by take a blow at each step. */
async function walk(x, z, near = 1.6, seconds = 60) {
  const end = Date.now() + seconds * 1000;
  let best = Infinity, since = 0, aside = 0;
  for (;;) {
    const at = await page.evaluate(() => {
      const { hero, fight } = fun;
      for (const f of [...fight.fighters]) if (f.side === 'enemy' && !f.health.dead && f.pos.distanceTo(hero.pos) < 7) fight.strike(f, { from: hero, damage: 60, kind: 'test' });
      hero.health.current = hero.health.max;
      return [hero.pos.x, hero.pos.z, fun.stage.on];
    });
    const dx = x - at[0], dz = z - at[1], d = Math.hypot(dx, dz);
    if (d < near || at[2]) break;
    if (Date.now() > end) { await hold(); throw new Error(`Could not walk to ${x}, ${z}: ${JSON.stringify(await now())}`); }
    if (d < best - 0.1) { best = d; since = 0; } else if (++since > 12) { aside = 8; since = 0; best = d; }
    const [a, b] = aside-- > 0 ? [-dz, dx] : [dx, dz], keys = [];
    if (Math.abs(a) > d * 0.35) keys.push(a > 0 ? 'KeyD' : 'KeyA');
    if (Math.abs(b) > d * 0.35) keys.push(b > 0 ? 'KeyS' : 'KeyW');
    await hold(...keys);
    await wait(90);
  }
  await hold();
}
/** Goes up to someone and taps the talk key until they have nothing left to say. */
async function talk(name) {
  const at = await page.evaluate((n) => fun.quests.folk.find((f) => f.def.name === n)?.pos.toArray(), name);
  if (!at) throw new Error(`${name} is not here`);
  await walk(at[0], at[2], 2);
  await page.keyboard.press('KeyT');
  await until(`${name} did not begin to talk`, () => fun.quests.talk.with, null, 5000);
  let taps = 0;
  for (; taps < 40 && await page.evaluate(() => !!fun.quests.talk.with); taps++) { await wait(350); await page.keyboard.press('KeyT'); await wait(50); }
  if (taps === 40) throw new Error(`The talk key never ends the talk with ${name}`);
  await done(`talked to ${name}`);
}
const says = async (part) => { const { guide } = await now(); if (!guide?.includes(part)) throw new Error(`The guide says "${guide}" and not "${part}"`); };

try {
  await page.goto(`${game.url}?debug`); await started();
  await page.keyboard.press('Enter'); // Begin
  await until('No heroes to choose from', () => document.querySelector('[data-screen="heroes"]')?.contains(document.activeElement)); await wait(500);
  await page.keyboard.press('Enter'); await wait(3000); await started();
  await control('The opening never ended'); await done('the opening');

  for (const [x, z] of [[49, 4.2], [33, 4.6], [18.6, 8.6], [4.8, 5.2]]) await walk(x, z);
  await done('the orchard lane');
  await talk('Barnaby'); await says('west');
  for (const [x, z] of [[-9, 3.2], [-19, 5.2], [-26, 5.4], [-34, 2], [-41, 6], [-50, 8.6]]) await walk(x, z, 2);
  await done('the road');
  for (let i = 0; i < 400 && !(await page.evaluate(() => fun.found.has('boss/gatewarden') && !fun.stage.on)); i++) {
    await page.evaluate(() => { const { boss, hero, fight } = fun; if (boss.now && !boss.now.health.dead) fight.strike(boss.now, { from: hero, damage: 60, kind: 'test' }); hero.health.current = hero.health.max; });
    await wait(400);
  }
  await control('The Gatewarden was never freed'); await done('the Gatewarden is free'); await says('gate');

  await walk(-49, 8.6);
  await hold('KeyA'); // and never let go
  await until('Whoever runs through the gate stays on the cliffs', () => places.world.map.id === 'hearthwick'); await hold();
  await control('Nobody came out of the mist'); await wait(3000); await done('through the gate at a run');

  await walk(1.5, 9, 2);
  await until('Nell does not call', () => fun.quests.goal, null, 45000);
  await talk('Nell'); await says('lamp');
  await walk(0, 0, 2.95, 15); // straight from her to the lamp
  await page.keyboard.press('KeyT'); await wait(1500);
  if (!(await page.evaluate(() => fun.villages.villageLit('hearthwick')))) throw new Error(`The lamp does not light from Nell's side: ${JSON.stringify(await now())}`);
  if (await page.evaluate(() => getComputedStyle(document.querySelector('#newability')).opacity) !== '0') throw new Error('A note hangs over the scene');
  await done('the lamp is lit');
  await control('The scene never ended'); await wait(8000); await done('the people are home');
  await talk('Nell'); await says('Oswin');

  await page.reload(); await started();
  if (!(await page.evaluate(() => fun.villages.villageLit('hearthwick')))) throw new Error('After closing the page the lamp is dark again');
  await done('back on another day');
  console.log('The first hour can be played.');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally { await browser.close(); game.close(); }
