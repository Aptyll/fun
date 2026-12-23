// Films the hero moving without a break: starting, stopping, turning, chaining blows. One strip of frames per scene, saved to shots/motion-<name>.jpg.
// With --numbers it draws nothing and prints how far feet on the ground slip, and how sharply the body jumps (both should be small).
// Usage: node tools/motion.mjs [--numbers] [--cell=300] [--zoom=0.24] [--every=3] [--studio] [--away] [--world] [--at=x,z] [--film] [--wear=cloak-rare,mail-rare] [name ...]
// (--film keeps every frame in shots/motion-<name>/ for a video; needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

// `go` is [seconds, direction in radians or null to stand] in order; `acts` is [seconds, move]; pictures run from `from` to `to`
const SCENES = {
  start: { h: 0.9, go: [[0.3, 0.9]], from: 0.25, to: 0.95 },
  stop: { h: 0.9, go: [[0, 0.9], [1, null]], from: 0.95, to: 1.75 },
  stop2: { h: 0.9, go: [[0, 0.9], [1.17, null]], from: 1.12, to: 1.9 },
  corner: { h: 0, go: [[0, 0], [1, 1.57]], from: 0.95, to: 1.65 },
  flow: { h: 0.9, go: [[0, 0.9], [1.0, 2.6]], acts: [[0.35, 'roll'], [1.3, 'attack'], [1.5, 'attack'], [1.8, 'attack']], from: 0.2, to: 2.9 },
  back: { h: 1.57, go: [[0, 1.57], [1, -1.57]], from: 0.95, to: 1.75 },
  circle: { h: 0, go: Array.from({ length: 60 }, (_, i) => [i * 0.05, i * 0.13]), from: 1, to: 2.4, every: 6 },
  steer: { h: 0.9, face: 0.9, go: [[0, 0.9], [0.8, 2.5], [1.5, 4.0], [2.2, null]], from: 0.7, to: 2.6, every: 6 },
  backstep: { h: 0.9, face: 0.9, go: [[0, 4.04]], acts: [[0.8, 'attack'], [1.0, 'attack'], [1.3, 'attack']], from: 0.6, to: 2.4, every: 4 },
  sidestep: { h: 0.9, face: 0.9, go: [[0, 2.47]], acts: [[0.8, 'attack'], [1.0, 'attack'], [1.3, 'attack']], from: 0.6, to: 2.4, every: 4 },
  aim: { h: 0.9, face: 3.5, go: [], from: 0, to: 0.8 },
  tap: { h: 0.9, go: [[0.2, 0.9], [0.35, null], [0.9, 2.5], [1.05, null]], from: 0.15, to: 1.6, every: 5 },
  combo: { h: 0.9, go: [], acts: [[0.2, 'attack'], [0.4, 'attack'], [0.7, 'attack']], from: 0.2, to: 2.2 },
  runcombo: { h: 0.9, go: [[0, 0.9]], acts: [[0.8, 'attack'], [1.0, 'attack'], [1.3, 'attack']], from: 0.75, to: 2.6 },
  strike: { h: 0.9, go: [[0, 0.9], [1.35, 0.9]], acts: [[0.8, 'attack']], from: 0.75, to: 1.6 },
  dodge: { h: 0.9, go: [[0, 0.9]], acts: [[0.8, 'roll']], from: 0.78, to: 1.7 },
  spin: { h: 0.9, go: [], acts: [[0.2, 'whirl']], from: 0.2, to: 1.5 },
  leap: { h: 0.9, go: [], acts: [[0.2, 'leap']], from: 0.2, to: 1.6 },
  wave: { h: 0.9, go: [], acts: [[0.2, 'wave']], from: 0.2, to: 1.3 },
  struck: { h: 0.9, go: [], acts: [[0.2, 'hit']], from: 0.2, to: 0.9 },
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), cell = +(flags.cell ?? 300), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
if (!('world' in flags)) await page.evaluate(() => { // bare floor
  const { scene, hero, THREE } = window.fun;
  for (const o of scene.children) if (!o.isLight && o !== hero.root) o.visible = !!o.target;
  const f = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b5f66, roughness: 0.95 }));
  f.position.y = 0.08; f.receiveShadow = true; scene.add(f, hero.effects); hero.effects.visible = true;
});
if (!('world' in flags)) await page.evaluate(async () => { const { BLOCKERS } = window.places.layout; BLOCKERS.length = 0; }); // nothing to run into
const slot = (l) => ({ cloak: 'cloak', mail: 'mail' })[l.split('-')[0]] ?? 'charm';
for (const look of flags.wear?.split(',') ?? []) await page.evaluate(([s, l]) => window.fun.hero.worn.wear(s, l), [slot(look), look]);
for (const name of names.length ? names : Object.keys(SCENES)) {
  const S = { ...SCENES[name] };
  if ('away' in flags) { S.h += Math.PI; S.go = S.go.map(([t, d]) => [t, d === null ? null : d + Math.PI]); if (S.face !== undefined) S.face += Math.PI; }
  const film = 'film' in flags, every = film ? 1 : +(flags.every ?? S.every ?? 3);
  const { slip, jolt, frames, sheet } = await page.evaluate(({ S, cell, zoom, every, numbers, film, at: spot }) => {
    const { hero, THREE, frame } = window.fun, dt = 1 / 60, V = () => new THREE.Vector3();
    hero.place(...spot, S.h);
    const go = [...S.go], acts = [...(S.acts ?? [])], want = V(), pics = [], frames = [];
    const J = ['head', 'chest', 'hips', 'handL', 'handR', 'footL', 'footR'], hist = [], feet = { L: V(), R: V() }, slip = { L: 0, R: 0 };
    let worst = { by: 0 }, first = true;
    const shows = Math.ceil((S.to - S.from) / dt / every), cols = Math.min(8, shows), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = cols * cell; c.height = Math.ceil(shows / cols) * cell;
    for (let i = 0, k = 0; i * dt < S.to; i++) {
      const at = i * dt, t = 12 + at;
      while (go.length && at >= go[0][0] - 1e-6) { const d = go.shift()[1]; d === null ? want.set(0, 0, 0) : want.set(Math.sin(d), 0, Math.cos(d)); }
      while (acts.length && at >= acts[0][0] - 1e-6) hero.act(acts.shift()[1], S.face);
      hero.update(dt, t, want, S.face);
      if (at >= S.from - 1e-6) {
        for (const n of ['L', 'R']) { // the ball of the foot: how far it moves while it stays on the ground
          const p = hero.rig.point('toe' + n, V()), low = p.y - hero.pos.y < 0.05;
          if (low && feet[n].low && !first) slip[n] += Math.hypot(p.x - feet[n].x, p.z - feet[n].z);
          feet[n] = Object.assign(p, { low });
        }
        first = false;
        hist.push({ at, p: J.map((n) => hero.rig.point(n, V()).sub(hero.pos)) });
        const [a, b, d] = hist.slice(-3);
        if (d) J.forEach((n, j) => { const by = a.p[j].clone().add(d.p[j]).addScaledVector(b.p[j], -2).length() / dt; if (by > worst.by) worst = { by, joint: n, at: b.at, doing: hero.doing }; });
        if (!numbers && k++ % every === 0) {
          frame(hero.pos.x, hero.pos.z, zoom, t);
          if (film) frames.push(document.querySelector('#view').toDataURL('image/jpeg', 0.9).split(',')[1]);
          else { const q = pics.push(0) - 1; g.drawImage(document.querySelector('#view'), (q % cols) * cell, Math.floor(q / cols) * cell, cell, cell); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(at.toFixed(2), (q % cols) * cell + 8, Math.floor(q / cols) * cell + 20); }
        }
      }
    }
    return { slip, jolt: worst, frames, sheet: numbers || film ? null : c.toDataURL('image/jpeg', 0.88) };
  }, { S, cell, zoom: +(flags.zoom ?? 0.24), every, numbers: 'numbers' in flags, film, at: (flags.at ?? '-7,2').split(',').map(Number) });
  if (sheet) writeFileSync(`${out}/motion-${name}.jpg`, Buffer.from(sheet.split(',')[1], 'base64'));
  if (film) { mkdirSync(`${out}/motion-${name}`, { recursive: true }); frames.forEach((f, i) => writeFileSync(`${out}/motion-${name}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(f, 'base64'))); }
  console.log(name.padEnd(9), `feet slip ${((slip.L + slip.R) * 100).toFixed(0).padStart(4)} cm   sharpest jolt ${jolt.by.toFixed(1).padStart(5)} m/s in a frame (${jolt.joint}, ${jolt.at?.toFixed(2)} s, ${jolt.doing ?? 'no move'})`);
}
await browser.close();
