// Stands the jointed enemies in a real map beside the hero, to judge them in the game's own light. Saved to shots/foes-<map>-<n>.jpg.
// Usage: node tools/foes.mjs [--map=autumn] [--x=-12 --z=4] [--zoom=0.7] [--size=1600x900] [--out=shots] name[:dx,dz[,turn[,joint=x/y/z ...]]] ...
//   dx, dz: metres from the hero; turn and joint angles in degrees. Needs playwright and a running `npm run dev`.
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';
const foes = names.map((a) => {
  const [name, rest = ''] = a.split(':'), v = rest.split(',');
  return { name, dx: +(v[0] || 2), dz: +(v[1] || 0), turn: +(v[2] || 0), pose: v.slice(3).map((p) => { const [j, r] = p.split('='); return [j, r.split('/').map(Number)]; }) };
});
const { width, height } = size('1600x900'), out = flags.out ?? 'shots', map = flags.map ?? 'autumn';
const browser = await openBrowser();
const page = await openGame(browser, `still&map=${map}`, { width, height });
const data = await page.evaluate(async ({ foes, x, z, zoom, fx, fz, h }) => {
  const { openModel } = await import('/src/world/model.ts');
  const { patch } = await import('/src/render/material.ts');
  const { scene, hero, THREE } = window.fun, rad = THREE.MathUtils.degToRad, seen = {};
  for (const f of foes) {
    const root = (seen[f.name] ??= await openModel(`enemies/${f.name}`, true)).scene.clone(true);
    root.traverse((o) => {
      if (o.isMesh) {
        if (!o.material.userData.dressed) { o.material.emissiveIntensity = 3.2; patch(o.material, { hero: true }); o.material.userData.dressed = true; }
        o.castShadow = o.receiveShadow = true;
      }
      if (o.userData.spare) o.visible = false;
    });
    for (const [j, r] of f.pose) { const o = root.getObjectByName(j); if (!o) throw new Error(`${f.name} has no ${j}`); if (o.userData.spare) o.visible = true; o.rotation.set(...r.map(rad)); }
    root.position.set(x + f.dx, hero.constructor.floor(x + f.dx, z + f.dz), z + f.dz);
    root.rotation.y = rad(f.turn);
    scene.add(root);
  }
  window.fun.shot({ x, z, h, zoom, fx, fz });
  return document.querySelector('#view').toDataURL('image/jpeg', 0.93);
}, { foes, x: +(flags.x ?? -12), z: +(flags.z ?? 4), h: +(flags.h ?? 1.5), zoom: +(flags.zoom ?? 0.7), fx: +(flags.fx ?? flags.x ?? -12), fz: +(flags.fz ?? flags.z ?? 4) });
const file = `${out}/foes-${flags.as ?? map}.jpg`;
savePicture(file, data);
console.log(file);
await browser.close();
