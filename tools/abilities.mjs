// Contact sheets of every ability, plain and in each of its forms, saved to shots/ability-<form>.jpg: a few moments of each, among real enemies.
// Usage: node tools/abilities.mjs [--class=wayfinder|sage] [--cell=480] [--zoom=0.42] [--steps=4] [--quiet] [whirl | sweep | guard ...]   (needs playwright and a build; it serves dist/ itself unless given --url)
import { builtGame, flags, names, openBrowser, openGame, savePicture } from './lib/game.mjs';
// --steps shows the ability as if that many steps had been taken (0 to 4), and --quiet keeps the enemies asleep, so no warnings lie over the picture.
// `acts`: [second, move, metres away]. `back`: from when he walks backwards for a while. Everything points along the road, away from the camera's left.
const SETS = {
  whirl: { acts: [[0, 'whirl']], times: [0.08, 0.2, 0.32, 0.46] },
  leap: { acts: [[0, 'leap', 3]], times: [0.4, 0.55, 0.7, 1.0] },
  wave: { acts: [[0, 'wave']], times: [0.28, 0.4, 0.55, 0.72], ahead: 3.5, zoom: 0.6 },
  roll: { acts: [[0, 'roll']], times: [0.12, 0.22, 0.34, 0.5] },
  sweep: { acts: [[0, 'whirl']], times: [0.08, 0.2, 0.32, 0.46] },
  unbroken: { acts: [[0, 'whirl']], times: [0.3, 0.6, 0.95, 1.3] },
  hearth: { acts: [[0, 'leap', 3]], times: [0.4, 0.55, 1.4, 3.2] },
  twice: { acts: [[0, 'leap', 3], [0.7, 'leap', 3]], times: [0.4, 0.55, 1.1, 1.28] },
  fan: { acts: [[0, 'wave']], times: [0.28, 0.4, 0.55, 0.72], ahead: 3.5, zoom: 0.6 },
  homing: { acts: [[0, 'wave']], times: [0.36, 0.55, 0.98, 1.2], ahead: 3.5, zoom: 0.6 },
  guard: { acts: [[0, 'guard']], times: [0.12, 0.34, 0.42, 0.55], struck: 0.38 },
  mend: { acts: [[0, 'guard']], times: [0.12, 0.34, 0.46, 0.62], struck: 0.38 },
  carry: { acts: [[0, 'guard']], times: [0.3, 0.8, 1.3, 1.8], struck: 1.25, walk: 1 },
  star: { acts: [[0, 'star', 4]], times: [0.3, 0.75, 1.06, 1.16, 1.24, 1.4, 1.7, 2.3], ahead: 3, zoom: 0.62 },
  shower: { acts: [[0, 'star', 4]], times: [0.7, 1.06, 1.3, 1.6, 1.9, 2.4], ahead: 3, zoom: 0.7 },
  draw: { acts: [[0, 'star', 4]], times: [0.4, 0.7, 1.0, 1.2], ahead: 3, zoom: 0.62 },
  watchfire: { acts: [[0, 'watchfire'], [0.7, 'attack'], [1.0, 'attack']], times: [0.1, 0.17, 0.24, 0.4, 0.95, 1.02, 1.3, 2.4], zoom: 0.5 },
  twin: { acts: [[0, 'watchfire'], [0.7, 'attack']], times: [0.17, 0.24, 0.5, 0.95], zoom: 0.55 },
  homefire: { acts: [[0, 'watchfire'], [1.2, 'watchfire']], times: [0.6, 1.24, 1.3, 1.36], back: 0.35, zoom: 0.62, ahead: 0 },
  charge: { acts: [[0, 'roll']], times: [0.12, 0.22, 0.34, 0.5] },
  escape: { acts: [[0, 'roll']], times: [0.15, 0.22, 0.32, 0.45], dodged: 0.1 },
};
// with --class=sage or --class=wayfinder. A name with no form of its own shows the plain ability
const SAGE = {
  motes: { acts: [[0, 'attack'], [0.1, 'attack'], [0.4, 'attack']], times: [0.17, 0.24, 0.5, 0.72, 0.8, 0.88, 0.96, 1.1], ahead: 2.6, zoom: 0.55 },
  flare: { acts: [[0, 'flare']], times: [0.22, 0.28, 0.36, 0.5] },
  farlight: { acts: [[0, 'flare']], times: [0.28, 0.36, 0.5, 0.9], zoom: 0.6 },
  afterglow: { acts: [[0, 'flare']], times: [0.36, 0.8, 1.6, 3.0] },
  lightstep: { acts: [[0, 'lightstep', 5]], times: [0.1, 0.16, 0.24, 0.32, 0.4, 0.6], ahead: 2.5, zoom: 0.6 },
  decoy: { acts: [[0, 'lightstep', 5]], times: [0.24, 0.8, 2.6, 2.86], ahead: -2, zoom: 0.65 },
  daybreak: { acts: [[0, 'lightstep', 4]], times: [0.18, 0.26, 0.34, 0.5], ahead: 2, zoom: 0.6 },
  beam: { acts: [[0, 'beam']], times: [0.16, 0.28, 0.5, 0.72], ahead: 3.5, zoom: 0.62 },
  sweeping: { acts: [[0, 'beam']], times: [0.16, 0.28, 0.5, 0.72], ahead: 3.5, zoom: 0.62 },
  lens: { acts: [[0, 'beam']], times: [0.16, 0.28, 0.5, 0.72], ahead: 5, zoom: 0.8 },
  haven: { acts: [[0, 'haven']], times: [0.12, 0.34, 0.44, 0.56], struck: 0.38 },
  mirror: { acts: [[0, 'haven']], times: [0.44, 0.52, 0.62, 0.8], struck: 0.38, zoom: 0.55 },
  resting: { acts: [[0, 'haven']], times: [0.3, 1.2, 2.5, 4.5] },
  beacon: { acts: [[0, 'beacon', 4]], times: [0.36, 0.7, 1.4, 3.6, 4.32, 4.44], ahead: 3, zoom: 0.62 },
  string: { acts: [[0, 'beacon', 4]], times: [0.7, 1.4, 3.6, 4.4], ahead: 3, zoom: 0.75 },
  longwatch: { acts: [[0, 'beacon', 4]], times: [0.7, 4, 7.9, 8.42], ahead: 3, zoom: 0.62 },
  lamptrail: { acts: [[0, 'roll']], times: [0.15, 0.3, 0.6, 1.5], ahead: -0.5 },
};
const WAYFINDER = {
  shots: { acts: [[0, 'attack', 6], [0.2, 'attack', 6], [0.42, 'attack', 6]], times: [0.12, 0.2, 0.26, 0.36, 0.44, 0.62, 0.78, 0.86], ahead: 2, far: 1, zoom: 0.5 },
  fan: { acts: [[0, 'fan']], times: [0.12, 0.24, 0.36, 0.5], zoom: 0.55 },
  thornring: { acts: [[0, 'fan']], times: [0.24, 0.5, 1.2, 2], zoom: 0.55 },
  whirlwind: { acts: [[0, 'fan']], times: [0.24, 0.32, 0.42, 0.5], zoom: 0.7 },
  vault: { acts: [[0, 'vault', 5]], times: [0.12, 0.25, 0.34, 0.5], zoom: 0.5 },
  caltrops: { acts: [[0, 'vault', 5]], times: [0.12, 0.3, 0.7, 1.4], zoom: 0.55 },
  piercer: { acts: [[0, 'piercer', 6]], times: [0.3, 0.42, 0.48, 0.56], ahead: 2.5, zoom: 0.6 },
  splinter: { acts: [[0, 'piercer', 6]], times: [0.42, 0.5, 0.58, 0.68], ahead: 3.5, zoom: 0.65 },
  recall: { acts: [[0, 'piercer', 6]], times: [0.48, 0.7, 0.85, 1.0], ahead: 3.5, zoom: 0.7 },
  thicket: { acts: [[0, 'thicket']], times: [0.1, 0.4, 0.7, 1.15], struck: 0.5, walk: 1 },
  rainfall: { acts: [[0, 'rainfall', 5]], times: [0.3, 0.45, 0.8, 1.1, 1.5, 2.2], ahead: 3, zoom: 0.62 },
  snare: { acts: [[0, 'rainfall', 5]], times: [0.7, 1.1, 1.6, 2.2], ahead: 3, zoom: 0.62 },
  parting: { acts: [[0, 'roll']], times: [0.12, 0.2, 0.28, 0.4] },
};
const cell = +(flags.cell ?? 480), out = flags.out ?? 'shots';
const SHOWN = { sage: SAGE, wayfinder: WAYFINDER }[flags.class] ?? SETS, game = flags.url ? null : await builtGame(), browser = await openBrowser();
const page = await openGame(browser, `still&map=autumn&class=${flags.class ?? 'emberblade'}`, { width: cell, height: cell, url: game?.url });
let t = 30;
for (const n of names.length ? names : Object.keys(SHOWN)) {
  const data = await page.evaluate(({ id, S, cell, zoom, t0, steps, quiet }) => {
    const { hero, enemies, fight, combat, warnings, U, THREE } = fun, still = new THREE.Vector3(), H = -1.9, x = -9, z = 3;
    enemies.clear(); combat.clear();
    hero.forms.fill({ earned: 1e9 });
    { const a = hero.forms.all.find((o) => o.move === id || o.forms.some((f) => f.id === id)); hero.forms.put(a.move); if (a.move !== id) hero.forms.take(a.role, id); }
    if (steps) hero.forms.lit = () => steps; else delete hero.forms.lit;
    hero.place(x, z, H);
    const foes = [[-2.6, 0.5], [-3.6, -1.2], [-1.2, 3.2], [2.6, -1.6], [-4.4, 1.6]].map(([dx, dz]) => S.far ? [dx - 3, dz + (dx > 0 ? 6 : -1)] : [dx, dz]).map(([dx, dz]) => enemies.spawn('rustling', x + dx, z + dz));
    foes.forEach((f) => { f.health.max = f.health.current = 1e4; if (!quiet || S.struck) f.rouse(); });
    const c = document.createElement('canvas'), g = c.getContext('2d'), acts = S.acts.map((a) => [...a]);
    const cols = S.times.length > 4 ? S.times.length / 2 : S.times.length;
    c.width = cols * cell; c.height = S.times.length > 4 ? cell * 2 : cell;
    let now = -0.8, shot = 0, dodged = false, struck = false;
    const on = new THREE.Vector3(Math.sin(H), 0, Math.cos(H)), off = on.clone().negate();
    while (shot < S.times.length) {
      const dt = 1 / 60; now += dt;
      const t = t0 + now;
      if (id === 'charge' && Math.abs(now) < dt / 2) foes.slice(0, 3).forEach((f, i) => { const d = 1.5 + i * 0.7, side = [0.3, -0.4, 0.1][i]; f.pos.set(x + Math.sin(H) * d + Math.cos(H) * side, f.pos.y, z + Math.cos(H) * d - Math.sin(H) * side); }); // in the way
      if (acts.length && now >= acts[0][0]) { const [, move, far] = acts.shift(); hero.act(move, H, far); }
      if (S.dodged && !dodged && now > S.dodged) { dodged = true; fight.strike(hero, { from: foes[0], damage: 5, kind: 'test' }); }
      if (S.struck && !struck && now > S.struck) { struck = true; fight.strike(hero, { from: foes[0], damage: 5, kind: 'test' }); }
      U.uTime.value = t;
      warnings.update(t); combat.update(dt, t); hero.update(dt, t, S.walk && now > 0 ? on : S.back && now > S.back && now < 1.15 ? off : still); enemies.update(dt, t);
      if (now >= S.times[shot]) { fun.frame(hero.pos.x + (S.ahead ?? 1.2) * Math.sin(H), hero.pos.z + (S.ahead ?? 1.2) * Math.cos(H), S.zoom ?? zoom, t); g.drawImage(document.querySelector('#view'), (shot % cols) * cell, Math.floor(shot / cols) * cell); shot++; }
    }
    hero.forms.fill(null);
    return c.toDataURL('image/jpeg', 0.92);
  }, { id: n, S: SHOWN[n], cell, zoom: +(flags.zoom ?? 0.42), t0: (t += 10), steps: +(flags.steps ?? 0), quiet: 'quiet' in flags });
  savePicture(`${out}/ability-${n}.jpg`, data);
  console.log(n);
}
await browser.close();
game?.close();
