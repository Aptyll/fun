// Takes the pictures the ending shows in its crystals: a lamp of each earlier map, burning at night. Run it again when a map's look changes.
// Usage: node tools/memories.mjs [autumn bellfrost moonwater reach]   (needs playwright, Python with Pillow and a running `npm run dev`)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { names, openBrowser, openGame, savePicture } from './lib/game.mjs';
// where to look, how close, how steeply. The hero stands there unseen, so that trees in front thin out
const PLACES = {
  autumn: { fx: -0.3, fz: -3.2, zoom: 0.46, low: 27 },
  bellfrost: { fx: -13.7, fz: -6.6, zoom: 0.5, low: 30 },
  moonwater: { lamp: 1, fx: 0, fz: 1.0, zoom: 0.5, low: 27 },
  reach: { fx: -19.1, fz: -1.6, zoom: 0.6, low: 24 },
};
mkdirSync('public/scenes', { recursive: true });
const browser = await openBrowser();
await Promise.all((names.length ? names : Object.keys(PLACES)).map(async (name) => {
  const page = await openGame(browser, `still&map=${name}&time=night`, { width: 512, height: 1024 });
  const data = await page.evaluate(async (o) => {
    window.fun.enemies.show(false);
    window.fun.hero.root.visible = false;
    if (o.lamp !== undefined) { const [x, z] = window.fun.world.map.lamps[o.lamp]; o.fx += x; o.fz += z; } // measured from a lamp
    window.fun.shot({ ...o, x: o.fx, z: o.fz });
    return document.querySelector('#view').toDataURL('image/png');
  }, PLACES[name]);
  const png = `public/scenes/${name}.png`;
  savePicture(png, data);
  execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((512, 1024), Image.LANCZOS).save(sys.argv[2], quality=82, method=6)', png, `public/scenes/${name}.webp`]);
  rmSync(png);
}));
await browser.close();
