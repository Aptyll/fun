// Contact sheet of the boss, moment by moment. Usage: node tools/boss.mjs OUT.jpg [move|wake|burst|calm|walk] [--part=0] [--times=.2,.6,1] [--zoom=.7] [--size=640x400] [--low=47]
// Needs playwright and a running `npm run dev`. Time runs in small fixed steps, and only the frames asked for are drawn.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [out, move = 'slam'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [width, height] = (flags.size ?? '640x400').split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
const data = await page.evaluate(async ({ move, part, times, zoom, w, h, hx, hz }) => {
  const f = window.fun, { boss, hero } = f;
  await boss.load();
  const b = boss.now, dt = 1 / 60;
  hero.place(hx, hz, -1.6);
  let t = 5;
  const tick = (n) => { for (let i = 0; i < n; i++) { t += dt; hero.health.heal(100); f.U.uTime.value = t; hero.update(dt, t, new f.THREE.Vector3()); f.combat.update(dt, t); f.warnings.update(t); b.update(dt, t); } };
  if (move !== 'asleep') {
    b.wake(); tick(200);
    b.part = 0; for (let i = 0; i < part; i++) { b.health.current = b.health.max * (i ? 0.33 : 0.66); b.shift(); tick(230); }
    b.act = null; b.state = 'ready'; hero.place(hx, hz, -1.6);
    if (move === 'wake') { b.act = null; b.state = 'asleep'; tick(60); b.wake(); }
    else if (move === 'burst') { b.health.current = 1; b.shift(); }
    else if (move === 'calm') { b.health.current = 0; b.soften(); }
    else if (move !== 'walk') { b.rest = 9; tick(50); b.begin(move); }
  }
  const cols = Math.min(times.length, 3), sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * Math.ceil(times.length / cols);
  const g = sheet.getContext('2d'), start = t;
  for (const [i, s] of times.entries()) {
    tick(Math.max(0, Math.round((start + s - t) / dt)));
    if (s === 1.12 && move === 'slam') { const p = b.body.point('hammer', 0, -0.42, 0).sub(b.pos), s = Math.sin(b.heading), c = Math.cos(b.heading); console.warn('hammer side', (c * p.x - s * p.z).toFixed(2), 'ahead', (s * p.x + c * p.z).toFixed(2), 'up', p.y.toFixed(2)); }
    f.frame((hero.pos.x + b.pos.x) / 2, (hero.pos.z + b.pos.z) / 2 - 0.8, zoom, t);
    g.drawImage(document.querySelector('#view'), (i % cols) * w, Math.floor(i / cols) * h, w, h);
  }
  return sheet.toDataURL('image/jpeg', 0.9);
}, { move, part: +(flags.part ?? 0), times: (flags.times ?? '0.3,0.8,1.05,1.12,1.5,2.2').split(',').map(Number), zoom: +(flags.zoom ?? 0.7), w: width, h: height, hx: +(flags.hx ?? -49.5), hz: +(flags.hz ?? 9) });
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
await browser.close();
