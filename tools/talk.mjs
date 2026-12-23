// Pictures of a conversation, to shots/talk/. Needs a running `npm run dev`.
// Usage: node tools/talk.mjs [map] [--size=1600x900] [--text=1.3] [--scale=1] [--only=mark,page,...]
//        node tools/talk.mjs faces   (everyone's portrait on one sheet; --time=night for another hour)
import { mkdirSync } from 'node:fs';
import { flags, names, openBrowser, openGame, size } from './lib/game.mjs';
const [map = 'autumn'] = names, only = flags.only?.split(',');
mkdirSync('shots/talk', { recursive: true });
const browser = await openBrowser();
const page = await openGame(browser, `still&map=${map === 'faces' ? 'autumn' : map}${flags.time ? `&time=${flags.time}` : ''}`, { ...size('1600x900'), scale: +(flags.scale ?? 1) });
await page.emulateMedia({ reducedMotion: 'reduce' }); // or a picture catches the window half faded in
await page.evaluate(async (text) => {
  const { fun } = window, { quests, hero } = fun;
  if (text) fun.set('textSize', text);
  fun.enemies.clear();
  await quests.everyone();
  const draw = fun.pipe.render.bind(fun.pipe), paint = quests.talk.paint.bind(quests.talk);
  let clock = 12, on = false;
  fun.pipe.render = (...a) => { if (on) draw(...a); };
  quests.talk.paint = (...a) => { if (on) paint(...a); };
  window.run = (s) => { for (let i = 0, n = Math.max(1, Math.round(s * 30)); i < n; i++) { on = i === n - 1; fun.step(1 / 30, (clock += 1 / 30), [0, 0]); fun.hud.update(1 / 30, clock); } };
  window.who = quests.errands[0].folk[0];
  window.stand = (far, side = 0) => { const { pos } = window.who, a = window.who.home; hero.place(pos.x + Math.sin(a) * far + Math.cos(a) * side, pos.z + Math.cos(a) * far - Math.sin(a) * side, a + Math.PI); };
  /** One of each kind of page. */
  window.sample = () => {
    quests.talk.task({ id: 'sample', title: 'The lamp of Hearthwick', why: 'Its people are lost in the mist and cannot see the way home.', aim: 'Bring the lamp a new wick from the old gatehouse.', reward: '20 health, for good', taken: false, done: false, accept() {}, finish() {} });
    quests.talk.converse(window.who, { start: 'hello', parts: {
      hello: { say: ['Easy now, little ember. Barnaby’s the name. Pots, maps and good advice, in that order.', 'You’re the first light I’ve seen on this road in a month.'], replies: [
        { text: 'What happened here?', to: 'story' }, { text: 'Are you all alone?', to: 'alone' }, { text: 'I can light that lamp.', to: 'ask' }, { text: 'I have to go.' }] },
      story: { say: ['The lamp went out, and the mist came in.'], to: 'hello' }, alone: { say: ['Just me and the kettle.'], to: 'hello' },
      ask: { say: ['You would? Then listen. The old gatekeeper still has the wick.'], quest: 'sample', yes: 'thanks' }, thanks: { say: ['I’ll put the kettle on.'], finish: 'sample' } } });
  };
}, +(flags.text ?? 0));
const shot = async (name, seconds, act) => {
  await page.evaluate(([s, a]) => { if (a) new Function(a)(); window.run(s); }, [seconds, act]);
  if (only && !only.includes(name)) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: `shots/talk/${map}-${name}.jpg`, type: 'jpeg', quality: 92 });
};
if (map === 'faces') {
  await page.evaluate(() => window.run(0.1)); // the world has to be drawn once before anyone sits
  const rows = [];
  for (const land of flags.lands?.split(',') ?? ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood']) rows.push(await page.evaluate(async (land) => {
    const { fun } = window, { talk } = fun.quests;
    if (fun.world.map.id !== land) { await fun.travel(land); fun.enemies.clear(); await fun.quests.everyone(); window.run(0.1); }
    const [who] = fun.quests.errands[0].folk, a = who.home, out = [];
    fun.hero.place(who.pos.x + Math.sin(a) * 2 + Math.cos(a), who.pos.z + Math.cos(a) * 2 - Math.sin(a), a + Math.PI);
    talk.converse(who, { start: 'a', parts: { a: { say: ['Well, look at that. It is a road again.'] } } });
    for (let i = 0; i < 90; i++) { fun.quests.update(1 / 30, 20 + i / 30); if (i % 45 === 44) { talk.window.portrait.drawn = -1e9; talk.paint = Object.getPrototypeOf(talk).paint; talk.paint(fun.renderer, fun.scene); out.push(talk.window.portrait.view.toDataURL()); } }
    talk.clear();
    return out;
  }, land));
  await page.setViewportSize({ width: 5 * 260, height: 2 * 260 });
  await page.setContent(`<body style="margin:0;background:#1b1320;display:grid;grid-template-columns:repeat(5,1fr)">${[0, 1].flatMap((i) => rows.map((r) => `<img style="width:240px;margin:10px;border-radius:50%" src="${r[i]}">`)).join('')}`);
  await page.screenshot({ path: `shots/talk/faces${flags.time ? `-${flags.time}` : ''}.jpg`, type: 'jpeg', quality: 92 });
  await browser.close();
  process.exit();
}
await shot('mark', 1, 'stand(5, 1.5)');
await shot('page', 1.6, 'stand(2, 1); sample()');
await shot('replies', 0.4, 'fun.quests.talk.window.pick(0)');
await shot('asked', 0.4, 'const w = fun.quests.talk.window; w.pick(0); w.pick(0)');
await shot('quest', 0.4, 'fun.quests.talk.window.pick(2)');
await shot('reward', 0.4, 'fun.quests.talk.window.pick(0)');
await shot('after', 1, 'fun.quests.talk.window.pick(0)');
await browser.close();
