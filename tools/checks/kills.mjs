// Rules of how enemies end. See combat.mjs for how a check works, and `node tools/kill.mjs` for pictures.
export default {
  'every enemy falls away from whoever struck it, lies still, and is gone soon after': async () => {
    const { hero, fight, enemies, warnings, THREE, U } = fun, kinds = [...new Set(Object.values(places.MAPS).flatMap((m) => (m.encounters ?? []).flatMap((e) => e.waves.flat().map((s) => s.kind))))], wrong = [], { spawn } = places.world.map;
    await enemies.bring(kinds);
    const [px, pz] = [-15, 4], t0 = U.uTime.value;
    let t = 1300;
    for (const kind of kinds) for (const way of [0.4, 2.5, 4.6]) {
      const x = Math.sin(way), z = Math.cos(way), e = enemies.spawn(kind, px, pz, { level: 1, elite: false }, true);
      hero.place(px - x * 1.6, pz - z * 1.6, way);
      const strike = (o) => fight.strike(o, { from: hero, kind: 'test', damage: 1e6, push: 4 });
      strike(e);
      const parts = e.body.remains ?? null;
      if (!parts) { for (const h of enemies.all) if (h.noLoot === false && !h.asleep) h.vanish(); for (const h of [...enemies.all]) if (h.kind.startsWith(kind) && !h.health.dead) h.vanish(); continue; } // it splits in two instead
      parts.walls = []; // props near by would turn some aside, which is right in play
      const lying = parts.pieces.filter((p) => !p.brief), from = lying.map((p) => p.p.clone()), s = e.body.root.scale.x;
      const run = (until) => { while (parts.age < until && !e.gone) { t += 1 / 60; U.uTime.value = t; warnings.update(t); enemies.update(1 / 60, t); } };
      run(1.2);
      let along = 0, across = 0;
      lying.forEach((p, i) => { const dx = (p.p.x - from[i].x) * s, dz = (p.p.z - from[i].z) * s; along += (dx * x + dz * z) / lying.length; across += (dx * z - dz * x) / lying.length; });
      if (!(along > 0.25) || Math.abs(across) > along * 0.6 + 0.2) wrong.push(`${kind} went ${along.toFixed(2)} m along a blow and ${across.toFixed(2)} m to the side`);
      run(1.5);
      if (lying.some((p) => p.depth > 0)) wrong.push(`${kind} sinks before anyone has seen it lie`);
      run(6);
      if (!e.gone || parts.age > 4.2) wrong.push(`${kind} still lies there after ${parts.age.toFixed(1)} s`);
    }
    hero.place(spawn.x, spawn.z, spawn.heading);
    U.uTime.value = t0;
    return [...new Set(wrong)].join('\n          ');
  },
  'only the last of a group makes time hang, and only a few of the beaten lie about': async () => {
    const { hero, fight, enemies, THREE, U } = fun, { id, spawn } = places.world.map, plan = { at: [-15, 4], wake: 0, waves: [[...Array(8)].map((_, i) => ({ kind: 'rustling', x: -17 + (i % 4), z: 3 + (i >> 2) * 1.5 }))] };
    await enemies.enter([plan]);
    let t = 1600, wrong;
    const all = [...enemies.all];
    hero.place(-15, 1, 0);
    fight.slow = 0;
    for (const [i, e] of all.entries()) {
      fight.strike(e, { from: hero, kind: 'test', damage: 1e6 });
      if (i < 7 && fight.slow > 0) { wrong = `Time hung at number ${i + 1} of 8`; break; }
    }
    if (!wrong && !(fight.slow > 0.2 && fight.slow < 0.5)) wrong = `The last one held time for ${fight.slow} s`;
    fight.slow = 0;
    for (let i = 0; i < 66; i++) { t += 1 / 60; U.uTime.value = t; enemies.update(1 / 60, t); }
    const lie = enemies.all.filter((e) => e.health.dead && !e.gone).length;
    if (!wrong && lie > 6) wrong = `${lie} beaten enemies lie about at once`;
    await enemies.enter(places.world.map.encounters);
    hero.place(spawn.x, spawn.z, spawn.heading);
    return wrong;
  },
};
