// Plays the boss fight many times with a simple test player and reports how it went. Nothing is drawn, so a fight takes seconds.
// Usage: node tools/bossbot.mjs [--fights=4] [--skill=0.7] [--react=0.3] [--map=glasswood] [--gear=6] [--rarity=rare]   skill is the chance to dodge a warned blow, gear the level of a full set of items. Needs playwright and a running `npm run dev`.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 64, height: 40 } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 800)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still&map=${flags.map ?? 'autumn'}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
let first = true;
for (let n = 0; n < +(flags.fights ?? 4); n++) {
  const r = await page.evaluate(async ({ skill, react, first, far, near, gear, rarity }) => {
    const f = window.fun, { boss, hero, fight, warnings, combat, U } = f, V = f.THREE.Vector3, dt = 1 / 60;
    if (!boss.now) await boss.load();
    const { STONES, flood } = await import('/src/maps/moonwater/flood.ts');
    const b = boss.now;
    if (first) {
      if (gear) { const { makeItem, SLOTS } = await import('/src/loot/items.ts'); for (const s of SLOTS) f.loot.gear.take(makeItem(gear, rarity, s, () => 0.5)); }
      window.log = { hits: {}, moves: {} };
      fight.on('hit', (h) => { if (h.target === hero && h.lost) (log.hits[h.kind] ??= []).push(Math.round(h.lost)); });
      const begin = b.begin.bind(b); b.begin = (m) => { log.moves[m] = (log.moves[m] ?? 0) + 1; begin(m); };
      const play = b.play.bind(b); b.play = (m, ...a) => { if (['dazed', 'listen', 'stuck'].includes(m)) log.moves[m] = (log.moves[m] ?? 0) + 1; play(m, ...a); };
      window.clock = 5;
      window.dread = new WeakMap();
    }
    Object.assign(log, { hits: {}, moves: {} });
    hero.health.heal(1000);
    if (b.state !== 'asleep') { b.leave(); hero.place(...far, -1.6); for (let i = 0; i < 1500 && b.state !== 'asleep'; i++) { clock += dt; b.update(dt, clock); } b.wary = false; }
    hero.place(...near, -1.6);
    const from = clock, parts = [], fears = {};
    let openTime = 0, part = -1, low = 100, stuck = 0;
    // It needs `react` seconds to act on what it sees, as people do. A small glow says a ring is coming, so it is a cue and not a blow to flee from.
    const glows = (w) => w.size.shape === 'circle' && w.size.radius === 1.7;
    const cue = (w) => (w.size.shape === 'wave' ? Math.min(w.start, ...warnings.live.filter((g) => glows(g) && Math.hypot(g.at.x - w.at.x, g.at.z - w.at.z) < 0.1 && g.start < w.start && g.end > w.start - 0.1).map((g) => g.start)) : w.start);
    const live = () => warnings.live.filter((w) => { if (w.gone <= clock || glows(w)) return false; w.cue ??= cue(w); return clock - w.cue >= react; });
    while (clock - from < 420) {
      clock += dt; U.uTime.value = clock;
      const dark = (b.lamps ?? []).filter((l) => !l.lit).sort((p, q) => p.at.distanceTo(hero.pos) - q.at.distanceTo(hero.pos))[0]; // the last boss's lamps come first
      const to = new V().subVectors(dark ? dark.at : b.low ? b.bell : b.pos, hero.pos).setY(0), d = dark ? 99 : to.length() + (b.low ? 0.9 : 0); to.normalize(); // a bell that hangs low is worth more than the sheep
      const ball = (b.balls ?? []).find((s) => s.row.wait < -react && (hero.pos.x - s.at.x) * s.vx + (hero.pos.z - s.at.z) * s.vz > 0 && Math.hypot(hero.pos.x - s.at.x, hero.pos.z - s.at.z) < 2.3 && Math.abs((hero.pos.x - s.at.x) * s.vz - (hero.pos.z - s.at.z) * s.vx) / Math.hypot(s.vx, s.vz) < 1);
      if (ball && !dread.has(ball.row)) dread.set(ball.row, Math.random() < skill);
      let want = new V(), face = Math.atan2(to.x, to.z);
      const reach = (w) => Math.hypot(hero.pos.x - w.at.x, hero.pos.z - w.at.z) - w.size.radius * w.progress; // how far a ring still has to come
      // --- the Harbourmaster: shelter from its gale, ground inside or outside a swung anchor, whirlwinds to walk round
      const gale = live().find((w) => w.size.shape === 'fan' && w.size.radius > 15 && w.end > clock), turn = live().find((w) => w.size.shape === 'fan' && w.size.from && w.size.arc > 3 && w.end > clock && w.covers(hero.pos, 0.25));
      if (gale && !(gale.end in fears)) fears[gale.end] = Math.random() < skill;
      if (turn && !dread.has(turn)) dread.set(turn, Math.random() < skill);
      const lane = live().find((w) => w.size.shape === 'lane' && w.end > clock && w.covers(hero.pos, 0.35));
      if (lane && !dread.has(lane)) dread.set(lane, Math.random() < skill);
      const devil = (b.devils ?? []).find((q) => q.k > 0.3 && Math.hypot(q.at.x - hero.pos.x, q.at.z - hero.pos.z) < 1.7);
      let walk = null;
      if (gale && fears[gale.end]) {
        const safe = b.posts.standing.map((q) => q.safe).filter((q) => q.y > b.pos.y - 1).sort((q, r) => Math.hypot(q.x - hero.pos.x, q.z - hero.pos.z) - Math.hypot(r.x - hero.pos.x, r.z - hero.pos.z))[0];
        walk = new V(safe.x - hero.pos.x, 0, safe.z - hero.pos.z);
        // round the machine and round the post, as anyone would
        for (const [o, r] of [[b.pos, 2.4], ...b.posts.standing.map((q) => [q.at, 1.0])]) { const out = new V(hero.pos.x - o.x, 0, hero.pos.z - o.z), d = out.length(); if (d < r && out.dot(walk) < 0) { const s = new V(out.z, 0, -out.x).normalize(); if (s.dot(walk) < 0) s.negate(); walk.normalize().multiplyScalar(0.2).add(s); } }
        if (Math.hypot(safe.x - hero.pos.x, safe.z - hero.pos.z) < 0.25) walk = new V();
      } else if (turn && dread.get(turn)) { const out = new V().subVectors(hero.pos, turn.at).setY(0), d = out.length(); walk = d < 4.9 ? out.negate() : out; }
      else if (lane && dread.get(lane)) { const s = Math.sin(lane.heading), c = Math.cos(lane.heading), side = c * (hero.pos.x - lane.at.x) - s * (hero.pos.z - lane.at.z); walk = new V(c, 0, -s).multiplyScalar(side < 0 ? -1 : 1); }
      else if (devil && Math.random() < 0.5 + skill / 2) walk = new V(hero.pos.x - devil.at.x, 0, hero.pos.z - devil.at.z);
      const danger = gale || turn ? null : live().find((w) => w.size.shape !== 'wave' && w.end - clock < 0.3 && w.end > clock && w.covers(hero.pos, 0.3));
      const wave = live().find((w) => w.size.shape === 'wave' && reach(w) > -0.3 && reach(w) < 1.2);
      const w = danger ?? wave;
      if (w && !dread.has(w)) { dread.set(w, Math.random() < skill); }
      if (w && dread.get(w) && hero.doing !== 'roll') {
        const away = new V().subVectors(hero.pos, w.at).setY(0).normalize();
        want = w.size.shape === 'wave' ? away.negate() : w.size.shape === 'lane' ? new V(to.z, 0, -to.x) : away;
        hero.vel.copy(want).multiplyScalar(5); hero.act('roll');
      } else if (ball && dread.get(ball.row)) { // strikes the snowball that would roll over it
        face = Math.atan2(ball.at.x - hero.pos.x, ball.at.z - hero.pos.z); if (hero.doing !== 'roll') hero.act('attack');
      } else if (b.hidden) { want = new V(0.6 - hero.pos.x, 0, 0.4 - hero.pos.z).multiplyScalar(0.4).clampLength(0, 1); // gone in the snow: back to the middle
      } else if (b.surging && clock - b.surging.start >= react && (b.surging.go ??= Math.random() < skill)) { // Moonwater's heron: up onto the nearest stone that is still dry
        const s = STONES.filter((s) => s.h > flood.level.value + 0.04).sort((p, q) => Math.hypot(p.x - hero.pos.x, p.z - hero.pos.z) - Math.hypot(q.x - hero.pos.x, q.z - hero.pos.z))[0];
        want = new V(s.x - hero.pos.x, 0, s.z - hero.pos.z); if (want.length() < 0.5) want.set(0, 0, 0); else want.normalize();
      } else if (walk) { if (walk.length() > 0.01) want = walk.normalize(); if (hero.doing === 'roll') want = new V(); }
      else if (b.state !== 'shift' && b.state !== 'wake') {
        const under = live().find((w) => w.size.shape === 'circle' && w.end > clock && w.progress > 0.25 && w.covers(hero.pos, 0.4) && dread.get(w) !== false); // seen it: walk out
        if (under && !dread.has(under)) dread.set(under, Math.random() < skill);
        if (under && dread.get(under)) want = new V().subVectors(hero.pos, under.at).setY(0).normalize();
        else if (d > 2.9 && !live().some((w) => w.size.shape === 'circle' && w.end > clock && w.covers(new V().copy(hero.pos).addScaledVector(to, 0.5), 0.4))) want = to; else if (d > 2.9) want = new V(); else if (hero.doing !== 'roll' && !live().some((w) => w.end > clock && w.end - clock < 0.75 && w.size.shape !== 'wave' && w.covers(hero.pos, 0.3) || w.size.shape === 'wave' && Math.hypot(hero.pos.x - w.at.x, hero.pos.z - w.at.z) > w.size.radius * w.progress && Math.hypot(hero.pos.x - w.at.x, hero.pos.z - w.at.z) - w.size.radius * w.progress < 4.5) && Math.random() < 0.12) hero.act('attack');
      }
      hero.update(dt, clock, want, face); combat.update(dt, clock); warnings.update(clock); b.update(dt, clock);
      if (b.open) openTime += dt;
      low = Math.min(low, hero.health.current);
      if (b.part !== part) { part = b.part; parts.push(+(clock - from).toFixed(0)); }
      if (![b.pos.x, b.pos.z, b.heading, hero.pos.x].every(Number.isFinite)) return { broken: 'NaN' };
      if (b.health.dead || hero.health.dead) break;
    }
    const won = b.health.dead, seconds = Math.round(clock - from);
    if (won) { // watch the ending through, then put everything back for the next fight
      for (let i = 0; i < 1000; i++) { clock += dt; hero.update(dt, clock, new V()); b.update(dt, clock); }
      const end = b.state + (b.spot || b.walking ? ' still walking' : '') + ` gate stones flying: ${[...(b.body.loose ?? new Map()).values()].filter((l) => l.go).length}`;
      return { won, seconds, parts, low: Math.round(low), openTime: Math.round(openTime), hits: log.hits, moves: log.moves, end, again: false };
    }
    const left = Math.round(b.health.ratio * 100);
    hero.health.heal(1000); hero.act('rise');
    return { won, seconds, parts, bossLeft: `${left}%`, openTime: Math.round(openTime), hits: log.hits, moves: log.moves };
  }, { skill: +(flags.skill ?? 0.7), react: +(flags.react ?? 0.3), gear: +(flags.gear ?? 0), rarity: flags.rarity ?? 'rare', ...({ glasswood: { far: [-30, 4], near: [-45, 1] }, moonwater: { far: [-34, 12], near: [-44, 14] }, reach: { far: [-46, 3], near: [-65, -1] }, bellfrost: { far: [-1, 17], near: [1.2, -0.6] } }[flags.map] ?? { far: [-34, 6], near: [-44.5, 8] }), first });
  first = r.won; // a win reloads the page, so the next fight sets everything up again
  console.log(JSON.stringify(r));
  if (r.won) { await page.reload(); await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 }); }
}
await browser.close();
