// Every enemy can be heard. See combat.mjs for how a check works.
export default {
  'every attack is warned of by a sound of its own, and every enemy is heard waking, being hit and falling': async () => {
    const { hero, fight, enemies, warnings, sounds, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id, wrong = new Set();
    const play = sounds.play;
    let t = 700, heard = [];
    sounds.play = function (name, o) { heard.push(name); return play.call(this, name, o); };
    const step = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); };
    const of = (foe, end) => heard.some((n) => n.startsWith(`enemy.${foe}.`) && (!end || end.some((e) => n.endsWith(`.${e}`))));
    try {
      for (const { id, encounters = [] } of Object.values(places.MAPS)) {
        const kinds = new Set(encounters.flatMap((e) => e.waves.flat()).map((s) => s.kind));
        if (!kinds.size) continue;
        await travel(id);
        for (const kind of kinds) {
          const foe = enemies.all.find((e) => e.kind === kind && e.asleep);
          if (!foe) continue;
          heard = [];
          hero.place(foe.pos.x + 2.2, foe.pos.z + 0.8, 0);
          foe.rouse();
          let warned = false;
          for (let i = 0; i < 900 && !warned; i++) {
            const now = foe.attacking;
            step();
            if (!now && foe.attacking) { warned = true; if (!heard.some((n) => n.startsWith(`warn.${kind}.`))) wrong.add(`${id}: the ${kind} attacked without a warn.${kind} sound`); }
          }
          if (!warned) { wrong.add(`${id}: the ${kind} never attacked in 15 seconds`); continue; }
          if (!of(kind, ['wake'])) wrong.add(`${id}: the ${kind} woke in silence`);
          let struck = false; // some spend a while out of reach underground, so keep trying
          for (let i = 0; i < 600 && !struck; i++) { heard = []; fight.strike(foe, { from: hero, damage: 0.01, kind: 'test' }); struck = of(kind, ['hit', 'block', 'shut']); step(); }
          if (!struck) wrong.add(`${id}: a blow on the ${kind} was silent`);
          heard = [];
          for (let i = 0; i < 1200 && !foe.health.dead; i++) { fight.strike(foe, { from: hero, damage: 1e6, kind: 'test' }); step(); }
          if (!of(kind, ['end', 'split'])) wrong.add(`${id}: the ${kind} fell in silence`);
          for (const e of [...enemies.all]) if (e.hunting) fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
        }
      }
    } finally { sounds.play = play; }
    await travel(start);
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, places.world.map.spawn.heading);
    for (let i = 0; i < 200; i++) step();
    hero.health.current = hero.health.max;
    return [...wrong].join('\n          ');
  },
};
