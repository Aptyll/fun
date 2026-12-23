// Films a scripted run through every move to shots/film.mp4, frame by frame, so it is smooth on any machine.
// Usage: node tools/film.mjs [--size=960x540] [--from=0] [--to=end] [--out=shots/film]   (needs playwright, ffmpeg and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [width, height] = (flags.size ?? '960x540').split('x').map(Number), out = flags.out ?? 'shots/film', FPS = 30;
// [until second, direction x, direction z] and [second, move]
const PATH = [[1.6, 0, 0], [2.9, 0.33, -0.05], [4.6, 1, -0.12], [5.4, 0, 0], [9.6, 0, 0], [10.7, -0.95, 0.3], [11.5, -0.95, 0.3], [12.6, -0.9, 0.35], [14.6, 0, 0], [19.4, 0, 0], [21, 0, 0]];
const ACTS = [[5.5, 'attack'], [5.8, 'attack'], [6.2, 'attack'], [7.9, 'whirl'], [10.7, 'roll'], [11.7, 'attack'], [12.1, 'attack'], [13.9, 'hit'], [15.0, 'fall'], [17.2, 'rise']];
const END = 19.6;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
await page.evaluate(() => window.fun.shot({ x: -13, z: 4.4, h: 0.9, zoom: 0.5, after: 0.5, t: 5 }));
const acts = [...ACTS], from = +(flags.from ?? 0), to = +(flags.to ?? END);
let n = 0;
for (let i = 0; i < to * FPS; i++) {
  const s = i / FPS, leg = PATH.find((p) => s < p[0]) ?? [0, 0, 0], act = acts.length && s >= acts[0][0] ? acts.shift()[1] : undefined;
  const data = await page.evaluate(({ s, w, act, dt, keep }) => {
    const { fun } = window;
    fun.hero.update(dt / 2, 5 + s - dt / 2, new fun.THREE.Vector3(w[0], 0, w[1]));
    fun.step(dt / 2, 5 + s, w, act, 0.5);
    return keep ? document.querySelector('#view').toDataURL('image/jpeg', 0.92) : '';
  }, { s, w: [leg[1], leg[2]], act, dt: 1 / FPS, keep: s >= from });
  if (data) writeFileSync(`${out}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${out}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}.mp4`]);
console.log(`${n} frames, ${out}.mp4`);
