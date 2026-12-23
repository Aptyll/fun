// Adds up what each map keeps on the graphics card: textures, models, and the pictures a frame is built from.
// Counts every allocation the game asks WebGL for, so it is exact for what was asked; a driver may round up or add padding.
// Usage: npm run build && node tools/memory.mjs [--map=autumn] [--size=1920x1080] [--tour] [--list] [--soft]
//   --tour   travels through all maps in one visit instead of opening each afresh, to see that memory comes back
//   --list   also prints the largest textures
//   --soft   the first seconds of a visit, before full textures arrive
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const ALL = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'];
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const [width, height] = (flags.size ?? '1920x1080').split('x').map(Number), maps = flags.map ? [flags.map] : ALL;

/** Runs in the page before the game: notes the size of everything WebGL is asked to keep. */
function watch() {
  const P = WebGL2RenderingContext.prototype, G = P, kept = new Map(), bound = new Map();
  let unit = 0;
  const BYTES = { [G.R8]: 1, [G.RG8]: 2, [G.RGB8]: 4, [G.RGBA8]: 4, [G.SRGB8_ALPHA8]: 4, [G.RGBA16F]: 8, [G.RG16F]: 4, [G.R16F]: 2, [G.R32F]: 4, [G.RGBA32F]: 16, [G.R11F_G11F_B10F]: 4,
    [G.DEPTH_COMPONENT16]: 2, [G.DEPTH_COMPONENT24]: 4, [G.DEPTH_COMPONENT32F]: 4, [G.DEPTH24_STENCIL8]: 4, [G.RGBA]: 4, [G.RED]: 1, [G.RGB]: 4,
    0x8dbb: 0.5, 0x8dbd: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f3: 1, 0x8c4c: 0.5, 0x8c4f: 1, 0x93b0: 1, 0x93d0: 1, 0x9278: 1, 0x9279: 1, 0x8236: 4, 0x8d70: 16, 0x9274: 0.5, 0x9275: 0.5 };
  const per = (f) => BYTES[f] ?? (console.warn('memory: unknown format', f), 4);
  const wrap = (name, note) => { const was = P[name]; P[name] = function (...a) { const r = was.apply(this, a); note.call(this, a, r); return r; }; };
  const key = (t) => (t >= G.TEXTURE_CUBE_MAP_POSITIVE_X && t <= G.TEXTURE_CUBE_MAP_NEGATIVE_Z ? G.TEXTURE_CUBE_MAP : t), at = (t) => bound.get(`${unit}/${key(t)}`);
  const note = (o, v) => { if (o) kept.set(o, v); };
  wrap('activeTexture', ([u]) => { unit = u; });
  wrap('bindTexture', ([t, o]) => bound.set(`${unit}/${t}`, o));
  wrap('bindBuffer', ([t, o]) => bound.set(`b${t}`, o));
  wrap('bindRenderbuffer', ([, o]) => bound.set('r', o));
  wrap('texStorage2D', ([t, levels, f, w, h]) => {
    let b = 0;
    for (let l = 0; l < levels; l++) b += Math.max(1, w >> l) * Math.max(1, h >> l) * per(f);
    note(at(t), { kind: 'texture', w, h, f, levels, bytes: b * (key(t) === G.TEXTURE_CUBE_MAP ? 6 : 1) });
  });
  wrap('texImage2D', ([t, l, f, ...r]) => {
    const o = at(t), [w, h] = r.length > 4 ? r : [r[2]?.width ?? 0, r[2]?.height ?? 0], was = kept.get(o) ?? { kind: 'texture', w: 0, h: 0, f, parts: {}, levels: 1, bytes: 0 };
    was.parts ??= {};
    was.parts[`${t}/${l}`] = w * h * per(f);
    if (!l) Object.assign(was, { w, h, f });
    was.bytes = Object.values(was.parts).reduce((a, b) => a + b, 0);
    note(o, was);
  });
  wrap('texStorage3D', ([t, levels, f, w, h, d]) => note(at(t), { kind: 'texture', w, h, f, levels, bytes: w * h * d * per(f) }));
  wrap('renderbufferStorage', ([, f, w, h]) => note(bound.get('r'), { kind: 'target', w, h, f, bytes: w * h * per(f) }));
  wrap('renderbufferStorageMultisample', ([, n, f, w, h]) => note(bound.get('r'), { kind: 'target', w, h, f, bytes: w * h * per(f) * Math.max(1, n) }));
  wrap('bufferData', ([t, d]) => note(bound.get(`b${t}`), { kind: 'model', bytes: typeof d === 'number' ? d : d?.byteLength ?? 0 }));
  wrap('framebufferTexture2D', ([, , , o]) => { const k = kept.get(o); if (k) k.kind = 'target'; });
  for (const n of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer']) wrap(n, ([o]) => kept.delete(o));
  window.memory = () => {
    const sum = { texture: 0, target: 0, model: 0 }, count = { texture: 0, target: 0, model: 0 };
    for (const v of kept.values()) { sum[v.kind] += v.bytes; count[v.kind]++; }
    const list = [...kept.values()].filter((v) => v.kind !== 'model').sort((a, b) => b.bytes - a.bytes).map((v) => `${v.kind} ${v.w}x${v.h} format 0x${v.f.toString(16)} ${(v.bytes / 2 ** 20).toFixed(1)} MB`);
    return { sum, count, list };
  };
}

const server = await serve(0), url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mb = (n) => `${(n / 2 ** 20).toFixed(0)} MB`.padStart(8);
const print = (name, { sum, count, list }) => {
  console.log(name.padEnd(12), 'textures', mb(sum.texture), `(${count.texture})`.padEnd(6), 'models', mb(sum.model), ' frame', mb(sum.target), ' total', mb(sum.texture + sum.target + sum.model));
  if (flags.list) { const n = new Map(); for (const l of list) n.set(l, (n.get(l) ?? 0) + 1); for (const [l, k] of [...n].slice(0, 25)) console.log('   ', k, 'x', l); }
};
const open = async (map) => {
  const page = await browser.newPage({ viewport: { width: 64, height: 36 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (/memory:/.test(m.text())) console.log(m.text()); });
  await page.addInitScript(watch);
  await page.goto(`${url}?still&squeeze&map=${map}${flags.soft ? '&soft=1' : ''}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
  return page;
};
/** Everything is sent to the card only once it is drawn, so every texture and model is sent first. */
const weigh = (page) => page.evaluate(async ([w, h]) => {
  const { fun } = window;
  await fun.quests.everyone(); fun.quests.update(0.03, 1);
  const { spawn } = fun.world.map;
  fun.shot({ x: spawn.x, z: spawn.z });
  const sent = new Set();
  for (const s of [fun.scene, fun.world.solid, fun.world.glow]) s.traverse((o) => { for (const m of [o.material].flat()) for (const t of Object.values(m ?? {})) if (t?.isTexture && !t.isRenderTargetTexture && t.image && !sent.has(t)) { sent.add(t); fun.renderer.initTexture(t); } });
  const small = window.memory();
  fun.pipe.setSize(w, h); // the picture at full size, without having to draw it
  for (const t of [fun.pipe.world, fun.pipe.ao, fun.pipe.air, ...fun.pipe.down]) fun.renderer.initRenderTarget(t);
  const r = window.memory();
  r.small = small.sum.target;
  return r;
}, [width, height]);

if (flags.tour) {
  const page = await open(maps[0]);
  for (const m of [...maps, maps[0]]) { await page.evaluate((m) => window.fun.travel(m), m); print(m, await weigh(page)); }
} else {
  const queue = [...maps], out = new Map(), worker = async () => { for (let m; (m = queue.shift());) { const page = await open(m); out.set(m, await weigh(page)); await page.close(); } };
  await Promise.all([worker(), worker()]);
  for (const m of maps) print(m, out.get(m));
}
await browser.close();
server.close();
