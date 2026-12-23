// Photographs a friendly character in the game: talking, waving, celebrating and at rest. Needs a running `npm run dev`.
// Usage: node tools/folk.mjs bellfrost [--out=shots] [--zoom=0.45] [--sheet=9]   (--sheet adds frames of each movement, close up)
import { flags, names, openBrowser, openGame } from './lib/game.mjs';
const [map = 'bellfrost'] = names;
const out = flags.out ?? 'shots', zoom = +(flags.zoom ?? 0.45), frames = +(flags.sheet ?? 0);
const browser = await openBrowser();
const page = await openGame(browser, `still&map=${map}`, { width: 1280, height: 720 });
await page.evaluate(async () => {
  const { fun } = window;
  fun.enemies.clear();
  await fun.quests.everyone();
  const draw = fun.pipe.render.bind(fun.pipe);
  let clock = 12, on = false;
  fun.pipe.render = (...a) => { if (on) draw(...a); };
  window.who = fun.quests.errands[0].folk[0];
  /** Runs the game for `s` seconds and draws the last frame. */
  window.run = (s, zoom) => { for (let i = 0, n = Math.max(1, Math.round(s * 30)); i < n; i++) { on = i === n - 1; fun.step(1 / 30, (clock += 1 / 30), [0, 0], undefined, zoom); } };
  /** The same, looking at the character instead of the hero. */
  window.close = (s, zoom) => { const n = Math.max(1, Math.round(s * 30)), { pos } = window.who; for (let i = 0; i < n; i++) { on = i === n - 1; if (on) fun.frame(pos.x, pos.z - 0.5, zoom, (clock += 1 / 30)); else fun.step(1 / 30, (clock += 1 / 30), [0, 0], undefined, zoom); } };
  /** Puts the hero `far` metres in front, `side` metres across. */
  window.stand = (far, side = 0) => { const { pos } = window.who, a = window.who.home; fun.hero.place(pos.x + Math.sin(a) * far + Math.cos(a) * side, pos.z + Math.cos(a) * far - Math.sin(a) * side, a + Math.PI); };
});
const shot = async (n) => { await page.waitForTimeout(150); await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92 }); };
const go = (s, z = zoom) => page.evaluate(([s, z]) => window.run(s, z), [s, z]);
await page.evaluate(() => window.stand(4.5, 1.2)); await go(1.2, 1); await shot(`${map}-far`);
await page.evaluate(() => window.stand(1.5, 1.2)); await go(0.8); await page.keyboard.press('t'); await go(0.6); await shot(`${map}-talk`);
if (frames) {
  await page.setViewportSize({ width: 400, height: 400 });
  const film = async (kind, every) => { for (let i = 0; i < frames; i++) { await page.evaluate(([s, z]) => window.close(s, z), [every, 0.26]); await shot(`${map}-${kind}-${i}`); } };
  await page.evaluate(() => { window.fun.quests.talk.clear(); window.stand(4.4, 2.6); });
  await go(3); await film('wave', 0.17);
  await page.evaluate(() => { const all = window.fun.quests.log.all; for (const [id, done] of Object.entries({ bell: 4, water: 3, ship: 4, glass: 3 })) if (all[id]) all[id].step = done;  window.who.cheer(9); });
  await go(1); await film('cheer', 0.13);
  await go(9); await film('idle', 1.7);
}
await browser.close();
