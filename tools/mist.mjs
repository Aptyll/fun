// Draws the mist from the views that matter, into shots/mist/: over a sleeping village, or with --wild in the cave and on a foggy night. Until a map has its own village, plain houses stand in for one.
// Usage: node tools/mist.mjs [--size=1280x720] [--out=shots/mist] [--low] [--wild] [view ...]   (needs a running `npm run dev`)
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

// `at` is the moment of the waking, in seconds; -1 while everybody sleeps. `walk` lets the hero come from there first, so the mist shows it
const VIEWS = {
  edge: { x: -20.5, z: 4, h: -1.5, fx: -24, zoom: 1.15, at: -1 },
  inside: { x: -31, z: 5.5, h: -2.4, zoom: 1.15, at: -1 },
  near: { x: -31, z: 5.5, h: -2.4, zoom: 0.7, at: -1 },
  walked: { x: -27, z: 5, h: 1.6, zoom: 1.15, at: -1, walk: [-37, 5.5] },
  catching: { x: -33.6, z: 5, h: 3, zoom: 1.2, at: 9.6 },
  halfway: { x: -33.6, z: 5, h: 3, zoom: 1.35, at: 17.6 },
  late: { x: -33.6, z: 5, h: 3, zoom: 1.35, at: 19.2 },
  awake: { x: -33.6, z: 5, h: 3, zoom: 1.35, at: 60 },
  level: { x: -31, z: 5.5, h: -2.4, zoom: 0.8, at: -1, low: 16 },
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
const page = await openGame(browser, wild ? 'still&time=night&weather=fog' : 'still', { width, height });
if (!wild) await page.evaluate(async () => {
  const { MAPS } = places, { THREE } = fun, { patch } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/src/render/material.ts')).name); // the game's own copy: after an edit its address changes
  const homes = [['bakery', -34, -7.5, 0], ['west', -43.5, -2, 0.5], ['north', -40.5, -7, 0.25], ['east', -25.5, -5, -0.4], ['brook', -21, -1.5, -0.7], ['south', -42, 10.5, 2.6], ['mill', -28, 12, 3.4]].map(([id, x, z, ry]) => ({ id, x, z, ry, r: 3.6, chimney: [x + 1, 5.6, z] }));
  const mat = (color, more = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more }), { ground: 0.4, hearth: !!more.emissive });
  const build = (A) => {
    const wall = mat(0xb9a58a), roof = mat(0x9a4326), glass = mat(0x33241a, { emissive: new THREE.Color(1, 0.55, 0.16), emissiveIntensity: 3 }), iron = mat(0x5c6068);
    const put = (g, m, to, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const all = homes.map(({ x, z, ry }) => {
      const g = new THREE.Group(); g.position.set(x, places.layout.heightAt(x, z), z); g.rotation.y = ry;
      put(new THREE.BoxGeometry(5, 3, 4), wall, g, 0, 1.5, 0);
      const r = new THREE.Shape([[-3, 0], [3, 0], [0, 3.1]].map((p) => new THREE.Vector2(...p))); put(new THREE.ExtrudeGeometry(r, { depth: 4.8, bevelEnabled: false }), roof, g, 0, 2.7, -2.4);
      put(new THREE.BoxGeometry(0.8, 2, 0.8), iron, g, 1.4, 4.8, 0);
      for (const wx of [-1.3, 1.3]) put(new THREE.BoxGeometry(0.9, 0.9, 0.1), glass, g, wx, 1.7, 2.02);
      return g;
    });
    const lamp = new THREE.Group(); lamp.position.set(-34, places.layout.heightAt(-34, 1), 1);
    put(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 9), iron, lamp, 0, 0.25, 0); put(new THREE.CylinderGeometry(0.22, 0.42, 4, 8), iron, lamp, 0, 2.2, 0);
    put(new THREE.CylinderGeometry(0.6, 0.4, 0.9, 6), glass, lamp, 0, 4.6, 0); put(new THREE.ConeGeometry(1, 0.7, 8), iron, lamp, 0, 5.4, 0);
    return [...all, lamp];
  };
  MAPS.trial = { ...MAPS.autumn, village: { lamp: [-34, 4.6, 1], near: 2.4, first: 'bakery', homes, people: [] }, encounters: [], build: (A) => [...MAPS.autumn.build(A), ...build(A)] };
  await fun.travel('trial');
});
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
