// Draws the mist from the views that matter, into shots/mist/: over a sleeping village, or with --wild in the cave and on a foggy night.
// Usage: node tools/mist.mjs [--size=1280x720] [--out=shots/mist] [--low] [--wild] [view ...]   (needs a running `npm run dev`)
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

// `at` is the moment of the waking, in seconds; -1 while everybody sleeps. `walk` lets the hero come from there first, so the mist shows it
const VIEWS = {
  arrive: { x: 0, z: 27, h: Math.PI, zoom: 1.2, at: -1 },
  road: { x: 0, z: 16, h: Math.PI, zoom: 1.2, at: -1, walk: [0, 27] },
  square: { x: 0.6, z: 6, h: Math.PI, zoom: 1.2, at: -1, walk: [0, 14] },
  east: { x: 14, z: -1.2, h: 4.7, zoom: 1.2, at: -1, walk: [24, -1.2] },
  north: { x: 3, z: -12, h: 2.8, zoom: 1.2, at: -1 },
  near: { x: 0.6, z: 6, h: Math.PI, zoom: 0.7, at: -1 },
  level: { x: 0.6, z: 9, h: Math.PI, zoom: 0.8, at: -1, low: 16 },
  catching: { x: 0.6, z: 3, h: Math.PI, zoom: 1.25, at: 9.6 },
  rolling: { x: 0.6, z: 3, h: Math.PI, zoom: 1.4, at: 13 },
  halfway: { x: 0.6, z: 3, h: Math.PI, zoom: 1.4, at: 15.6 },
  awake: { x: 0.6, z: 3, h: Math.PI, zoom: 1.4, at: 60 },
};
// `fight` moves the enemies on by so many seconds, so those close by have noticed the hero
const WILD = {
  cave: { map: 'glasswood', x: -24.6, z: 4, h: -1.5, fx: -28, zoom: 1.2 },
  cavefight: { map: 'glasswood', x: -30, z: 3.6, h: -1.6, zoom: 1.2, fight: 2.4 },
  cavekey: { map: 'glasswood', x: 3.4, z: 3.6, h: 4.4, fx: 3, fz: 2, zoom: 1.12 },
  night: { map: 'autumn', x: -24.4, z: 4, h: -1.5, fx: -28, zoom: 1.2 },
  nightfight: { map: 'autumn', x: -29.6, z: 2, h: -1.5, fx: -32, zoom: 1.2, fight: 2.4 },
  nightroad: { map: 'autumn', x: -12, z: 4, h: -1.5, zoom: 1.1 },
};
const wild = 'wild' in flags, all = wild ? WILD : VIEWS;
const { width, height } = size('1280x720'), out = flags.out ?? 'shots/mist', browser = await openBrowser();
const page = await openGame(browser, wild ? 'still&time=night&weather=fog' : 'still&map=hearthwick', { width, height });
if ('low' in flags) await page.evaluate(async () => { const { CHOICES } = await import('/src/render/governor.ts'); fun.quality.hold(CHOICES.low); });
for (const n of names.length ? names : Object.keys(all)) {
  const [info, data] = await page.evaluate(async (o) => {
    if (o.map && places.world.map.id !== o.map) await fun.travel(o.map);
    if (o.map) places.world.sky.advance(0); else if (o.at < 0) places.world.village.show(-1); else places.world.village.at(o.at);
    const { mist } = fun.pipe, step = (x, z, dt) => mist.update(dt, { x, z }, fun.enemies.all);
    if (o.walk) for (let i = 0; i <= 60; i++) step(o.walk[0] + (o.x - o.walk[0]) * i / 60, o.walk[1] + (o.z - o.walk[1]) * i / 60, 1 / 30);
    fun.hero.place(o.x, o.z, o.h);
    for (let i = 0; i < (o.fight ?? 0) * 30; i++) { fun.enemies.update(1 / 30, i / 30); step(o.x, o.z, 1 / 30); }
    const i = fun.shot({ ...o, t: 12 + (o.at > 0 ? o.at : 0) });
    return [i, document.querySelector('#view').toDataURL('image/jpeg', 0.93)];
  }, all[n]);
  savePicture(`${out}/${n}.jpg`, data);
  console.log(n, JSON.stringify(info));
}
await browser.close();
