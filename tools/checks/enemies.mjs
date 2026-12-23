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
    const spot = encounters.find((e) => e.waves.flat().length === 1).waves[0][0], [foe] = fight.within('enemy', new THREE.Vector3(spot.x, 0, spot.z), 1);
    if (!foe) return 'Nobody waits at the fight against one alone';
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
  'a wide blow cannot reach the next wave in its sleep, and can once it wakes': async () => {
    const { hero, fight, enemies, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    await travel('glasswood');
    const { at, waves } = places.world.map.encounters.at(-1), of = (w) => waves[w].map((s) => enemies.all.find((e) => e.kind === s.kind && Math.hypot(e.home.x - s.x, e.home.z - s.z) < 0.5));
    const first = of(0), next = of(1), strike = (e) => fight.strike(e, { from: hero, damage: 1, kind: 'test' });
    let t = 600, wrong;
    const run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); if (until?.()) return true; } return false; };
    if ([...first, ...next].some((e) => !e)) wrong = 'Someone of the last fight is missing';
    else {
      hero.place(at[0], at[1], 0);
      run(2);
      if (!first[0].hunting) wrong = 'The first wave did not wake';
      else if (next.some((e) => !e.asleep)) wrong = 'The second wave did not wait for the first';
      else if (next.some(strike)) wrong = 'A blow reached the second wave in its sleep';
      else {
        for (let i = 0; i < 40 && !next.every((e) => e.hunting); i++) { for (const e of enemies.all) if (e.hunting && !next.includes(e)) fight.strike(e, { from: hero, damage: 1e6, kind: 'test' }); run(0.5); }
        if (!next.every((e) => e.hunting)) wrong = 'The second wave never woke';
        else if (!next.every(strike)) wrong = 'Awake, the second wave still could not be struck';
      }
    }
    await travel(start);
    hero.health.current = hero.health.max;
    return wrong;
  },
  'after a fall enemies keep half their wounds, and mend them all when the hero runs': () => {
    const { hero, fight, enemies, warnings, fall, THREE, U } = fun, still = new THREE.Vector3(), { encounters, spawn } = places.world.map, { at, waves } = encounters.find((e) => e.waves.flat().some((s) => s.kind === 'scrapjaw'));
    const spot = waves.flat().find((s) => s.kind === 'scrapjaw'), foe = enemies.all.find((e) => e.kind === 'scrapjaw' && Math.hypot(e.home.x - spot.x, e.home.z - spot.z) < 0.5);
    if (!foe) return 'The first Scrapjaw is missing';
    let t = 900;
    const run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; fall.update(1 / 60); warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); if (until?.()) return; } };
    const meet = () => { hero.place(foe.home.x + 3, foe.home.z, 0); hero.health.current = hero.health.max; run(4, () => foe.hunting); foe.health.current = foe.health.max * 0.4; };
    const after = () => { hero.place(foe.home.x + 24, foe.home.z, 0); run(16, () => foe.asleep); return foe.health.ratio; };
    meet();
    if (!foe.hunting) return 'It did not wake';
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    run(5, () => !hero.down);
    const fallen = after();
    meet();
    const ran = after();
    fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
    run(3);
    hero.place(spawn.x, spawn.z, spawn.heading);
    hero.health.current = hero.health.max;
    if (Math.abs(fallen - 0.7) > 0.03) return `After a fall it stood at ${Math.round(fallen * 100)}% of its health instead of 70%`;
    if (ran < 0.99) return `After the hero ran it stood at ${Math.round(ran * 100)}%`;
  },
  'a Rustling finds the open side of a nook': () => {
    if (places.world.map.id !== 'autumn') return;
    const { hero, enemies, warnings, fight, THREE, U } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, x = -2.27, z = 4.71; // between three rocks, open to a fifth of the sides
    const late = [];
    let t = 1500;
    for (const [dx, dz] of [[3, 1], [-3, 2], [1, -3.2]]) {
      hero.place(x, z, 0);
      const foe = enemies.spawn('rustling', x + dx, z + dz);
      foe.rouse();
      let after = 0;
      for (; after < 8 && !foe.attacking; after += 1 / 60) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); }
      if (after >= 8) late.push(`from ${dx}, ${dz}`);
      fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
      for (let i = 0; i < 200; i++) { t += 1 / 60; enemies.update(1 / 60, t); }
    }
    hero.place(spawn.x, spawn.z, spawn.heading);
    hero.health.current = hero.health.max;
    if (late.length) return `It never leapt within 8 s, coming ${late.join(' and ')}`;
  },
  'an enemy behind a wall keeps moving instead of standing there': () => {
    if (places.world.map.id !== 'autumn') return;
    const { hero, fight, enemies, warnings, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, x = -14.8, z = -11.6; // a nook that once held a Rustling for good
    let t = 200, stood = 0, worst = 0;
    hero.place(x + 4.6, z + 4.6, 0);
    const foe = enemies.spawn('rustling', x, z), last = foe.pos.clone();
    foe.rouse();
    for (let i = 0; i < 600; i++) {
      t += 1 / 60; fun.U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t);
      hero.health.current = hero.health.max;
      if (foe.state !== 'stalk' || foe.pos.distanceTo(last) > 0.15) { last.copy(foe.pos); stood = 0; } else stood += 1 / 60;
      if (foe.pos.distanceTo(hero.pos) > 5.5) worst = Math.max(worst, stood);
    }
    fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
    for (let i = 0; i < 200; i++) { t += 1 / 60; enemies.update(1 / 60, t); }
    hero.place(spawn.x, spawn.z, spawn.heading);
    if (worst > 2) return `A Rustling stood still for ${worst.toFixed(1)} s while hunting`;
  },
};
