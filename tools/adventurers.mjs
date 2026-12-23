// Photographs the adventurers: who they are side by side, how they walk, fight, fall and sit. Needs a running `npm run dev`.
// Usage: node tools/adventurers.mjs [line|tobin|walk|fight|road ...] [--out=shots/adventurers] [--cell=420]
import { flags, names, openBrowser, openGame, savePicture } from './lib/game.mjs';

const out = flags.out ?? 'shots/adventurers', cell = +(flags.cell ?? 420), asked = names.length ? names : ['line', 'tobin', 'walk', 'fight', 'road'];
const browser = await openBrowser(), page = await openGame(browser, 'still&folk&map=autumn', { width: 1280, height: 720 });
await page.addStyleTag({ content: 'body > :not(canvas) { display: none !important; }' });
await page.evaluate(() => {
  const { fun } = window, { adventurers: A, pipe, THREE } = fun, draw = pipe.render.bind(pipe);
  let clock = 12, on = false;
  pipe.render = (...a) => { if (on) draw(...a); };
  fun.enemies.clear();
  window.run = (s, zoom = 1, step = 1 / 30) => { for (let i = 0, n = Math.max(1, Math.round(s / step)); i < n; i++) { on = i === n - 1; fun.step(step, (clock += step), [0, 0], undefined, zoom); } };
  window.come = (id, x, z, h = 0.6) => { const a = A.find(id); if (!A.here.includes(a)) A.come(a, { x, z }, h); a.appear(x, z, h); a.nameless = false; a.places = []; return a; };
  window.empty = () => { for (const a of [...A.here]) A.go(a); };
  window.sheet = (n, cols, cell, each) => { const c = document.createElement('canvas'), g = c.getContext('2d'), v = document.querySelector('#view'); c.width = cols * cell; c.height = Math.ceil(n / cols) * cell; const s = Math.min(v.width, v.height); for (let i = 0; i < n; i++) { each(i); g.drawImage(v, (v.width - s) / 2, (v.height - s) / 2, s, s, (i % cols) * cell, Math.floor(i / cols) * cell, cell, cell); } return c.toDataURL('image/jpeg', 0.92); };
});
await page.evaluate(async () => { const { loadLook } = await import('/src/items/art.ts'); fun.adventurers.figures[0].parts.blades = await loadLook('greatsword'); });
const shots = {
  line: () => page.evaluate(() => { const v = document.querySelector('#view'); empty(); fun.hero.place(-5.5, 2, 0.5); ['wren', 'bram', 'pip', 'tobin'].forEach((id, i) => { come(id, -8.6 + i * 1.25 + (i > 1 ? 1.4 : 0), 2.4 - i * 0.35, 0.5); }); run(0.4, 0.42); run(1.2, 0.42); return v.toDataURL('image/jpeg', 0.92); }),
  tobin: () => page.evaluate((cell) => { empty(); const a = fun.adventurers, t = a.find('tobin'); a.p.lit = () => false; a.kept.told = 0; const p = { x: -40.6, z: -2.4, heading: -0.94, as: 'sit' }; a.come(t, p, p.heading); t.bound = p; fun.hero.root.visible = false; fun.hero.place(-40.7, -1.7, 0); run(3, 0.2); const pic = sheet(4, 2, cell * 1.5, (i) => run(0.7, [0.16, 0.16, 0.3, 0.8][i])); fun.hero.root.visible = true; return pic; }, cell),
  walk: () => page.evaluate((cell) => { empty(); fun.hero.place(-20, 5.2, 0); const w = come('wren', -24, 5.4, 1.57); w.places = [{ x: -10, z: 3.4, heading: 0, as: 'stand' }]; run(0.8, 0.3); return sheet(8, 4, cell, () => { run(0.1, 0.22); fun.hero.place(w.pos.x + 1.4, w.pos.z + 1.6, 4); }); }, cell),
  fight: () => page.evaluate((cell) => { empty(); fun.hero.place(-20, 5.2, 0); const w = come('bram', -21.5, 5.4, 1.57), e = fun.enemies.spawn('scrapjaw', -19.5, 3.6); e.rouse(0, true); run(1.2, 0.4); return sheet(12, 4, cell, () => run(0.3, 0.4)); }, cell),
  road: () => page.evaluate(() => { empty(); const v = document.querySelector('#view'); fun.hero.place(-18, 5.2, 4.7); come('bram', -22, 4.6, 1.2); come('pip', -15, 3.6, 5); run(1.5, 1); return v.toDataURL('image/jpeg', 0.92); }),
};
for (const n of asked) { savePicture(`${out}/${n}.jpg`, await shots[n]()); console.log(n); }
await browser.close();
