// Pictures of the ability screen, saved to shots/screen-<name>.jpg, and contact sheets of what the hero shows there, saved to shots/shows.jpg.
// Usage: node tools/practice.mjs [--map=reach] [--size=1280x720] [--text=1.5] [new | choose | taken | later | many | far]   (needs playwright and a running `npm run dev`)
//        node tools/practice.mjs --shows [sweep | twice | guard ...]   one row for each choice, or for an ability by its role or move; shared choices are shown on the spin
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';
const out = flags.out ?? 'shots', { width, height } = 'shows' in flags ? { width: 800, height: 450 } : size('1600x900');

/** Experience, and what is pressed after the screen has opened. */
const VIEWS = {
  new: [0],
  choose: [130, (page) => page.hover('.card >> nth=0')],
  taken: [130, (page) => page.click('.card >> nth=0')],
  later: [130, async (page) => { await page.click('.card >> nth=0'); await page.click('.tile >> nth=3'); }],
  many: [430000, (page) => page.click('.card >> nth=1')],
  far: [430000, async (page) => { await page.click('.card >> nth=0'); await page.click('.card >> nth=0'); await page.hover('.card, .chip >> nth=1'); }],
};
const browser = await openBrowser();
const page = await openGame(browser, `still&touches&map=${flags.map ?? 'autumn'}`, { width, height, before: (page) => flags.text && page.addInitScript((s) => localStorage.setItem('fun.settings', s), JSON.stringify({ textSize: +flags.text })) });
page.setDefaultTimeout(8000);
await page.evaluate(() => {
  fun.tick(10);
  /** The practice goes on for some seconds. Only the last moment is drawn. */
  window.practise = (seconds) => { const { pipe, practice } = fun, draw = pipe.render; pipe.render = () => {}; for (let i = 1; i < seconds * 60; i++) practice.frame(1 / 60); pipe.render = draw; practice.frame(1 / 60); };
});

if ('shows' in flags) {
  const data = await page.evaluate(async (asked) => {
    const { showOf } = await import('/src/practice/shows.ts'), { practice } = fun, list = fun.hero.forms.all, W = 480, H = 270;
    const ids = asked.length ? asked : list.flatMap((a) => [a.move, ...a.forms.map((f) => f.id)]), sheet = Object.assign(document.createElement('canvas'), { width: W * 5, height: H * ids.length }), g = sheet.getContext('2d');
    g.font = '16px sans-serif'; g.fillStyle = '#fff';
    practice.enter();
    ids.forEach((id, row) => {
      const heart = id.startsWith('heart.'), a = heart ? undefined : list.find((o) => o.role === id || o.move === id || o.forms.some((f) => f.id === id)) ?? list[0];
      const place = a?.role ?? 'heart', form = place === id || a?.move === id ? undefined : id, show = showOf(place, a, undefined, form), start = show.acts[0].at;
      practice.show(place, a, fun.hero.forms.save(), form);
      let t = 0;
      for (const [i, at] of [start + 0.3, start + 0.55, start + 1, start + Math.min(1.9, show.length - 0.3), show.length + 0.35].entries()) {
        practise(at - t);
        t = at;
        const view = document.querySelector('#view');
        g.drawImage(view, 0, 0, view.width * 0.72, view.height * 0.82, W * i, H * row, W, H); // without the part that the words would cover
        g.fillText(`${id} ${at.toFixed(2)} s`, W * i + 6, H * row + 18);
      }
    });
    return sheet.toDataURL('image/jpeg', 0.85);
  }, names);
  savePicture(`${out}/shows.jpg`, data);
} else for (const n of names.length ? names : Object.keys(VIEWS)) {
  const [earned, press] = VIEWS[n];
  await page.evaluate((e) => { fun.hero.forms.fill({ earned: e }); fun.abilities.toggle(); practise(0.8); }, earned);
  await press?.(page);
  await page.evaluate(() => practise(0.8));
  await page.waitForTimeout(100);
  await page.evaluate(() => { for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish(); }); // drawing without a graphics card holds them up
  await page.screenshot({ path: `${out}/screen-${n}.jpg`, type: 'jpeg', quality: 88 });
  await page.evaluate(() => fun.abilities.toggle());
}
await browser.close();
