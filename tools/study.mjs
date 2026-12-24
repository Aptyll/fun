// Shows character studies that are not in the public game (art/study/) beside today's figures and the hero, in the game's own light. Saved to shots/study-<view>.jpg.
// Usage: node tools/study.mjs [close|play|jaw|strike|fire|corin|face|walk|spot] [--dir=art/study] [--x=-12 --z=4] [--size=1600x900] [--out=shots]. Needs a running `npm run dev`.
//   The folder holds enemies/scrapjaw.glb and villagers/corin.glb with corin.json, as tools/blender/warden_*.py --bake writes them.
import { readFileSync } from 'node:fs';
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';

const dir = flags.dir ?? 'art/study', out = flags.out ?? 'shots', kinds = names.length ? names : ['close', 'play'];
const files = { 'enemies/study-scrapjaw.glb': 'enemies/scrapjaw.glb', 'folk/study-corin.glb': 'villagers/corin.glb', 'folk/study-corin.json': 'villagers/corin.json' };
const browser = await openBrowser();
const page = await openGame(browser, `still&map=${flags.map ?? 'autumn'}`, {
  ...size('1600x900'),
  before: (p) => p.route(/models\/(enemies|folk)\/study-/, (r) => {
    const key = Object.keys(files).find((k) => r.request().url().includes(k));
    return r.fulfill({ body: readFileSync(`${dir}/${files[key]}`), contentType: key.endsWith('json') ? 'application/json' : 'model/gltf-binary' });
  }),
});
await page.evaluate(async ({ x, z }) => {
  const { fun } = window, { THREE, scene, hero } = fun, rad = THREE.MathUtils.degToRad;
  const { openModel } = await import('/src/world/model.ts'), { patch } = await import('/src/render/material.ts');
  const { Villager } = await import('/src/villagers/villager.ts'), { PEOPLE } = await import('/src/villagers/people.ts');
  fun.enemies.clear();
  const floor = hero.constructor.floor, lens = new THREE.PerspectiveCamera(24, 1, 0.1, 400), draw = fun.pipe.render.bind(fun.pipe);
  let own = false, clock = 12;
  fun.pipe.render = (s, fx, cam, focus) => draw(s, fx, own ? lens : cam, focus);
  const machine = async (name) => {
    const root = (await openModel(`enemies/${name}`, true)).scene;
    root.traverse((o) => {
      if (o.isMesh) { if (!o.material.userData.dressed) { o.material.emissiveIntensity = 3.2; patch(o.material, { hero: true }); o.material.userData.dressed = true; } o.castShadow = o.receiveShadow = true; o.userData.rest = o.position.clone(); }
      if (o.userData.spare) o.visible = false;
    });
    scene.add(root);
    return root;
  };
  const cast = { oldJaw: await machine('scrapjaw'), newJaw: await machine('study-scrapjaw') };
  const look = PEOPLE.corin;
  cast.oldCorin = new Villager(look, x, z, 0);
  cast.newCorin = new Villager({ ...look, model: 'study-corin', height: 1.95, manner: { ...look.manner, stoop: 0.02, lean: 0.06 } }, x, z, 0);
  for (const v of [cast.oldCorin, cast.newCorin]) { scene.add(v.root); await v.arrive(); }
  cast.newCorin.root.traverse((o) => { if (o.material?.emissiveMap) o.material.emissiveIntensity = 2.4; });
  // the study's own poses: degrees about Blender's axes, and metres
  const POSES = {
    stand: { body: [0, 0, -16], chest: [-2, 0, 10], head: [4, 0, 18], leg_l: [-10, -7, 6], shin_l: [6, 0, 0], leg_r: [10, 9, -14], shin_r: [2, 0, 0], arm_l: [6, -8, 4], hand_l: [-18, 0, 0], arm_r: [2, 20, 0], hand_r: [-24, 0, 40], jaw: [-10, 0, 0] },
    fire: { body: [10, 0, 0, 0, 0, -0.20], chest: [12, 0, 0], head: [-14, 0, 0], leg_l: [-34, -14, 10], shin_l: [46, 0, 0], leg_r: [-10, 14, -12], shin_r: [34, 0, 0], arm_l: [-6, -26, 0], hand_l: [-46, 0, 0], arm_r: [10, 34, 0], hand_r: [-20, 0, 0], shell_l: [34, -20, 0], shell_r: [34, 20, 0], tail_l: [16, -9, 0], tail_r: [16, 9, 0], mortar: [0, 0, 0, 0.128, -0.030, 0.552] },
    bite: { body: [-6, 0, 26], chest: [-8, 0, 16], head: [8, 0, -34], leg_l: [-26, -4, 0], shin_l: [24, 0, 0], leg_r: [20, 8, -10], shin_r: [8, 0, 0], arm_l: [-34, -22, 0], hand_l: [-50, 0, 0], arm_r: [28, 62, 0], hand_r: [-88, 0, 10], jaw: [-52, 0, 0] },
  };
  const pose = (root, name) => root.traverse((o) => {
    if (!o.userData.rest) return;
    const [a, b, c, dx = 0, dy = 0, dz = 0] = POSES[name][o.name] ?? [0, 0, 0];
    o.rotation.set(rad(a), rad(c), rad(-b), 'YZX');
    o.position.copy(o.userData.rest).add(new THREE.Vector3(dx, dz, -dy));
  });
  /** Feet on the ground, whatever the pose. */
  const ground = (root, px, pz) => {
    root.position.set(px, 0, pz); root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const n of ['shin_l', 'shin_r']) { const o = root.getObjectByName(n); if (o) box.expandByObject(o, true); }
    root.position.y = floor(px, pz) - (box.isEmpty() ? 0 : box.min.y);
  };
  const put = (who, dx, dz, turn, as = 'stand') => {
    const o = cast[who];
    if (o instanceof Villager) { o.visible = true; o.place(x + dx, z + dz, rad(turn)); o.be('stand'); for (let i = 0; i < 90; i++) o.update(1 / 60); return; }
    o.visible = true; o.rotation.y = rad(turn);
    if (who === 'newJaw') {
      for (const n of ['hand_r', 'jaw']) { const m = o.getObjectByName(n); m.material = m.userData.own ??= m.material.clone(); patch(m.material, { hero: true }); m.material.emissiveIntensity = as === 'bite' ? 3.2 : 0.12; } // the shear lights up only for its strike
      pose(o, as); ground(o, x + dx, z + dz);
    } else o.position.set(x + dx, floor(x + dx, z + dz), z + dz);
  };
  const clear = () => { for (const o of Object.values(cast)) o.visible = false; hero.root.visible = false; };
  const heroAt = (dx, dz, turn) => { hero.root.visible = true; hero.place(x + dx, z + dz, rad(turn)); for (let i = 0; i < 30; i++) hero.update(1 / 60, clock, new THREE.Vector3()); };
  const near = (dx, dz, h, far, turn, rise, fov = 24) => {
    const c = fun.renderer.domElement, at = new THREE.Vector3(x + dx, floor(x + dx, z + dz) + h, z + dz), a = rad(turn), e = rad(rise);
    lens.fov = fov; lens.aspect = c.width / c.height; lens.updateProjectionMatrix();
    lens.position.set(at.x + Math.sin(a) * Math.cos(e) * far, at.y + Math.sin(e) * far, at.z + Math.cos(a) * Math.cos(e) * far);
    lens.lookAt(at); lens.updateMatrixWorld();
    own = true; fun.frame(at.x, at.z, 0.5, clock);
  };
  const play = (dx, dz, zoom) => { own = false; fun.frame(x + dx, z + dz, zoom, clock); };
  window.study = { x, cast, put, clear, heroAt, near, play, snap: () => fun.renderer.domElement.toDataURL('image/jpeg', 0.94) };
}, { x: +(flags.x ?? -12), z: +(flags.z ?? 4) });

const VIEWS = {
  close: () => { const s = window.study; s.clear(); s.put('oldJaw', -3.4, 0, 20); s.put('newJaw', -1.2, 0, 15); s.heroAt(0.7, 0, 10); s.put('newCorin', 2.2, 0, 0); s.put('oldCorin', 3.5, 0, 0); s.near(-0.1, 0, 1.35, 12, 0, 8); return s.snap(); },
  play: () => { const s = window.study; s.clear(); s.put('oldJaw', -4.2, -0.6, 40); s.put('newJaw', -1.9, 0, 40); s.heroAt(0, 0.4, 40); s.put('newCorin', 1.8, 0, 30); s.put('oldCorin', 3.6, -0.6, 30); s.play(0, 0, 1); return s.snap(); },
  spot: () => { const s = window.study; s.clear(); s.heroAt(0, 0, 0); s.play(0, 0, 1.6); return s.snap(); },
  strike: () => { const s = window.study; s.clear(); s.put('newJaw', 0, 0, 30, 'bite'); s.near(0, 0, 1.45, 8.2, 0, 10); return s.snap(); },
  fire: () => { const s = window.study; s.clear(); s.put('newJaw', 0, 0, 30, 'fire'); s.near(0, 0, 1.45, 8.2, 0, 10); return s.snap(); },
  walk: () => {
    const { cast, clear, put, near, snap } = window.study, v = cast.newCorin;
    clear(); put('newCorin', -1, 0, 90); v.walkTo(v.pos.x + 8, v.pos.z); v.v = v.m.walk;
    for (let i = 0; i < 40; i++) v.update(1 / 60);
    near(v.pos.x - window.study.x, 0, 1.3, 8, 20, 8); return snap();
  },
  jaw: () => { const s = window.study; s.clear(); s.put('newJaw', 0, 0, 20); s.near(0, 0, 1.45, 8.2, 0, 10); return s.snap(); },
  corin: () => { const s = window.study; s.clear(); s.put('newCorin', 0, 0, 14); s.near(0, 0, 1.3, 8, 0, 8); return s.snap(); },
  face: () => { const s = window.study; s.clear(); s.put('newCorin', 0, 0, 12); for (let i = 0; i < 50; i++) s.cast.newCorin.update(1 / 60); s.near(0, 0, 1.76, 2.3, -12, 3); return s.snap(); },
};
for (const k of kinds) {
  const file = `${out}/study-${flags.as ?? k}.jpg`;
  savePicture(file, await page.evaluate(VIEWS[k]));
  console.log(file);
}
await browser.close();
