// Shows gear on the hero from the game camera, one column for each rarity, facing it and facing away. Saved to shots/worn-<kinds>.jpg.
// Usage: node tools/worn.mjs [--cell=420] [--zoom=0.24] [--night] [--of=rare,legendary] [kinds ...]   (kinds worn together are joined: cloak+mail+lantern; needs playwright and a running `npm run dev`)
import { flags, names, openBrowser, openGame, savePicture } from './lib/game.mjs';
const sets = names, cell = +(flags.cell ?? 420), out = flags.out ?? 'shots';
const browser = await openBrowser();
const page = await openGame(browser, `still${'night' in flags ? '&time=night' : ''}`, { width: cell, height: cell });
for (const set of sets.length ? sets : ['cloak+mail+lantern']) {
  const data = await page.evaluate(async ({ kinds, cell, zoom, of }) => {
    const { hero, shot } = window.fun, c = document.createElement('canvas'), g = c.getContext('2d'), slot = (k) => ({ cloak: 'cloak', mail: 'mail' }[k] ?? 'charm');
    c.width = cell * of.length; c.height = cell * 2;
    for (const [i, r] of of.entries()) {
      for (const s of ['cloak', 'mail', 'charm']) { const k = kinds.find((x) => slot(x) === s); await hero.worn.wear(s, k && `${k}-${r}`); }
      [0.9, 3.9].forEach((h, j) => { shot({ x: -7, z: 2, h, zoom, after: 0.6 }); g.drawImage(document.querySelector('#view'), i * cell, j * cell, cell, cell); });
    }
    return c.toDataURL('image/jpeg', 0.92);
  }, { kinds: set.split('+'), cell, zoom: +(flags.zoom ?? 0.24), of: (flags.of ?? 'common,magic,rare,legendary').split(',') });
  savePicture(`${out}/worn-${set}.jpg`, data);
  console.log(set);
}
await browser.close();
