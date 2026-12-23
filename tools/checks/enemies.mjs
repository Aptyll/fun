// Rules of the enemies and their fights. See combat.mjs for how a check works.
export default {
  'no fight reaches the places where the hero arrives': () => {
    const wrong = [];
    for (const { id, spawn, arrive, encounters = [] } of Object.values(places.MAPS)) for (const { at, wake, waves } of encounters) {
      for (const p of [spawn, arrive]) {
        const gap = Math.hypot(p.x - at[0], p.z - at[1]);
        if (gap < wake + 2) wrong.push(`${id}: the fight at ${at} wakes ${gap.toFixed(1)} m from an arrival point`);
        for (const s of waves.flat()) if (Math.hypot(p.x - s.x, p.z - s.z) < 6) wrong.push(`${id}: a ${s.kind} waits at ${s.x}, ${s.z}, right by an arrival point`);
      }
    }
    return wrong.join('\n          ');
  },
  'a sleeper wakes, hurts the hero, and falls': () => {
    const { hero, fight, enemies, warnings, THREE } = fun, still = new THREE.Vector3(), { encounters, spawn } = places.world.map;
    const spot = encounters[0].waves[0][0], [foe] = fight.within('enemy', new THREE.Vector3(spot.x, 0, spot.z), 1);
    if (!foe) return 'Nobody waits at the first fight';
    if (!foe.asleep) return 'The first enemy was awake before the hero came near';
    let hurt = 0, t = 80;
    const off = fight.on('hit', (h) => { if (h.target === hero) hurt++; });
    hero.place(spot.x + 2, spot.z + 1, 0);
    for (let i = 0; i < 900 && !hurt; i++) { t += 1 / 60; fun.U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); }
    const seen = enemies.heat;
    fight.strike(foe, { from: hero, damage: 1e6, kind: 'test' });
    for (let i = 0; i < 300; i++) { t += 1 / 60; fun.U.uTime.value = t; enemies.update(1 / 60, t); }
    if (typeof off === 'function') off();
    hero.place(spawn.x, spawn.z, spawn.heading);
    hero.health.current = hero.health.max;
    if (!hurt) return 'The hero stood beside it for 15 seconds without a blow';
    if (!seen) return 'It attacked, but enemies.heat stayed 0, so the music would not know';
    if (!foe.health.dead || enemies.heat) return 'A huge blow did not end the fight';
  },
};
