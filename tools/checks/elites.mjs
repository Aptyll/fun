// Rules of the elites and their powers. See combat.mjs for how a check works.
export default {
  'every power hurts a hero who ignores it, warns first, and leaves nothing behind': async () => {
    if (places.world.map.id !== 'autumn') return;
    const { hero, fight, enemies, warnings, U, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, wrong = [];
    const KIND = { ring: 'ringing', scorch: 'smouldering', burst: 'brimming', tether: 'tethered', crush: 'drawing' }, x = -12, z = 3.4;
    enemies.clear(); // nobody else may join in
    let t = 900, seen = {}, early = 0;
    fight.on('hit', (h) => {
      if (h.target !== hero || !KIND[h.kind]) return;
      seen[h.kind] = (seen[h.kind] ?? 0) + 1;
      if (['ring', 'burst', 'crush'].includes(h.kind) && !warnings.live.some((w) => w.gone > t && w.covers(hero.pos, hero.radius) && t - w.start > (h.kind === 'ring' ? 0.05 : 0.9))) early++;
    });
    const step = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); };
    for (const [blow, power] of Object.entries(KIND)) {
      seen = {}; early = 0;
      hero.place(x, z, 0);
      const foe = enemies.spawn('rustling', x - 3, z, { level: 1, elite: true, power }, true), other = enemies.spawn('rustling', x + 3, z, { level: 1, elite: false }, true);
      foe.rouse(0, true); other.rouse();
      // stand in the way of a trail or a line, which nobody promises to bring to a hero who stands still
      for (let i = 0; i < 60 * 25 && !seen[blow]; i++) {
        if (blow === 'burst' && i > 60 && i % 60 === 0 && foe.health.ratio > 0.2) fight.strike(foe, { from: null, damage: foe.health.max * 0.12, kind: 'test' });
        if (blow === 'burst') hero.place(foe.pos.x + 1, foe.pos.z + 1, 0);
        if (blow === 'scorch' && foe.pos.distanceTo(hero.pos) > 1.5) { const s = enemies.light.scorches.at(-1); if (s) hero.place(s.b.x, s.b.z, 0); }
        if (blow === 'tether' && i % 30 === 0) hero.place((foe.pos.x + other.pos.x) / 2, (foe.pos.z + other.pos.z) / 2, 0);
        step();
      }
      if (!seen[blow]) wrong.push(`${power}: no "${blow}" reached a hero who did nothing in 25 seconds`);
      if (early) wrong.push(`${power}: a blow landed without a warning over the hero`);
      if (power === 'tethered') {
        const before = foe.health.current;
        fight.strike(other, { from: null, damage: 1e6, kind: 'test' });
        step(); step();
        if (!foe.reeling || foe.health.current >= before) wrong.push('tethered: beating the companion did not throw the elite off balance');
      }
      for (const e of [foe, other]) { if (e.hidden) step(); fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); }
      for (let i = 0; i < 480; i++) step();
      if (enemies.powers.length || enemies.light.hoops.length || enemies.light.bubbles.length || enemies.light.scorches.length) wrong.push(`${power}: something of it was still there eight seconds after it fell`);
    }
    hero.place(spawn.x, spawn.z, spawn.heading);
    await enemies.enter(places.world.map.encounters);
    return wrong.join('\n          ');
  },
  'an elite with a power drops a rare item or better': () => {
    if (places.world.map.id !== 'autumn') return;
    const { hero, fight, enemies, loot } = fun, { spawn } = places.world.map, drop = loot.loot.drop, got = [];
    loot.loot.drop = (at, o) => { got.push(o.rarity ?? o.best); return null; };
    const foe = enemies.spawn('rustling', spawn.x - 4, spawn.z, { level: 1, elite: true, power: 'ringing' });
    try { fight.strike(foe, { from: hero, damage: 1e6, kind: 'test' }); } finally { loot.loot.drop = drop; }
    for (let i = 0; i < 200; i++) enemies.update(1 / 60, 1200 + i / 60);
    if (!got.some((r) => r === 'rare' || r === 'legendary')) return `It dropped ${got.join(', ') || 'nothing'}`;
  },
  'chance brings elites to big fights only, and at most one to each': async () => {
    const { enemies } = fun, { encounters = [] } = places.world.map, luck = enemies.luck, wrong = [];
    try {
      enemies.luck = () => 0;
      await enemies.enter(encounters);
      enemies.fights.forEach((f, i) => {
        const n = f.waves.flat().filter((e) => e.power).length, all = f.waves.flat().length, planned = f.plan.waves.flat().filter((s) => s.elite).length;
        if (n !== (planned || (all >= 3 && f.level > 1 ? 1 : 0))) wrong.push(`Fight ${i} with ${all} enemies has ${n} elites`);
      });
    } finally { enemies.luck = luck; await enemies.enter(encounters); }
    return wrong.join('\n          ');
  },
};
