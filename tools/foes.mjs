// Stands the jointed enemies in a real map beside the hero, to judge them in the game's own light. Saved to shots/foes-<map>-<n>.jpg.
// Usage: node tools/foes.mjs [--map=autumn] [--x=-12 --z=4] [--zoom=0.7] [--size=1600x900] [--out=shots] name[:dx,dz[,turn[,joint=x/y/z ...]]] ...
//   dx, dz: metres from the hero; turn and joint angles in degrees. Needs playwright and a running `npm run dev`.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const foes = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => {
  const [name, rest = ''] = a.split(':'), v = rest.split(',');
  return { name, dx: +(v[0] || 2), dz: +(v[1] || 0), turn: +(v[2] || 0), pose: v.slice(3).map((p) => { const [j, r] = p.split('='); return [j, r.split('/').map(Number)]; }) };
});
const [width, height] = (flags.size ?? '1600x900').split('x').map(Number), out = flags.out ?? 'shots', map = flags.map ?? 'autumn';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&map=${map}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
const data = await page.evaluate(async ({ foes, x, z, zoom, fx, fz, h }) => {
  const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const { patch } = await import('/src/render/material.ts');
  const { scene, hero, THREE } = window.fun, rad = THREE.MathUtils.degToRad, seen = {};
  for (const f of foes) {
    const root = (seen[f.name] ??= await new GLTFLoader().loadAsync(`/models/enemies/${f.name}.glb`)).scene.clone(true);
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
writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
console.log(file);
await browser.close();
