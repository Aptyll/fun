// Contact sheets of the villagers in the game, close up: how they stand, walk, feel and gesture. Needs a running `npm run dev`.
// Usage: node tools/villagers.mjs line|faces|gestures|walk|carry|sew|pair|embrace|poses [--who=nell,posy] [--map=amber] [--out=shots] [--size=420x420] [--grey]
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

const kinds = names.length ? names : ['line'], out = flags.out ?? 'shots';
const browser = await openBrowser();
const page = await openGame(browser, `still${flags.map ? `&map=${flags.map}` : ''}`, size('420x420'));
await page.evaluate(async ({ who, grey }) => {
  const { fun } = window, { THREE } = fun, { Villager } = await import('/src/villagers/villager.ts'), { PEOPLE } = await import('/src/villagers/people.ts');
  fun.enemies.clear();
  const lens = new THREE.PerspectiveCamera(27, 1, 0.1, 400), draw = fun.pipe.render.bind(fun.pipe), hero = fun.hero.pos.clone();
  let own = false, clock = 12;
  fun.pipe.render = (s, fx, cam, focus) => draw(s, fx, own ? lens : cam, focus);
  const cast = {};
  await Promise.all((who ?? Object.keys(PEOPLE).join()).split(',').map(async (id) => {
    const v = (cast[id] = new Villager(PEOPLE[id], hero.x, hero.z, 0));
    fun.scene.add(v.root);
    v.visible = false;
    await v.arrive();
  }));
  const run = (s, each) => { for (let i = 0, n = Math.max(1, Math.round(s * 60)); i < n; i++) { clock += 1 / 60; each?.(i / 60); for (const v of Object.values(cast)) v.update(1 / 60); } };
  /** Draws what is there now into square `i` of the sheet. */
  let sheet, pen, cols, w, h;
  const open = (n, across) => { const c = fun.renderer.domElement; cols = across; w = c.width; h = c.height; sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * Math.ceil(n / cols); pen = sheet.getContext('2d'); if (grey) pen.filter = 'grayscale(1)'; pen.font = '20px sans-serif'; };
  const snap = (i, label = '') => { pen.drawImage(fun.renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h); pen.fillStyle = '#fff'; pen.fillText(label, (i % cols) * w + 10, Math.floor(i / cols) * h + 24); };
  /** Looks at `at` from `far` metres away, `turn` radians round it and `rise` up. */
  const look = (at, far, turn = 0.5, rise = 0.12, fov = 27) => {
    const c = fun.renderer.domElement;
    lens.fov = fov; lens.aspect = c.width / c.height; lens.updateProjectionMatrix();
    lens.position.set(at.x + Math.sin(turn) * Math.cos(rise) * far, at.y + Math.sin(rise) * far, at.z + Math.cos(turn) * Math.cos(rise) * far);
    lens.lookAt(at); lens.updateMatrixWorld();
    own = true;
    fun.frame(at.x, at.z, 0.5, clock);
  };
  const game = (x, z, zoom) => { own = false; fun.frame(x, z, zoom, clock); };
  const only = (...ids) => { for (const [id, v] of Object.entries(cast)) { v.visible = ids.includes(id); v.place(hero.x, hero.z, 0); v.be('stand'); v.work(); v.mood('plain'); v.speaking = false; v.lookAt(); } fun.hero.root && (fun.hero.root.visible = false); };
  const mid = (v, k = 0.5) => new THREE.Vector3(v.pos.x, v.pos.y + v.body.data.height * k, v.pos.z);
  window.kit = { fun, THREE, Villager, PEOPLE, cast, run, open, snap, look, game, only, mid, hero, sheet: () => sheet.toDataURL('image/jpeg', 0.9) };
}, { who: flags.who, grey: 'grey' in flags });

const make = {
  /** Everybody side by side with the hero, as the game shows them. */
  line: () => {
    const { fun, cast, hero, open, snap, run, game } = window.kit, all = Object.values(cast);
    open(2, 2);
    fun.hero.place(hero.x, hero.z, 0.3); fun.hero.root.visible = true;
    all.forEach((v, i) => { v.visible = true; const k = i + (i >= all.length / 2 ? 1 : 0) - all.length / 2; v.place(hero.x + k * 1.35, hero.z + 0.1 * (i % 2), 0.2); });
    run(1.5);
    for (const [i, z] of [1, 0.42].entries()) { game(hero.x, hero.z, z); snap(i); }
  },
  /** Every mood of every face, and talking. */
  faces: () => {
    const { cast, open, snap, run, look, only, mid } = window.kit, moods = ['plain', 'glad', 'sad', 'worried', 'surprised', 'talk'], ids = Object.keys(cast);
    open(ids.length * moods.length, moods.length);
    ids.forEach((id, r) => moods.forEach((m, c) => {
      const v = cast[id];
      only(id);
      if (m === 'talk') v.speaking = true; else v.mood(m);
      const at = mid(v, 0.86), eye = at.clone(); eye.z += 5; eye.x += 1.4;
      v.lookAt(eye);
      run(1.4 + (m === 'talk' ? 0.23 : 0));
      look(at, v.body.data.height * 1.05, 0.42, 0.08);
      snap(r * moods.length + c, `${id} ${m}`);
    }));
  },
  gestures: async () => {
    const { cast, open, snap, run, look, only, mid } = window.kit, { GESTURES } = await import('/src/villagers/poses.ts'), all = Object.keys(GESTURES), ids = Object.keys(cast), id = ids[0];
    open(all.length, 6);
    all.forEach((g, i) => { const v = cast[ids[i % ids.length]]; only(ids[i % ids.length]); run(0.5); v.gesture(g); run(GESTURES[g].length * 0.45); look(mid(v), v.body.data.height * 3.3, 0.6, 0.18); snap(i, g); });
  },
  poses: async () => {
    const { cast, open, snap, run, look, only, mid } = window.kit, { WORKS } = await import('/src/villagers/poses.ts'), all = ['stand', 'sit', 'kneel', ...Object.keys(WORKS)], ids = Object.keys(cast);
    open(all.length * ids.length, 7);
    ids.forEach((id, r) => all.forEach((s, c) => { only(id); if (s in WORKS) cast[id].work(s); else cast[id].be(s, 0.46); run(1.9); look(mid(cast[id], 0.45), cast[id].body.data.height * 3.3, 0.8, 0.15); snap(r * all.length + c, s); }));
  },
  /** One walking and one running stride of each, from the side. */
  walk: () => {
    const { cast, open, snap, run, look, only, mid } = window.kit, ids = Object.keys(cast), n = 4;
    open(ids.length * n * 2, n * 2);
    ids.forEach((id, r) => [false, true].forEach((fast, k) => {
      only(id);
      const v = cast[id];
      v.walkTo(v.pos.x, v.pos.z + 30, { run: fast });
      v.v = fast ? v.m.run : v.m.walk; // up to speed at once, before the paving ends
      run(0.1);
      for (let i = 0; i < n; i++) { run(fast ? 0.09 : 0.16); look(mid(v), v.body.data.height * 3.2, 1.35, 0.1); snap(r * n * 2 + k * n + i, `${id} ${fast ? 'run' : 'walk'}`); }
    }));
  },
  /** What people carry: a duck under an arm and held out, a lantern, a basket. */
  carry: async () => {
    const { cast, open, snap, run, look, only } = window.kit, { thing } = await import('/src/villagers/things.ts'), { corin, posy, nell, linden } = cast;
    open(8, 4);
    const show = (i, who, label) => { run(0.8); look(who.pos.clone().setY(who.pos.y + who.def.height * 0.55), who.def.height * 2.7, i % 2 ? -0.5 : 0.6, 0.18); snap(i, label); };
    const duck = await thing('duck'), lamp = await thing('lantern'), apples = await thing('basket');
    only('posy'); posy.carry(duck, 'under'); posy.work('underarm'); show(0, posy, 'under her arm'); show(1, posy, 'under her arm');
    posy.carry(duck, 'both'); posy.work('offer'); show(2, posy, 'held out');
    posy.work('clutch'); show(3, posy, 'held close'); posy.drop(duck);
    only('corin'); corin.carry(duck, 'both'); corin.work('clutch'); corin.mood('sad'); show(4, corin, 'Corin has it'); corin.drop(duck);
    only('linden'); linden.carry(lamp, 'hang'); linden.work('lantern'); show(5, linden, 'lantern'); linden.drop(lamp);
    only('nell'); nell.carry(apples, 'both'); nell.work('basket'); show(6, nell, 'basket');
    nell.walkTo(nell.pos.x, nell.pos.z + 5); show(7, nell, 'walking with it');
  },
  /** Nib sews with a needle as long as her arm: eight moments of one stitch. */
  sew: async () => {
    const { cast, open, snap, run, look, only } = window.kit, { thing } = await import('/src/villagers/things.ts'), { nib } = cast;
    open(8, 4); only('nib');
    nib.carry(await thing('needle'), 'along'); nib.be('sit', 0.3); nib.work('sew'); run(1.2);
    for (let i = 0; i < 8; i++) { run(0.4); look(nib.pos.clone().setY(nib.pos.y + 0.5), 3.6, 1.0, 0.15); snap(i); }
  },
  /** Hale and Nib with a roof rib between them, straight on and round a corner. */
  pair: async () => {
    const { cast, open, snap, look, only, THREE, fun } = window.kit, { thing } = await import('/src/villagers/things.ts'), { Pair } = await import('/src/villagers/pair.ts'), { hale, nib } = cast, rib = await thing('rib');
    open(6, 3);
    only('hale', 'nib');
    const { x, z } = hale.pos, mid = new THREE.Vector3();
    hale.place(x, z, Math.PI / 2);
    const two = new Pair(hale, nib, rib);
    fun.scene.add(rib);
    hale.walkTo(x + 4, z + 3, { via: [{ x: x + 2.4, z }] });
    for (let i = 0; i < 6; i++) { for (let k = 0; k < 42; k++) two.update(1 / 60); mid.copy(hale.pos).add(nib.pos).multiplyScalar(0.5); mid.y += 1.1; look(mid, 9.5, i < 3 ? 0.35 : 0.7, 0.22); snap(i); }
    rib.removeFromParent();
  },
  /** Posy sees her father, holds out the duck, and goes into his arms by herself. */
  embrace: async () => {
    const { cast, open, snap, run, look, only, THREE } = window.kit, { thing } = await import('/src/villagers/things.ts'), { corin, posy } = cast, duck = await thing('duck');
    open(12, 4);
    only('corin', 'posy');
    const { x, z } = corin.pos, at = new THREE.Vector3(x, corin.pos.y + 0.75, z + 0.8);
    corin.place(x, z, 0); posy.place(x, z + 2, Math.PI);
    corin.lookAt(posy); posy.lookAt(corin); posy.carry(duck, 'under'); posy.work('underarm'); corin.mood('surprised');
    const shot = (i, s, turn = 1.35, far = 6) => { run(s); look(at, far, turn, 0.15); snap(i); };
    shot(0, 1);
    corin.be('kneel'); posy.carry(duck, 'both'); posy.work('offer'); posy.mood('glad'); shot(1, 1);
    corin.gesture('take'); corin.mood('sad'); shot(2, 0.7);
    posy.drop(duck); posy.work(); corin.carry(duck, 'both'); shot(3, 0.6);
    corin.drop(duck); window.kit.fun.scene.add(duck); duck.position.set(x + 0.5, corin.pos.y + 0.14, z + 0.35); duck.rotation.y = 0.6;
    corin.embrace(posy); corin.mood('glad'); posy.lookAt(); corin.lookAt();
    shot(4, 0.35); shot(5, 0.3); shot(6, 0.3); shot(7, 0.35); shot(8, 0.4); shot(9, 0.8); shot(10, 0.3, 0.3, 5); shot(11, 0.3, 2.6, 5);
  },
};
await Promise.all(kinds.map(async (kind) => {
  if (!make[kind]) throw new Error(`No such sheet: ${kind}. There are ${Object.keys(make).join(', ')}.`);
}));
for (const kind of kinds) { await page.evaluate(make[kind]); savePicture(`${out}/villagers-${kind}.jpg`, await page.evaluate(() => window.kit.sheet())); console.log(`${out}/villagers-${kind}.jpg`); }
await browser.close();
