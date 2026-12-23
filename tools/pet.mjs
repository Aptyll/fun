// Pictures of the lantern owlet: every shape in every stage beside the hero, from the game's own camera, or one of them close up.
// `--life` plays its day instead, one picture for each: the stranger, a friend on the wing, at rest, asleep, bringing a find, in a fight, at the table.
// Usage: node tools/pet.mjs [--life] [--grey] [--fly] [--close=apple] [--zoom=0.4] [--time=night] [--map=autumn] [--out=shots/pet]   (needs `npm run dev`)
import { flags, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

const { width, height } = size('1400x800'), out = flags.out ?? 'shots/pet', browser = await openBrowser();
const page = await openGame(browser, `still${['map', 'time'].map((k) => (flags[k] ? `&${k}=${flags[k]}` : '')).join('')}`, { width, height });
await page.evaluate(() => { if (fun.pet.larder) fun.enemies.clear(); });
if ('life' in flags) {
  await page.evaluate((look) => {
    const { hero, pet, loot, world, THREE } = fun, still = new THREE.Vector3(), go = new THREE.Vector3(-1, 0, 0), home = { x: -9, z: 2.2 };
    let t = 20;
    window.live = (seconds, walk = false, calm = true) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; if (Math.abs(hero.pos.x - home.x) > 4) go.x = Math.sign(home.x - hero.pos.x); hero.update(1 / 60, t, walk ? go : still); loot.update(pet.screen.open ? 0 : 1 / 60, t); pet.update(1 / 60, t, calm, world.sky.share('night')); } };
    window.snap = (zoom = 0.45) => { fun.frame(hero.pos.x + (pet.screen.open ? 1.6 : 0), hero.pos.z, zoom, t); return document.querySelector('#view').toDataURL('image/jpeg', 0.93); };
    pet.larder.keep = false;
    hero.place(home.x + 3, home.z, -1.6);
    if (look) { pet.larder.fed = +look; pet.larder.taste.apple = 10; }
  }, flags.fed);
  const scene = async (name, run) => { const d = await page.evaluate(run); savePicture(`${out}/life-${name}.jpg`, d); console.log(name, await page.evaluate(() => { const { x, y, z } = fun.pet.glim.pos, h = fun.hero.pos; return `${fun.pet.glim.mood}, ${[x - h.x, y - h.y, z - h.z].map((n) => n.toFixed(2))} from the hero, pouch ${JSON.stringify(fun.pet.larder.pouch)}`; })); };
  await scene('stranger', () => { fun.quests.log.of('road').step = 2; live(46); live(2.4, true); live(4); return snap(0.55); });
  await scene('friend', () => { live(6, true); live(2); live(6, true); for (let i = 0; i < 200 && Math.abs(fun.hero.pos.x + 9) > 0.3; i++) live(0.03, true); return snap(); });
  await page.evaluate((look) => { if (look) fun.pet.glim.figure.become(fun.pet.larder.look); }, flags.fed);
  await scene('rest', () => { live(7); return snap(0.3); });
  await scene('asleep', () => { live(20); return snap(0.3); });
  await scene('brings', () => { const { hero, loot, pet } = fun, l = loot.gear.bag.length; loot.loot.drop({ x: hero.pos.x + 4.5, z: hero.pos.z + 0.6 }, { rarity: 'rare', exact: true }); for (let i = 0; i < 400 && pet.glim.mood !== 'bring'; i++) live(0.05); live(0.12); return snap(); });
  await page.evaluate(() => { live(3); console.log(fun.loot.gear.worn, fun.loot.gear.bag); });
  await scene('fight', () => { live(1.5, true, false); for (let i = 0; i < 200 && Math.abs(fun.hero.pos.x + 9) > 0.3; i++) live(0.03, true, false); live(0.6, false, false); fun.hero.act('attack'); live(0.25, false, false); return snap(); });
  await scene('table', () => { fun.pet.screen.toggle(true); fun.eye?.tilt?.(36); live(2.5); return snap(0.3); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/life-screen.jpg`, type: 'jpeg', quality: 90 });
  await browser.close();
  process.exit();
}
for (const fly of 'fly' in flags ? [true] : 'stand' in flags ? [false] : [false, true]) {
  const data = await page.evaluate(({ grey, zoom, fly, close }) => {
    const { PetFigure, scene, hero } = fun, shapes = ['apple', 'berry', 'lily', 'date', 'honey'], x0 = -9, z0 = 2.2, made = [];
    const add = (look, x, z, turn, beat) => {
      const f = new PetFigure(look, grey);
      f.root.position.set(x, fly ? 1.0 : 0.09, z); f.root.rotation.y = turn;
      Object.assign(f.pose, fly ? { open: 1, effort: 1, beat, lean: -0.4, stream: 0.4 } : { open: 0 });
      f.update(); scene.add(f.root); made.push(f);
    };
    if (close) [0, 1, 2].forEach((stage) => { add({ stage, shape: close, tint: close }, x0 - 1.7 + stage * 1.0, z0 + 0.2, 0.35, 1.3); add({ stage, shape: close, tint: close }, x0 - 1.2 + stage * 1.0, z0 - 0.9, 2.9, 0.8); });
    else shapes.forEach((shape, i) => [0, 1, 2].forEach((stage) => add({ stage, shape, tint: shape }, x0 - 3.4 + i * 1.5, z0 - 1.6 + stage * 1.3, fly ? 2.6 : [0.5, -0.4, 0.2][stage], 1.2 + i * 0.8 + stage)));
    fun.shot({ x: x0 + (close ? 1.75 : 4), z: z0 + 0.2, h: 0.4, zoom, fx: x0 + (close ? 0 : 0.2), fz: z0 });
    const data = document.querySelector('#view').toDataURL('image/jpeg', 0.93);
    made.forEach((f) => f.dispose());
    return data;
  }, { grey: 'grey' in flags, zoom: +(flags.zoom ?? (flags.close ? 0.15 : 0.3)), fly, close: flags.close });
  savePicture(`${out}/${flags.close ?? 'sheet'}${'grey' in flags ? '-grey' : ''}${flags.time ? `-${flags.time}` : ''}${fly ? '-fly' : ''}.jpg`, data);
}
await browser.close();
