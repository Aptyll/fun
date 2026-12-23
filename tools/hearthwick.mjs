// The people of Hearthwick at their day, awake: pictures of places in the village, and who gets stuck on the way or stands inside somebody.
// --evening shows the minute after the lamp was lit: who gets up from the long table and who comes up the road.
// Usage: node tools/hearthwick.mjs [--asleep | --evening] [--minutes=4] [--out=shots] [--size=900x600]. Needs a running `npm run dev`.
import { flags, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

const browser = await openBrowser(), page = await openGame(browser, 'still&map=hearthwick', size('900x600')), out = flags.out ?? 'shots';
console.log(await page.evaluate(async ({ asleep, minutes }) => {
  const { fun } = window, { THREE, villagers: { folkOf } } = fun, { village } = fun.world, { glide } = await import('/src/game/ground.ts');
  if (!asleep) village.settle();
  let folk = folkOf(fun.world);
  if (!asleep) { folk.dispose(); folk = folkOf(fun.world); } // as on a later visit, when nobody sits at the long table
  window.folk = folk; fun.scene.add(folk.root);
  const ids = Object.keys(folk.people), far = new THREE.Vector3(0, 0, 60), said = new Set(), p = {};
  await Promise.race([Promise.all(ids.filter((id) => folk.people[id].visible).map((id) => folk.people[id].arrive())), new Promise((r) => setTimeout(r, 15000))]);
  const stood = {}, chores = {};
  for (let i = 0; i < minutes * 60 * 20; i++) {
    folk.update(0.05, far);
    if (i % 4) continue;
    for (const id of ids) {
      const v = folk.people[id], life = folk.lives[id];
      if (!v.visible) continue;
      (chores[id] ??= new Set()).add(life.i);
      if (life.working) { stood[id] = 0; } else {
        p.x = v.pos.x; p.z = v.pos.z; glide(p, 0, 0, 0.12);
        const c = life.chore, inside = Math.hypot(p.x - v.pos.x, p.z - v.pos.z); // stepping over the bench they sat on is fine
        if (inside > 0.12 && c && !life.day.some((o) => o.be === 'sit' && Math.hypot(o.at.x - v.pos.x, o.at.z - v.pos.z) < 0.9) && Math.hypot(c.at.x - v.pos.x, c.at.z - v.pos.z) > 1.2 && (stood[id + 'in'] = (stood[id + 'in'] ?? 0) + 1) > 8) said.add(`${id} walks through something at ${v.pos.x.toFixed(1)}, ${v.pos.z.toFixed(1)} on the way to chore ${life.i}`);
        if ((stood[id] = (stood[id] ?? 0) + 0.2) > 45) said.add(`${id} never gets to chore ${life.i}`);
      }
      for (const other of ids) if (other > id && folk.people[other].visible && life.working && folk.lives[other].working && v.pos.distanceTo(folk.people[other].pos) < 0.45) said.add(`${id} (${life.i}) and ${other} (${folk.lives[other].i}) are in the same place`);
    }
  }
  window.lens = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  const draw = fun.pipe.render.bind(fun.pipe);
  fun.pipe.render = (s, fx, cam, focus) => draw(s, fx, window.lens, focus);
  fun.hero.root.visible = false;
  return [...said, ids.map((id) => `${id} ${[...(chores[id] ?? [])].join('')}`).join(', ')].join('\n');
}, { asleep: 'asleep' in flags, minutes: +(flags.minutes ?? 4) }));
if ('evening' in flags) {
  for (const [t, x, z, d] of [[62, 0, 20, 15], [64, -3.5, -3, 14], [73, -3.5, -2, 16], [82, -2, 0, 20], [92, 15, -1.6, 13], [98, -3.5, -4, 13]]) savePicture(`${out}/evening-${t}.jpg`, await page.evaluate(({ t, x, z, d }) => {
    const { fun, lens } = window, { THREE } = fun, c = fun.renderer.domElement, far = new THREE.Vector3(x, 0, z);
    if (!window.late) {
      const real = fun.world.village; window.folk.dispose();
      window.clock = { now: 54, awake: false, on() {}, wokenAt: real.wokenAt.bind(real) };
      window.late = new fun.villagers.HearthwickFolk(window.clock); fun.scene.add(window.late.root);
    }
    fun.hero.pos.copy(far);
    return Promise.all(Object.values(window.late.people).map((v) => v.arrive())).then(() => {
      while (window.clock.now < t) { window.clock.now += 1 / 30; window.late.update(1 / 30, far); }
      lens.aspect = c.width / c.height; lens.updateProjectionMatrix(); lens.position.set(x, d * 0.62, z + d * 0.78); lens.lookAt(new THREE.Vector3(x, 0.6, z)); lens.updateMatrixWorld();
      fun.tick(20);
      return c.toDataURL('image/jpeg', 0.9);
    });
  }, { t, x, z, d }));
  await browser.close();
  process.exit();
}
const spots = 'asleep' in flags ? { fire: [4.7, 4.3, 10], road: [1.4, 7.8, 11] } : { square: [-1, 1, 26], site: [14.6, -1.6, 12], foxes: [-9, 10, 13], table: [-3.5, -4, 13] };
for (const [name, [x, z, d]] of Object.entries(spots)) {
  savePicture(`${out}/hearthwick-${name}.jpg`, await page.evaluate(({ x, z, d }) => {
    const { fun, folk, lens } = window, c = fun.renderer.domElement;
    fun.hero.pos.set(x, 0, z);
    folk.update(0.05, new fun.THREE.Vector3(x, 0, z));
    lens.aspect = c.width / c.height; lens.updateProjectionMatrix();
    lens.position.set(x, d * 0.62, z + d * 0.78); lens.lookAt(new fun.THREE.Vector3(x, 0.6, z)); lens.updateMatrixWorld();
    fun.tick(20);
    return c.toDataURL('image/jpeg', 0.9);
  }, { x, z, d }));
}
await browser.close();
