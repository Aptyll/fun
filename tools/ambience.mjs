// Plays each map's ambience faster than real time, writes it as a WAV and measures it. Needs ffmpeg for the loudness figures.
//   node tools/ambience.mjs [outDir=/tmp/ambience] [seconds=60] [scene ...]
// Scenes: the five maps standing still inland, plus walks through the autumn map.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/ambience', seconds = '60', ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
// path: [second, x, z] points walked between; charge: seconds during which the teleporter gathers
const SCENES = {
  autumn: { map: 'autumn', path: [[0, -18, 12]] },
  'autumn-rim': { map: 'autumn', path: [[0, 5, 17.2]] },
  'autumn-walk': { map: 'autumn', path: [[0, -20, 5], [8, -12, 0], [20, -11, -2], [28, -9.6, 5], [36, -9.6, 5], [46, 3, -2], [54, 8.4, -3.9], [60, 8.4, -3.9]], charge: [55, 56.5] },
  bellfrost: { map: 'bellfrost', path: [[0, -18, 12]] },
  'bellfrost-bell': { map: 'bellfrost', visit: 'bellfrost', path: [[0, 25, 1]] },
  flock: { map: 'autumn', path: [[0, -18, 12]], flocks: [[4, -16, 10, 7], [10, -23, 9, 5], [16, -14, 4, 7]] }, // second, x, z, birds
  rain: { map: 'autumn', path: [[0, -18, 12]], air: { rain: 1, gust: 0, night: 0 } },
  storm: { map: 'autumn', path: [[0, -18, 12]], air: { rain: 1, gust: 1, night: 0 } },
  night: { map: 'autumn', path: [[0, -18, 12]], air: { rain: 0, gust: 0, night: 1 } },
  moonwater: { map: 'moonwater', path: [[0, -18, 12]] },
  goldenreach: { map: 'goldenreach', path: [[0, -18, 12]] },
  glasswood: { map: 'glasswood', path: [[0, -18, 12]] },
};

const server = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
page.on('pageerror', (e) => console.error(String(e)));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.error(m.text()));
await page.goto('http://localhost:5199/?still', { waitUntil: 'commit' });
await page.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 300000 });

for (const [name, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) continue;
  const { b64, worst } = await page.evaluate(async ({ scene, seconds }) => {
    if (fun.world.map.id !== (scene.visit ?? 'autumn')) await fun.travel(scene.visit ?? 'autumn'); // its machines come from the map as built
    const { Ambience } = await import('/src/audio/ambience/index.ts');
    const rate = 44100, ctx = new OfflineAudioContext(2, rate * seconds, rate), a = new Ambience(ctx, ctx.destination);
    let worst = 0;
    const step = (s) => {
      const p = scene.path, i = Math.max(0, p.findLastIndex((q) => q[0] <= s)), [t0, x0, z0] = p[i], [t1, x1, z1] = p[i + 1] ?? p[i], k = t1 > t0 ? (s - t0) / (t1 - t0) : 0;
      const [c0, c1] = scene.charge ?? [1e9, 1e9 + 1], from = performance.now();
      a.update(s + 5, scene.map, { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k }, Math.min(1, Math.max(0, (s - c0) / (c1 - c0))), false, scene.air);
      for (const [when, x, z, n] of scene.flocks ?? []) if (Math.round(s * 10) === when * 10) a.scene.takeoff(x, z, n);
      worst = Math.max(worst, performance.now() - from);
    };
    for (let s = 0; s < seconds; s += 0.1) void ctx.suspend(s).then(async () => {
      step(s);
      if (s === 0) while (!a.ready) await new Promise((r) => setTimeout(r, 50));
      await ctx.resume();
    });
    const b = await ctx.startRendering(), [l, r] = [b.getChannelData(0), b.getChannelData(1)], bytes = new Uint8Array(new Float32Array(l.length * 2).map((_, i) => (i % 2 ? r : l)[i >> 1]).buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { b64: btoa(text), worst };
  }, { scene, seconds: Number(seconds) });
  writeFileSync(`${out}/${name}.f32`, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', `${out}/${name}.f32`, `${out}/${name}.wav`]);
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', `${out}/${name}.wav`, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const get = (re) => log.slice(log.lastIndexOf('Summary')).match(re)?.[1];
  console.log(`${name.padEnd(13)} ${get(/I:\s+(\S+) LUFS/)} LUFS, range ${get(/LRA:\s+(\S+) LU/)}, peak ${get(/Peak:\s+(\S+) dBFS/)} dB, slowest update ${worst.toFixed(0)} ms`);
}
await browser.close();
await server.close();
