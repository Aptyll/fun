// Temporary: what holds the first minute up on GitHub's machines. Usage: node tools/_early.mjs none|send|prepare|grain|all
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url), { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })(), off = process.argv[2] ?? 'none';
const s = await serve(0), b = await chromium.launch({ channel: process.env.CHECK_BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
console.log(b.version());
await p.addInitScript((off) => {
  window.__off = off; window.ev = []; window.notes = [];
  const ask = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => ask((n) => { const t = performance.now(); f(n); ev.push(['frame', t, performance.now() - t]); });
  const gl = WebGL2RenderingContext.prototype;
  for (const k of Object.getOwnPropertyNames(gl)) { if (typeof Object.getOwnPropertyDescriptor(gl, k).value !== 'function') continue; const o = gl[k]; gl[k] = function (...a) { const t = performance.now(), r = o.apply(this, a), d = performance.now() - t; if (d > 3 || k === 'linkProgram' || k === 'getProgramParameter') ev.push([k + (k === 'getProgramParameter' ? a[1] : ''), t, d]); if (d > 300) notes.push(`${(t / 1000).toFixed(1)}s ${k} ${d | 0} ms ${new Error().stack.split('\n').slice(2, 9).map((l) => /at (\S+)/.exec(l)?.[1]).join('<')}`); return r; }; }
  const post = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { ev.push([`post ${m?.job?.make ?? 'other'}`, performance.now(), 0]); return post.call(this, m, ...r); };
}, off);
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1), step = (n) => console.log(at(), n);
await p.goto(`http://127.0.0.1:${s.address().port}/?debug`); await p.waitForFunction(() => window.fun && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000, polling: 100 }); step('started');
await p.evaluate(() => { const { shadow } = places.sun; shadow.mapSize.set(256, 256); shadow.map?.dispose(); shadow.map = null; });
for (let i = 0; i < 8 && await p.evaluate(() => !!document.querySelector('.ui-screen:not([hidden]):not([inert])')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(1500); } step('title left');
await p.waitForTimeout(1000);
for (let i = 0; i < 12 && await p.evaluate(() => fun.stage.on); i++) { await p.keyboard.press('Space'); await p.waitForTimeout(1500); } step('scene skipped');
await p.keyboard.down('KeyD'); await p.waitForFunction((x) => fun.hero.pos.x > x + 0.3, await p.evaluate(() => fun.hero.pos.x), { timeout: 80000, polling: 100 }).catch(() => step('never walked')); step('walked');
console.log(await p.evaluate(() => { const out = [], end = performance.now(); for (let a = 0; a < end; a += 4000) { const by = {}; for (const [k, t, d] of ev) if (t >= a && t < a + 4000) { (by[k] ??= [0, 0])[0]++; by[k][1] += d; } out.push(`${a / 1000}s ` + Object.entries(by).sort((x, y) => y[1][1] - x[1][1]).slice(0, 9).map(([k, v]) => `${k} x${v[0]} ${v[1] | 0}ms`).join(', ')); } return [...out, ...notes.slice(0, 50)].join('\n'); }));
await b.close(); s.close();
