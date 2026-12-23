// Walks the first hour like someone who only follows the light: Barnaby, the road, the gate, Hearthwick, its lamp, Nell. Prints how long each part takes and takes pictures.
// Enemies are left out, so the times are for walking and reading alone. Usage: npm run build && node tools/firsthour.mjs [--size=1280x720] [--out=shots] [--part=road|village]   (both at once is twice as fast)
import { mkdirSync } from 'node:fs';
import { builtGame, flags, openBrowser, openPage, size } from './lib/game.mjs';
const { width, height } = size('1280x720'), out = flags.out ?? 'shots', game = await builtGame(), browser = await openBrowser(), page = await openPage(browser, { width, height });
mkdirSync(out, { recursive: true });
await page.goto(`${game.url}?still`);
await page.waitForFunction(() => window.fun?.quests, null, { timeout: 60000 });
await page.evaluate(async () => {
  const { hero, quests, input } = fun, { talk } = quests, draw = fun.pipe.render.bind(fun.pipe);
  let clock = 12, on = false;
  fun.enemies.clear();
  await quests.everyone();
  fun.pipe.render = (...a) => { if (on) draw(...a); };
  const step = (want = [0, 0], show = false) => { on = show; fun.step(1 / 30, (clock += 1 / 30), want, undefined, 1); fun.tracker.update(1 / 30, quests.goal, false); fun.hud?.update(1 / 30, clock); };
  const far = (p) => Math.hypot(p.x - hero.pos.x, p.z - hero.pos.z), towards = (p) => { const d = far(p); return d < 0.3 ? [0, 0] : [(p.x - hero.pos.x) / d, (p.z - hero.pos.z) / d]; };
  window.walk = {
    wait: (s) => { for (let i = 0; i < s * 30; i++) step(); step([0, 0], true); return s; },
    /** Follows the guiding light until `x, z` is near; says how long it took. */
    follow: (x, z, reach = 2.5) => {
      const light = quests.sparks.guide, goal = { x, z }, said = [];
      let blind = 0, last = '', i = 0;
      for (; i < 180 * 30 && far(goal) > reach; i++) {
        blind = light.visible ? 0 : blind + 1;
        if (blind > 120) return { lost: hero.pos.toArray().map((n) => +n.toFixed(1)), left: far(goal), said };
        step(light.visible ? towards(light.position) : [0, 0]);
        const b = document.querySelector('#talk.on')?.textContent; if (b && b !== last) said.push(b); last = b;
        const g = quests.goal?.aim; if (g && g !== said.goal) { said.goal = g; said.push(`[guide] ${g}`); }
      }
      step([0, 0], true);
      return { seconds: Math.round(i / 30), said };
    },
    near: (name) => { const f = quests.folk.find((f) => f.def.name === name); return f && [f.pos.x, f.pos.z]; },
    /** Straight there, and around whatever stands in the way: a second of no progress turns the walk aside, once to each side. */
    go: (x, z, reach = 1.6) => {
      let i = 0, best = far({ x, z }), since = 0, aside = 0, side = 1;
      for (; i < 60 * 30 && far({ x, z }) > reach; i++) {
        const [a, b] = towards({ x, z }), d = far({ x, z });
        step(aside > 0 ? [-b * side, a * side] : [a, b]);
        aside--;
        if (d < best - 0.05) { best = d; since = 0; } else if (aside < 0 && ++since > 30) { aside = 24; side = -side; since = 0; }
      } step([0, 0], true); return { seconds: Math.round(i / 30), left: +far({ x, z }).toFixed(1) };
    },
    press: () => { input.press('interact', 'desktop'); input.release('interact'); step([0, 0], true); },
    /** What is being said now, then the next page, or the first answer that has not been given yet. */
    hear: () => {
      if (!talk.with) return '';
      const said = talk.lines[0], chat = talk.chat;
      if (chat) { const fresh = chat.choices.find((c) => !c.soft || c.text === 'Continue' || c.text === 'Goodbye') ?? chat.choices.at(-1), one = chat.choices.length > 1 || !fresh.soft; fresh.pick(); talk.settle(); talk.window.draw?.(); return one ? `${said}  > ${fresh.text}` : said; }
      input.press('interact', 'desktop'); input.release('interact');
      return said;
    },
  };
});
const w = (name, ...a) => page.evaluate(([n, a]) => window.walk[n](...a), [name, a]), log = (what, v) => console.log(what.padEnd(34), JSON.stringify(v));
const picture = async (n) => { await w('wait', 0.1); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/firsthour-${n}.jpg`, type: 'jpeg', quality: 88 }); };
const listen = async () => { const said = []; if (!(await page.evaluate(() => fun.quests.talk.with && 1))) await w('press'); for (let i = 0; i < 40; i++) { const s = await w('hear'); if (!s) break; said.push(s); } return { words: said.join(' ').split(' ').length, said }; };
if (flags.part !== 'village') {
  log('first look', await w('wait', 1)); await picture('1-wakes');
  let walked = 0;
  for (const [x, z] of [[49, 4.2], [33, 4.6], [18.6, 8.6], [4.8, 5.2]]) { const { seconds, left } = await w('go', x, z); walked += seconds; if (left > 2) log('stuck on the lane', { x, z, left }); } // nothing but the lane leads here
  walked += (await w('go', ...await w('near', 'Barnaby'), 2.4)).seconds;
  log('to Barnaby', walked); await picture('2-barnaby');
  await w('press'); await picture('2-talk'); log('Barnaby', await listen());
  log('the road to the gate', await w('follow', -51.2, 8.6, 6)); await picture('3-gate');
  await page.evaluate(() => { fun.found.add('boss/gatewarden'); for (const f of [...fun.fight.fighters]) if (f.side === 'enemy') fun.fight.remove(f); });
  log('to the open gate', await w('follow', -57, 9.6, 3.8)); await picture('4-open');
}
if (flags.part !== 'road') {
  await page.evaluate(() => fun.found.add('boss/gatewarden'));
  await page.evaluate(async () => { const h = places.MAPS.hearthwick; await fun.travel('hearthwick'); fun.hero.place(h.spawn.x, h.spawn.z, h.spawn.heading); await fun.quests.everyone(); });
  await w('wait', 0.5); await picture('5-hearthwick');
  log('up to the lamp', await w('follow', 0, 0, 3.6)); await picture('6-lamp');
  log('to Nell', await w('go', ...await w('near', 'Nell'), 1.8)); log('Nell', await listen());
  log('back to the lamp', await w('go', 0, 0, 2.9)); await picture('7-ready');
  await w('press');
  let at = 0;
  for (const s of [7, 3, 6, 6, 10, 7, 12, 14, 12]) { await w('wait', s); await picture(`8-light-${String(at += s).padStart(2, '0')}s`); }
  log('to Nell again', await w('follow', ...await w('near', 'Nell'), 2.4)); log('Nell', await listen()); await picture('9-home');
  log('the guide says', await page.evaluate(() => fun.quests.goal));
}
await browser.close(); game.close();
