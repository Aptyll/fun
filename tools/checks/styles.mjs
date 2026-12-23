// Each kind of blade is fought with in its own way. Same rules as in combat.mjs: self-contained, and everything is put back.
const bench = `(() => {
  const { hero, fight, loot, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, worn = loot.gear.worn.blade;
  let t = 400; const log = [];
  fight.on('hit', (h) => { if (h.from === hero && !h.echo) log.push({ kind: h.kind, target: h.target, t }); });
  const run = (n, press) => { for (let i = 0; i < n; i++) { if (press) hero.act('attack', 0); const dt = fight.pace(1 / 60); t += 1 / 60; hero.update(dt, t, still); } };
  const hold = (blade) => { if (blade) loot.gear.worn.blade = blade; else delete loot.gear.worn.blade; loot.gear.changed(false); };
  return {
    log, run,
    take(kind) { hold(kind && { id: 'check', kind, rarity: 'common', level: 1, roll: 0.5, extra: [], temper: 0 }); hero.act('roll'); run(150); hero.place(spawn.x, spawn.z, 0); log.length = 0; },
    dummy(x, z) { const d = { side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e6, current: 1e6 }), surface: 'metal', weight: Infinity }; fight.add(d); return d; },
    done(...d) { d.forEach((x) => fight.remove(x)); hold(worn); hero.act('roll'); run(150); hero.health.heal(1e6); },
  };
})()`;
const check = (body) => new Function(`const B = ${bench}, { hero, fight, THREE } = fun;\n${body}`);

export default {
  'each blade has its own chain of blows': check(`
    const wrong = [];
    for (const [kind, want] of [['greatsword', 'slash backslash slam slash'], ['cleaver', 'reap fell reap'], ['longblade', 'nick flick flurry flurry pierce nick'], [undefined, 'slash backslash slam slash']]) {
      B.take(kind);
      const d = B.dummy(0, 1.4);
      B.run(240, true);
      fight.remove(d);
      const got = B.log.map((l) => l.kind).join(' ');
      if (!got.startsWith(want)) wrong.push((kind ?? 'no blade') + ' gave ' + got);
    }
    B.done();
    return wrong.join('; ');`),
  'the cleaver sweeps wide, the longblade reaches far': check(`
    const beside = B.dummy(1.7, -0.6), far = B.dummy(0, 3.5), met = {};
    for (const kind of ['greatsword', 'cleaver', 'longblade']) { B.take(kind); hero.pick = () => null; B.run(100, true); delete hero.pick; met[kind] = [B.log.some((l) => l.target === beside), B.log.some((l) => l.target === far)].join(); }
    B.done(beside, far);
    if (!met.cleaver.startsWith('true')) return 'the cleaver missed what stood beside the hero';
    if (met.longblade !== 'false,true') return 'the longblade should hit far ahead and nothing beside: ' + met.longblade;`),
  'a heavy blow stops a greatsword, not a cleaver': check(`
    const got = {};
    for (const kind of ['greatsword', 'cleaver']) {
      B.take(kind); hero.act('attack', 0); B.run(8);
      const before = hero.health.current;
      fight.strike(hero, { from: null, damage: 5, kind: 'test', power: 1.8, dir: new THREE.Vector3(0, 0, 1) });
      B.run(2); got[kind] = hero.doing;
      if (hero.health.current >= before) got[kind] = 'unhurt';
    }
    B.done();
    if (got.greatsword !== 'hit' || got.cleaver !== 'reap') return JSON.stringify(got);`),
  'no blade is far stronger than the others against one enemy, at level 1 and at level 30': check(`
    const crit = hero.stats.base.critChance, wrong = [];
    hero.stats.base.critChance = 0;
    for (const [level, damage] of [[1, 0], [30, 0.58]]) { // 2% more damage with each level
      const rate = {};
      hero.stats.set('check', { more: { damage } });
      for (const kind of ['greatsword', 'cleaver', 'longblade']) { B.take(kind); const d = B.dummy(0, 1.4); B.run(1200, true); rate[kind] = Math.round((1e6 - d.health.current) / 20); fight.remove(d); }
      const all = Object.values(rate);
      if (Math.max(...all) > Math.min(...all) * 1.2) wrong.push('damage a second at level ' + level + ': ' + JSON.stringify(rate));
    }
    hero.stats.set('check'); hero.stats.base.critChance = crit;
    B.done();
    if (wrong.length) return wrong.join('; ');`),
  'quick blows barely hold the action, heavy ones do': check(`
    const d = B.dummy(0, 1.4), held = (power) => { fight.pace(1); fight.strike(d, { from: null, damage: 1, kind: 'test', power }); return 1 - fight.pace(1); };
    const quick = held(0.8), heavy = held(1.7);
    B.done(d);
    if (quick > 0.03 || heavy < 0.05) return 'held for ' + quick.toFixed(3) + ' s and ' + heavy.toFixed(3) + ' s';`),
  'no chain stops a running hero before its blow has landed': check(`
    const wrong = [], ahead = new THREE.Vector3();
    hero.pick = () => null; // nothing to step toward, so only his own speed counts
    for (const kind of ['greatsword', 'cleaver', 'longblade']) {
      B.take(kind);
      let slowest = 9, waiting = false, now = 9;
      fight.on('swing', () => { if (waiting) slowest = Math.min(slowest, now); });
      waiting = true;
      for (let i = 0; i < 150; i++) {
        ahead.set(Math.sin(i / 12), 0, Math.cos(i / 12)); // round in a circle, clear of walls
        hero.act('attack', 0);
        now = Math.hypot(hero.vel.x, hero.vel.z);
        hero.update(1 / 60, 900 + i / 60, ahead);
      }
      waiting = false;
      if (slowest < 1.5) wrong.push(kind + ' down to ' + slowest.toFixed(1) + ' m/s');
    }
    delete hero.pick;
    B.done();
    return wrong.join('; ');`),
};
