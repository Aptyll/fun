// Photographs what people share: each emote of the hero, and names, speech, the chat and the menus on screen. Needs a running `npm run dev`.
// Usage: node tools/social.mjs [emotes|screen] [--out=shots/social] [--url=http://localhost:5173/]
import { mkdirSync } from 'node:fs';
import { flags, names, openBrowser, openGame } from './lib/game.mjs';
const [only] = names, out = flags.out ?? 'shots/social';
mkdirSync(out, { recursive: true });
const browser = await openBrowser();
const page = await openGame(browser, 'still&map=autumn', { width: 1280, height: 720 });
await page.evaluate(() => {
  const { fun } = window, draw = fun.pipe.render.bind(fun.pipe);
  let clock = 12, on = false;
  fun.enemies.clear();
  fun.pipe.render = (...a) => { if (on) draw(...a); };
  window.run = (s, zoom = 1) => { for (let i = 0, n = Math.max(1, Math.round(s * 30)); i < n; i++) { on = i === n - 1; fun.step(1 / 30, (clock += 1 / 30), [0, 0], undefined, zoom); } };
  fun.hero.place(-4, 1.2, 0.35);
});
const shot = async (n) => { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92 }); };
if (only !== 'screen') {
  await page.setViewportSize({ width: 340, height: 340 });
  await page.addStyleTag({ content: 'body > :not(canvas) { display: none !important; }' });
  await page.evaluate(() => window.run(1, 0.24));
  for (const [e, ...at] of [['wave', 0.45, 0.3], ['cheer', 0.4, 0.4], ['bow', 0.8], ['laugh', 0.4], ['point', 0.8], ['thanks', 0.85], ['dance', 0.35, 0.6], ['sit', 1.6]]) {
    await page.evaluate((e) => window.fun.social.emote(window.fun.social.you, e), e);
    for (const [i, s] of at.entries()) { await page.evaluate((s) => window.run(s, 0.24), s); await shot(`${e}-${i}`); }
    await page.evaluate(() => { window.fun.social.body.stop(); window.run(1.2, 0.24); });
  }
} else {
  await page.evaluate(() => {
    const { fun } = window, { social, hero, THREE } = fun, at = (x, z) => new THREE.Vector3(hero.pos.x + x, hero.pos.y, hero.pos.z + z);
    window.folk = [['wren', 'Wren', 4, 1.6, -1.2], ['bram', 'Bram', 9, -3.4, -2], ['pip', 'Pip', 1, 5.5, 1.5]].map(([id, name, level, x, z]) => ({ id, name, level, pos: at(x, z), adventurer: true, facts: { chests: 12 } }));
    window.folk.forEach((p) => social.meet(p));
    social.tell(window.folk[1], 'greet'); social.tell(window.folk[2], 'level');
    window.run(0.6);
  });
  await shot('street');
  await page.evaluate(() => { window.fun.social.greet(window.folk[0]); window.run(0.1); });
  await shot('menu');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.fun.social.emotes(); window.run(0.1); });
  await shot('emotes');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter'); await page.keyboard.type('Hello Pip, is that your sword?'); await shot('typing');
  await page.keyboard.press('Enter'); await page.evaluate(() => window.run(2.2)); await shot('answer');
}
await browser.close();
