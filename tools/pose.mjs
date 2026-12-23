// Saves the hero, posed as the game shows it, to shots/hero-posed.glb for concept renders.
// Usage: node tools/pose.mjs   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto('http://localhost:5173/?still');
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
const data = await page.evaluate(async () => {
  const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const { THREE, hero } = window.fun, dt = 1 / 60, still = new THREE.Vector3();
  hero.place(-1.2, 1, 0);
  for (let i = 0; i < 150; i++) hero.update(dt, i * dt, still);
  hero.root.updateMatrixWorld(true);
  const out = new THREE.Group(), home = new THREE.Matrix4().makeTranslation(-hero.pos.x, -hero.pos.y, -hero.pos.z), v = new THREE.Vector3();
  hero.root.traverse((m) => {
    if (!m.isMesh || !m.visible) return;
    const g = new THREE.BufferGeometry(), n = m.geometry.attributes.position.count, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(home).toArray(p, i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('uv', m.geometry.attributes.uv);
    g.setIndex(m.geometry.index);
    g.computeVertexNormals();
    const k = m.material, mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: k.map, normalMap: k.normalMap, roughnessMap: k.roughnessMap, metalnessMap: k.metalnessMap, emissiveMap: k.emissiveMap, emissive: 0xffffff, side: THREE.DoubleSide }));
    mesh.name = 'hero_part';
    out.add(mesh);
  });
  const buf = new Uint8Array(await new GLTFExporter().parseAsync(out, { binary: true }));
  let s = '';
  for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
  return btoa(s);
});
mkdirSync('shots', { recursive: true });
writeFileSync('shots/hero-posed.glb', Buffer.from(data, 'base64'));
await browser.close();
