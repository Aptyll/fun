// Plays the same scripted fights in two builds of the game and says whether anything went differently: positions, health and warnings, to the last digit.
// For changes that must not be felt. Usage: node tools/same.mjs OLD_FOLDER [map ...]
// OLD_FOLDER is another checkout, such as one made with `git worktree add --detach /tmp/old origin/main`. Run `npm run build` in both first.
import { pathToFileURL } from 'node:url';
import { names, openBrowser } from './lib/game.mjs';
import { serve } from './serve.mjs';

const [old, ...asked] = names, { serve: serveOld } = await import(pathToFileURL(`${old}/tools/serve.mjs`)), servers = [await serveOld(0), await serve(0)], maps = asked.length ? [...asked] : ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'];
const browser = await openBrowser();

/** In the page: walks into every fight of the map with elites switched on, then the boss's, swings and dodges by the clock, and notes the state of everything ten times a second. */
async function play() {
  let s = 12345;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  Math.random = rnd;
  const { hero, enemies, fight, warnings, combat, U, THREE } = fun, { map } = places.world, want = new THREE.Vector3(), lines = [];
  enemies.luck = rnd;
  await enemies.enter(map.encounters, 6);
  let t = 20;
  for (const [i, plan] of map.encounters.entries()) {
    hero.place(plan.at[0], plan.at[1], i);
    for (let n = 0; n < 60 * 16; n++) {
      const dt = fight.pace(1 / 60);
      t += dt;
      const foe = fight.within('enemy', hero.pos, 12)[0];
      want.set(0, 0, 0);
      if (foe) { want.subVectors(foe.pos, hero.pos).setY(0); const d = want.length() - foe.radius; want.normalize(); if (d < 1.6) want.multiplyScalar(0.05); }
      if (n % 50 === 10) hero.act(n % 200 === 10 ? 'roll' : 'attack');
      if (n % 240 === 200) hero.health.current = hero.health.max; // long enough to see every attack
      U.uTime.value = t;
      warnings.update(t); combat.update(dt, t); hero.update(dt, t, want); enemies.update(dt, t);
      if (n % 6 === 0) lines.push([i, n, hero.pos.x, hero.pos.z, hero.health.current, enemies.heat, ...enemies.standing.filter((e) => !e.asleep).flatMap((e) => [e.kind, e.state, e.pos.x, e.pos.z, e.health.current])].join(' '));
      if (hero.health.dead) { hero.health.current = hero.health.max; hero.act('rise'); }
    }
    fight.tell('revive', hero);
  }
  // the map's boss, a while in each part of its fight
  await enemies.enter([]);
  await fun.boss.load();
  const b = fun.boss.now;
  if (b) {
    hero.place(b.pos.x + 6, b.pos.z + 1, 0);
    for (let n = 0; n < 60 * 150; n++) {
      const dt = fight.pace(1 / 60);
      t += dt;
      if (n % (60 * 50) === 60 * 49) fight.strike(b, { from: hero, damage: 1e6, kind: 'test', power: 1, push: 0 }); // no blow skips a part
      if (b.health.dead) break;
      want.subVectors(b.pos, hero.pos).setY(0); const d = want.length(); want.normalize(); if (d < 3.4 + 2 * Math.sin(n / 170)) want.multiplyScalar(-0.6);
      if (n % 50 === 10) hero.act(n % 200 === 10 ? 'roll' : 'attack');
      if (n % 60 === 0) hero.health.current = hero.health.max;
      U.uTime.value = t;
      warnings.update(t); combat.update(dt, t); hero.update(dt, t, want); b.update(dt, t);
      if (n % 6 === 0) lines.push(['boss', n, b.state, b.act?.name ?? 'idle', b.pos.x, b.pos.z, b.heading, b.health.current, hero.pos.x, hero.pos.z, hero.health.current].join(' '));
    }
  }
  const seen = {};
  for (const l of lines) for (const w of l.match(/[a-z]+(-[a-z]+)? [a-z]+(?= )/g) ?? []) seen[w] = (seen[w] ?? 0) + 1;
  return { lines, seen };
}

let wrong = 0;
const one = async (map) => {
  const [a, b] = await Promise.all(servers.map(async (server) => {
    const page = await (await browser.newContext({ viewport: { width: 64, height: 36 } })).newPage();
    page.on('pageerror', (e) => console.error(`[${map}] ${e.message}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/?still&soft&map=${map}`);
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 180000 });
    const out = await page.evaluate(play);
    await page.context().close();
    return out;
  }));
  const at = a.lines.findIndex((l, i) => l !== b.lines[i]);
  if (at >= 0 || a.lines.length !== b.lines.length) { wrong++; console.log(`${map}: differs from moment ${at} of ${a.lines.length}\n  old ${a.lines[at]}\n  new ${b.lines[at]}`); }
  else console.log(`${map}: the same at ${a.lines.length} moments (${Object.keys(a.seen).length} kinds and states: ${Object.keys(a.seen).join(', ')})`);
};
const next = async () => { for (let m; (m = maps.shift());) await one(m); };
await Promise.all([next(), next()]); // two maps at a time, or they starve each other
await browser.close();
servers.forEach((v) => v.close());
process.exit(wrong ? 1 : 0);
