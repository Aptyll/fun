// Fights the Wandering Hill many times with a simple test player and reports how it went. Nothing is drawn, so a fight takes seconds.
// Usage: node tools/hill.mjs [--fights=3] [--skill=0.7] [--react=0.3] [--helpers=0] [--share=0.25] [--gear=0] [--rarity=magic]
// skill is the chance to dodge a warned blow, helpers are stand-ins who deal `share` of what the player deals. Needs playwright and a running `npm run dev`.
import { flags, openBrowser, openGame } from './lib/game.mjs';

const browser = await openBrowser(), page = await openGame(browser, `still&map=${flags.map ?? 'autumn'}`, { width: 64, height: 40 });
await page.evaluate(async ({ gear, rarity }) => {
  const f = window.fun;
  if (gear) { const { makeItem, SLOTS } = await import('/src/loot/items.ts'); for (const s of SLOTS) f.loot.gear.take(makeItem(gear, rarity, s, () => 0.5)); }
  await f.events.all.find((e) => e.id === 'hill').prepare();
  window.clock = 5; window.log = { hits: {}, dealt: 0 };
  f.fight.on('hit', (h) => { if (h.target === f.hero && h.lost) (log.hits[h.moved ?? h.kind] ??= []).push(Math.round(h.lost)); if (h.from === f.hero && h.target.kind === 'hill') log.dealt += h.lost; });
}, { gear: +(flags.gear ?? 0), rarity: flags.rarity ?? 'magic' });
for (let n = 0; n < +(flags.fights ?? 3); n++) {
  console.log(`fight ${n + 1}`, JSON.stringify(await page.evaluate(({ skill, react, helpers, share }) => {
    const f = window.fun, { hero, events, fight, warnings } = f, V = f.THREE.Vector3, dt = 1 / 60, hill = events.all.find((e) => e.id === 'hill');
    Object.assign(log, { hits: {}, dealt: 0 });
    hero.health.heal(1e4); hero.place(-31.6, -12.6, 3.1); events.leave(); events.wait = 1e9;
    events.begin('hill');
    return new Promise((done) => setTimeout(() => {
      const run = (want, face) => { clock += dt; f.U.uTime.value = clock; hero.update(dt, clock, want, face); f.combat.update(dt, clock); warnings.update(clock); events.update(dt, true); };
      for (let i = 0; i < 60 * 40 && hill.mood !== 'stay'; i++) run(new V());
      const from = clock, dread = new WeakMap(), broke = [], moves = {}; let was = null, count = 0, given = 0, low = 1, inert = 0;
      const pals = Array.from({ length: helpers }, () => ({}));
      while (clock - from < 480 && !hill.outcome && !hero.health.dead) {
        const foe = hill.crystals.filter((c) => fight.fighters.has(c) && !c.health.dead && !c.safe).sort((p, q) => p.pos.distanceTo(hero.pos) - q.pos.distanceTo(hero.pos))[0];
        let want = new V(), face;
        const live = warnings.live.filter((w) => w.gone > clock && w.end > clock && clock - w.start >= react);
        const ring = live.find((w) => { if (w.size.shape !== 'wave') return false; const d = Math.hypot(hero.pos.x - w.at.x, hero.pos.z - w.at.z) - (w.size.from + (w.size.radius - w.size.from) * w.progress); return d > -0.3 && d < 1.1; });
        const area = live.find((w) => w.size.shape !== 'wave' && w.covers(hero.pos, 0.3)), w = area ?? ring;
        if (w && !dread.has(w)) dread.set(w, Math.random() < skill);
        if (w && dread.get(w)) {
          const out = new V().subVectors(hero.pos, w.at).setY(0); if (w !== ring) out.add(new V().subVectors(hero.pos, hill.at).setY(0).normalize().multiplyScalar(0.8)); out.normalize(); // and away from its body, which stands in the way
          want = w === ring ? out.negate() : out; face = Math.atan2(want.x, want.z);
          if ((w === ring || w.end - clock < 0.35) && hero.doing !== 'roll') { hero.vel.copy(want).multiplyScalar(5); hero.act('roll'); }
        } else if (foe) {
          const to = new V().subVectors(foe.pos, hero.pos).setY(0), d = to.length() - foe.radius; to.normalize(); face = Math.atan2(to.x, to.z);
          if (d > 1.3) want = to; else if (Math.random() < 0.14) hero.act('attack');
        }
        run(want, face);
        if (foe && helpers) { const gained = log.dealt - given; given = log.dealt; for (const p of pals) if (gained > 0) fight.strike(foe, { from: p, damage: gained * share, kind: 'pal', power: 0.3 }); }
        if (hill.move && hill.move !== was) moves[hill.move.name] = (moves[hill.move.name] ?? 0) + 1; was = hill.move;
        const b = hill.crystals.filter((c) => c.health.dead).length; if (b !== count) { count = b; broke.push(Math.round(clock - from)); }
        low = Math.min(low, hero.health.ratio); if (!hill.move && hill.mood === 'fight') inert += dt;
        if (![hill.at.x, hill.at.z, hero.pos.x].every(Number.isFinite)) return done({ broken: 'NaN' });
      }
      const hits = Object.values(log.hits).flat();
      done({ end: hill.outcome ?? (hero.health.dead ? 'fell' : 'timeout'), seconds: Math.round(clock - from), broke, dealtPerSecond: Math.round(log.dealt / (clock - from)), hits: hits.length, hurt: hits.reduce((a, b) => a + b, 0), max: hero.health.max, moves, idle: Math.round(inert) });
    }, 60));
  }, { skill: +(flags.skill ?? 0.7), react: +(flags.react ?? 0.3), helpers: +(flags.helpers ?? 0), share: +(flags.share ?? 0.25) })));
}
await browser.close();
