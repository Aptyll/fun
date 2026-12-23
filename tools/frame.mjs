// Measures the processor's work per frame in a big fight: the live game with everything but the drawing itself, which this machine would do in software.
// It plays the same fight every time (seeded), so two versions can be compared. Times are this machine's; compare them with each other only.
// Usage: node tools/frame.mjs [--url=http://localhost:5173/] [--maps=autumn,reach] [--frames=900] [--slow=1] [--boss] [--profile=8]
//   --slow=4 imitates a processor four times slower; --boss fights the map's boss instead; --profile=20 lists the 20 dearest functions,
//   --spikes=6 what filled the 6 slowest frames, and --garbage=20 who made the most short-lived memory.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const maps = (flags.maps ?? 'autumn,bellfrost,moonwater,reach,glasswood').split(','), frames = Number(flags.frames ?? 900), top = Number(flags.profile ?? 0), spikes = Number(flags.spikes ?? 0), garbage = Number(flags.garbage ?? 0), out = [];

/** Runs before the page's own scripts: a fixed seed, frames on request, and drawing that can be switched off. */
const prepare = () => {
  let a = 1234567;
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ask = window.requestAnimationFrame.bind(window), wait = [];
  window.bench = { held: false, wait, reseed() { a = 99; } };
  window.requestAnimationFrame = (f) => (window.bench.held ? wait.push(f) : ask(f));
  const gl = WebGL2RenderingContext.prototype;
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer', 'readPixels', 'generateMipmap']) {
    const f = gl[n];
    gl[n] = function (...v) { if (!window.bench.held) return f.apply(this, v); };
  }
};

for (const map of maps) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), cdp = await page.context().newCDPSession(page);
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(prepare);
  await page.goto(`${flags.url ?? 'http://localhost:5173/'}?debug&play&map=${map}`);
  await page.waitForFunction(() => window.fun?.enemies && document.querySelector('#loading')?.style.opacity !== '1', null, { timeout: 240000 });
  await page.mouse.click(5, 5); // wakes the sound
  await page.waitForTimeout(3000);
  const foes = await page.evaluate(async (boss) => {
    const { fun, bench } = window, { hero, enemies, fight } = fun;
    bench.held = true;
    await new Promise((r) => setTimeout(r, 300)); // the last free frame has asked for the next one
    bench.reseed();
    let fighters, spot;
    if (boss) {
      await fun.boss.load();
      const at = fun.boss.place; spot = [at.x, at.z];
    } else {
      const f = [...enemies.fights].sort((a, b) => b.waves.flat().length - a.waves.flat().length)[0];
      fighters = f.waves.flat(); spot = f.plan.at;
      bench.fight = f;
    }
    hero.place(spot[0], spot[1], 0);
    let now = performance.now(), act = 0, n = 0;
    const moves = ['attack', 'attack', 'whirl', 'attack', 'attack', 'wave', 'attack', 'leap', 'attack', 'roll', 'guard', 'attack', 'star'];
    bench.step = () => {
      if (n === 2 && fighters) for (const e of fighters) { fight.fighters.add(e); e.rouse(0.1); } // every wave at once
      for (const e of fight.fighters) if (e.health && !e.health.dead) e.health.current = e.health.max; // nobody falls, so every version has the same crowd
      if (n % 20 === 0) {
        const near = [...fight.fighters].filter((e) => e.side === 'enemy').sort((a, b) => a.pos.distanceToSquared(hero.pos) - b.pos.distanceToSquared(hero.pos))[0];
        hero.act(moves[act++ % moves.length], near && Math.atan2(near.pos.x - hero.pos.x, near.pos.z - hero.pos.z));
      }
      n++; now += 1000 / 60;
      const due = bench.wait.splice(0), t0 = performance.now();
      for (const f of due) f(now);
      return performance.now() - t0;
    };
    return fighters?.length ?? 1;
  }, 'boss' in flags);
  await page.evaluate(() => { for (let i = 0; i < 400; i++) bench.step(); gc(); });
  if (Number(flags.slow ?? 1) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(flags.slow) });
  if (garbage) await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  if (top || spikes) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  const r = await page.evaluate(async (frames) => {
    const ms = [], times = []; let made = 0, last = performance.memory.usedJSHeapSize;
    for (let i = 0; i < frames; i++) {
      times.push(performance.now()); ms.push(bench.step());
      const h = performance.memory.usedJSHeapSize; if (h > last) made += h - last; last = h;
      if (i % 30 === 29) await new Promise((r) => setTimeout(r)); // timers and styles get their turn
    }
    const slow = ms.map((v, i) => ({ frame: i, ms: +v.toFixed(1), at: times[i] - times[0] })).sort((a, b) => b.ms - a.ms).slice(0, 40);
    ms.sort((a, b) => a - b);
    const at = (k) => +ms[Math.floor(k * (ms.length - 1))].toFixed(2), { pos } = fun.hero;
    return { mean: +(ms.reduce((a, b) => a + b) / ms.length).toFixed(2), half: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(1), kbPerFrame: +(made / frames / 1024).toFixed(1), slow, end: `${pos.x.toFixed(3)},${pos.z.toFixed(3)}` };
  }, frames);
  const { slow, ...rest } = r;
  out.push({ map, foes, ...rest });
  console.log(JSON.stringify(out.at(-1)));
  if (garbage) {
    const { profile: h } = await cdp.send('HeapProfiler.stopSampling'), kb = {};
    const walk = (n, up) => { const c = n.callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, '')}:${c.lineNumber + 1}`; if (n.selfSize) { const w = `${k}  < ${up}`; kb[w] = (kb[w] ?? 0) + n.selfSize / 1024 / frames; } for (const m of n.children) walk(m, k); };
    walk(h.head, '');
    console.log(`  KB a frame, by who made it and who called\n${Object.entries(kb).sort((a, b) => b[1] - a[1]).slice(0, garbage).map(([k, v]) => `    ${v.toFixed(2)}  ${k}`).join('\n')}`);
  }
  if (top || spikes) {
    const { profile: p } = await cdp.send('Profiler.stop'), nodes = new Map(p.nodes.map((n) => [n.id, n])), self = {}, total = {}, files = {};
    const name = ({ callFrame: c }) => `${c.functionName || '(anonymous)'} ${c.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, '')}:${c.lineNumber + 1}`;
    for (const n of p.nodes) for (const c of n.children ?? []) nodes.get(c).up = n;
    const time = {}; p.samples.forEach((id, i) => { time[id] = (time[id] ?? 0) + p.timeDeltas[i]; });
    for (const [id, us] of Object.entries(time)) {
      const n = nodes.get(Number(id)), ms = us / 1000 / frames, seen = new Set();
      self[name(n)] = (self[name(n)] ?? 0) + ms; const f = n.callFrame.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, '') || n.callFrame.functionName; files[f] = (files[f] ?? 0) + ms;
      for (let m = n; m; m = m.up) { const k = name(m); if (!seen.has(k)) { seen.add(k); total[k] = (total[k] ?? 0) + ms; } }
    }
    if (spikes) {
      const under = (n) => { for (let m = n; m; m = m.up) if (m.callFrame.functionName === 'bench.step') return true; }, at = []; let clock = 0, zero = null;
      p.samples.forEach((id, i) => { clock += p.timeDeltas[i] / 1000; if (zero === null && under(nodes.get(id))) zero = clock; at.push([clock, id, p.timeDeltas[i] / 1000]); });
      for (const s of slow.slice(0, spikes)) {
        const inside = {};
        for (const [t, id, d] of at) if (t - zero >= s.at - 1 && t - zero <= s.at + s.ms + 1) { const seen = new Set(); for (let m = nodes.get(id); m; m = m.up) { const k = name(m); if (!seen.has(k)) { seen.add(k); inside[k] = (inside[k] ?? 0) + d; } } }
        console.log(`  frame ${s.frame}: ${s.ms} ms\n${Object.entries(inside).filter(([k]) => !/bench.step|^\((idle|program|root)|^\(anonymous\) :1|loop src|tick src/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `    ${v.toFixed(1)}  ${k}`).join('\n')}`);
      }
    }
    if (top) for (const [title, o] of [['self', self], ['with everything they call', total], ['by file', files]])
      console.log(`  ms a frame, ${title}\n${Object.entries(o).filter(([k]) => !/^\((idle|program|root)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `    ${v.toFixed(3)}  ${k}`).join('\n')}`);
  }
  await browser.close();
}
