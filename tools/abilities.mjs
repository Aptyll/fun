// Contact sheets of the ability forms and of the two learned abilities, saved to shots/ability-<form>.jpg: a few moments of each, among real enemies.
// Usage: node tools/abilities.mjs [--cell=480] [--zoom=0.42] [form | guard | star ...]   (needs playwright and a build; it serves dist/ itself)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
// `acts`: [second, move, metres away]. Everything points along the road, away from the camera's left.
const SETS = {
  sweep: { acts: [[0, 'whirl']], times: [0.08, 0.2, 0.32, 0.46] },
  unbroken: { acts: [[0, 'whirl']], times: [0.3, 0.6, 0.95, 1.3] },
  hearth: { acts: [[0, 'leap', 3]], times: [0.4, 0.55, 1.4, 3.2] },
  twice: { acts: [[0, 'leap', 3], [0.7, 'leap', 3]], times: [0.4, 0.55, 1.1, 1.28] },
  fan: { acts: [[0, 'wave']], times: [0.28, 0.4, 0.55, 0.72], ahead: 3.5, zoom: 0.6 },
  homing: { acts: [[0, 'wave']], times: [0.45, 0.8, 1.0, 1.2], ahead: 3.5, zoom: 0.6 },
  guard: { acts: [[0, 'guard']], times: [0.12, 0.34, 0.42, 0.55], struck: 0.38 },
  mend: { acts: [[0, 'guard']], times: [0.12, 0.34, 0.46, 0.62], struck: 0.38 },
  carry: { acts: [[0, 'guard']], times: [0.3, 0.8, 1.3, 1.8], struck: 1.25, walk: 1 },
  star: { acts: [[0, 'star', 4]], times: [0.3, 0.75, 1.06, 1.16, 1.24, 1.4, 1.7, 2.3], ahead: 3, zoom: 0.62 },
  shower: { acts: [[0, 'star', 4]], times: [0.7, 1.06, 1.3, 1.6, 1.9, 2.4], ahead: 3, zoom: 0.7 },
  draw: { acts: [[0, 'star', 4]], times: [0.4, 0.7, 1.0, 1.2], ahead: 3, zoom: 0.62 },
  charge: { acts: [[0, 'roll']], times: [0.12, 0.22, 0.34, 0.5] },
  escape: { acts: [[0, 'roll']], times: [0.15, 0.22, 0.32, 0.45], dodged: 0.1 },
};
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), cell = +(flags.cell ?? 480), out = flags.out ?? 'shots';
mkdirSync(out, { recursive: true });
const server = await serve(0), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cell, height: cell } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1800)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?still&map=autumn`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
let t = 30;
for (const n of names.length ? names : Object.keys(SETS)) {
  const data = await page.evaluate(({ id, S, cell, zoom, t0 }) => {
    const { hero, enemies, fight, combat, warnings, U, THREE } = fun, still = new THREE.Vector3(), H = -1.9, x = -9, z = 3;
    enemies.clear(); combat.clear();
    hero.forms.fill({ earned: 1e9 }); if (id !== 'guard' && id !== 'star') hero.forms.pick(id);
    hero.place(x, z, H);
    const foes = [[-2.6, 0.5], [-3.6, -1.2], [-1.2, 3.2], [2.6, -1.6], [-4.4, 1.6]].map(([dx, dz]) => enemies.spawn('rustling', x + dx, z + dz));
    foes.forEach((f) => { f.health.max = f.health.current = 1e4; f.rouse(); });
    const c = document.createElement('canvas'), g = c.getContext('2d'), acts = S.acts.map((a) => [...a]);
    const cols = S.times.length > 4 ? S.times.length / 2 : S.times.length;
    c.width = cols * cell; c.height = S.times.length > 4 ? cell * 2 : cell;
    let now = -0.8, shot = 0, dodged = false, struck = false;
    const on = new THREE.Vector3(Math.sin(H), 0, Math.cos(H));
    while (shot < S.times.length) {
      const dt = 1 / 60; now += dt;
      const t = t0 + now;
      if (id === 'charge' && Math.abs(now) < dt / 2) foes.slice(0, 3).forEach((f, i) => { const d = 1.5 + i * 0.7, side = [0.3, -0.4, 0.1][i]; f.pos.set(x + Math.sin(H) * d + Math.cos(H) * side, f.pos.y, z + Math.cos(H) * d - Math.sin(H) * side); }); // in the way
      if (acts.length && now >= acts[0][0]) { const [, move, far] = acts.shift(); hero.act(move, H, far); }
      if (S.dodged && !dodged && now > S.dodged) { dodged = true; fight.strike(hero, { from: foes[0], damage: 5, kind: 'test' }); }
      if (S.struck && !struck && now > S.struck) { struck = true; fight.strike(hero, { from: foes[0], damage: 5, kind: 'test' }); }
      U.uTime.value = t;
      warnings.update(t); combat.update(dt, t); hero.update(dt, t, S.walk && now > 0 ? on : still); enemies.update(dt, t);
      if (now >= S.times[shot]) { fun.frame(hero.pos.x + (S.ahead ?? 1.2) * Math.sin(H), hero.pos.z + (S.ahead ?? 1.2) * Math.cos(H), S.zoom ?? zoom, t); g.drawImage(document.querySelector('#view'), (shot % cols) * cell, Math.floor(shot / cols) * cell); shot++; }
    }
    hero.forms.fill(null);
    return c.toDataURL('image/jpeg', 0.92);
  }, { id: n, S: SETS[n], cell, zoom: +(flags.zoom ?? 0.42), t0: (t += 10) });
  writeFileSync(`${out}/ability-${n}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(n);
}
await browser.close();
server.close();
