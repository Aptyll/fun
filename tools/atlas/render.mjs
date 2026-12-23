// First step of the travel map's painting: takes each place's landmark from the running game, with the ground position behind every pixel.
// Usage: npm run dev, then node tools/atlas/render.mjs [place ...] and python3 tools/atlas/paint.py [place ...]. Needs playwright. URL=http://localhost:5199/ for another port.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

// where to look, how far out, how steeply (degrees), and an hour when a map has several
const VIEWS = {
  autumn: { x: 2, z: -2.5, zoom: 1.7, low: 43 },
  hearthwick: { x: 0, z: -5.5, zoom: 2.15, low: 43, lit: true }, // as it is once its lamp burns; the map itself dims it until then
  bellfrost: { x: 22, z: -4.5, zoom: 1.6, low: 42 },
  moonwater: { x: -19, z: -1.5, zoom: 1.75, low: 44 },
  reach: { x: -17, z: -5, zoom: 1.75, low: 43 },
  // the hero alone, who stands on the map where the player is
  hero: { map: 'autumn', x: -1.2, z: 1.0, h: 0.45, zoom: 0.26, low: 38 },
  glasswood: { x: -5, z: -1.5, zoom: 1.6, low: 45 },
};
const OUT = 'shots/atlas', W = 1500, H = 1100;
mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

await Promise.all(Object.entries(VIEWS).filter(([id]) => !wanted.length || wanted.includes(id)).map(async ([id, view]) => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log(id, e.message));
  await page.goto(`${process.env.URL ?? 'http://localhost:5173/'}?still&map=${view.map ?? id}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 300000 });
  const { colour, where } = await page.evaluate((view) => {
    const { THREE, pipe, camera, renderer, hero, enemies } = window.fun;
    hero.root.visible = !!view.map;
    enemies.clear?.();
    if (view.lit) window.places.world.village?.settle();
    camera.far = 400;
    camera.updateProjectionMatrix();
    // the painting needs even light and focus from edge to edge
    pipe.mGrade.fragmentShader = pipe.mGrade.fragmentShader.replace(/float bl = .*;/, 'float bl = 0.0;').replace(/c \*= mix\(1\.0, 0\.36.*;/, '').replace(/c \+= \(h12.*;/, '');
    pipe.mGrade.needsUpdate = true;
    window.fun.shot({ ...view, t: 12 });
    const colour = document.querySelector('#view').toDataURL('image/png');
    const { width: w, height: h } = pipe.world, target = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType });
    const m = new THREE.ShaderMaterial({
      uniforms: { d: pipe.soft.tDepth, p: { value: camera.projectionMatrixInverse }, v: { value: camera.matrixWorld } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 u; uniform sampler2D d; uniform mat4 p,v; void main(){ float z=texture2D(d,u).r; vec4 q=p*vec4(vec3(u,z)*2.-1.,1.); q=v*vec4(q.xyz/q.w,1.); gl_FragColor=vec4(q.xyz, z<1. ? 1. : 0.); }',
    });
    const s = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
    s.children[0].frustumCulled = false;
    renderer.autoClear = true;
    renderer.setRenderTarget(target);
    renderer.render(s, new THREE.OrthographicCamera());
    const px = new Float32Array(w * h * 4);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
    let bytes = '';
    const raw = new Uint8Array(px.buffer);
    for (let i = 0; i < raw.length; i += 32768) bytes += String.fromCharCode(...raw.subarray(i, i + 32768));
    return { colour, where: btoa(bytes) };
  }, view);
  writeFileSync(`${OUT}/${id}.png`, Buffer.from(colour.split(',')[1], 'base64'));
  writeFileSync(`${OUT}/${id}.f32`, Buffer.from(where, 'base64'));
  console.log(id);
}));
await browser.close();
