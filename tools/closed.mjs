// Finds models that are closed bodies, with no parts as thin as paper. The game draws only their near side (src/world/closed.ts).
// Usage: node tools/closed.mjs [--write] [model ...]   (all models without names, about a minute; needs playwright and a running `npm run dev`)
// Compares each model drawn from both sides and from the front alone. Whole patches that differ are thin sheets or holes. Fails if the list is wrong; --write renews it.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { flags, names, openBrowser, openGame } from './lib/game.mjs';
const FILE = 'src/world/closed.ts', DIRS = ['', 'enemies/', 'finds/', 'worn/'];
const all = names.length ? names : DIRS.flatMap((d) => readdirSync(`public/models/${d}`).filter((f) => f.endsWith('.glb')).map((f) => d + f.slice(0, -4)));
const listed = new Set(readFileSync(FILE, 'utf8').match(/`([^`]*)`/)[1].split(/\s+/).filter(Boolean));
const browser = await openBrowser(), page = await openGame(browser, 'still&map=autumn', { width: 200, height: 200 });
const open = await page.evaluate(async (all) => {
  const { kit } = await import('/src/world/assets.ts'), { THREE } = window.fun, N = 200, out = {};
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }), gl = renderer.getContext(), skin = new THREE.MeshNormalMaterial();
  renderer.setSize(N, N, false);
  const draw = (scene, camera, side) => {
    skin.side = side; skin.needsUpdate = true;
    renderer.render(scene, camera);
    const b = new Uint8Array(N * N * 4);
    gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, b);
    return b;
  };
  for (const name of all) {
    const thin = [];
    for (const [part, geo] of Object.entries((await kit(name, {}, 1, true)).geo)) {
      geo.computeBoundingSphere();
      const { center, radius: r } = geo.boundingSphere, scene = new THREE.Scene().add(new THREE.Mesh(geo, skin)), camera = new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 4);
      let wrong = 0, seen = 0;
      for (let v = 0; v < 6; v++) { // from as high up as the game's camera, all the way round
        camera.position.setFromSphericalCoords(r * 2, 0.75, v * 1.05).add(center); camera.lookAt(center);
        const both = draw(scene, camera, THREE.DoubleSide), front = draw(scene, camera, THREE.FrontSide), off = new Uint8Array(N * N);
        for (let i = 0; i < N * N; i++) {
          let d = 0;
          for (let c = 0; c < 3; c++) d += Math.abs(both[i * 4 + c] - front[i * 4 + c]);
          off[i] = +(d > 30); seen += +(both[i * 4] + both[i * 4 + 1] + both[i * 4 + 2] > 0);
        }
        for (let i = N; i < N * N - N; i++) wrong += off[i] & off[i - 1] & off[i + 1] & off[i - N] & off[i + N]; // lone dots along an edge don't count
      }
      if (wrong / seen > 0.0005) thin.push(part);
    }
    out[name] = thin;
  }
  return out;
}, all);
await browser.close();
const closed = all.filter((n) => !open[n].length);
if ('write' in flags) {
  const list = [...new Set([...listed].filter((n) => !(n in open)).concat(closed))].sort(), rows = [''];
  for (const n of list) { if (rows.at(-1).length + n.length > 150) rows.push(''); rows[rows.length - 1] += `${rows.at(-1) ? ' ' : ''}${n}`; }
  writeFileSync(FILE, readFileSync(FILE, 'utf8').replace(/`[^`]*`/, () => `\`\n${rows.map((r) => `  ${r}`).join('\n')}\n\``));
  console.log(`${list.length} closed models written to ${FILE}`);
} else {
  const holes = all.filter((n) => listed.has(n) && open[n].length), more = closed.filter((n) => !listed.has(n));
  for (const n of holes) console.log(`FAIL ${n} would show holes: ${open[n].join(', ')}`);
  if (more.length) console.log(`Closed but not listed yet: ${more.join(' ')}`);
  console.log(holes.length ? 'Run again with --write' : `ok   ${closed.length} of ${all.length} models are closed`);
  process.exitCode = holes.length ? 1 : 0;
}
