// Rules of the Prismsnail and the Geodling. See combat.mjs for how a check works. They are built by hand here, so any map will do.
export default {
  'every enemy waits on open ground, inside its own fight': () => {
    const wrong = [];
    for (const { id, encounters = [], layout } of Object.values(places.MAPS)) for (const { at, waves } of encounters) for (const s of waves.flat()) {
      if (Math.hypot(s.x - at[0], s.z - at[1]) > 12) wrong.push(`${id}: a ${s.kind} at ${s.x}, ${s.z} is far from its fight at ${at}`);
      let inside = false; // of the map, or of a ledge below its rim
      for (const o of [layout.outline, ...(layout.ledges ?? []).map((l) => l.outline)]) for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > s.z !== o[j][1] > s.z && s.x < ((o[j][0] - o[i][0]) * (s.z - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) inside = !inside;
      if (!inside) wrong.push(`${id}: a ${s.kind} at ${s.x}, ${s.z} stands over the drop`);
    }
    return wrong.join('\n          ');
  },
  'a Geodling breaks into two halves that close up if left alone, once': async () => {
    const { hero, fight, enemies, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    await travel('glasswood');
    const { x, z } = places.world.map.encounters[0].waves[0][0], at = new THREE.Vector3(x, 0, z), foes = (kind) => enemies.all.filter((e) => e.kind === kind && !e.asleep && !e.health.dead && Math.hypot(e.pos.x - x, e.pos.z - z) < 8);
    let t = 200;
    const run = (seconds, each) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); if (each?.()) return true; } return false; };
    const smash = (e) => fight.strike(e, { from: hero, damage: 1e6, kind: 'test' });
    let wrong;
    hero.place(x + 4, z, 0);
    run(1);
    smash(foes('geodling')[0]);
    if (foes('geodling-half').length !== 2) wrong = `It broke into ${foes('geodling-half').length} halves`;
    else if (!run(30, () => foes('geodling').length === 1)) wrong = 'The halves never closed up';
    else if (foes('geodling-half').length) wrong = 'A half was left over after they closed up';
    else { smash(foes('geodling')[0]); if (foes('geodling-half').length) wrong = 'It broke in two a second time'; }
    run(3);
    if (!wrong && enemies.heat) wrong = 'The fight went on after the last one fell';
    await travel(start);
    hero.health.current = hero.health.max;
    return wrong;
  },
  'a Prismsnail sweeps its beam onto a hero who stands still, and rock stops it until it comes round': async () => {
    const { hero, fight, enemies, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    await travel('glasswood');
    const plan = places.world.map.encounters.find((e) => e.waves[0].length === 1 && e.waves[0][0].kind === 'prismsnail').waves[0][0], snail = enemies.all.find((e) => e.kind === 'prismsnail' && Math.hypot(e.pos.x - plan.x, e.pos.z - plan.z) < 1);
    const seen = new Set(), run = (seconds) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); } };
    let t = 400, wrong;
    hero.stats.set('check', { add: { armour: 900 } }); // one blow here fells a hero without gear
    fight.on('hit', (h) => { if (h.target === hero && h.from === snail) seen.add(h.kind); });
    for (const e of [...enemies.all]) if (e !== snail) fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
    run(3);
    for (const e of [...enemies.all]) if (e !== snail) fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); // and the halves
    hero.place(plan.x + 5, plan.z + 0.5, 0);
    run(9);
    if (!seen.has('beam')) wrong = `Nine seconds in front of it brought ${[...seen].join(', ') || 'nothing'}, but no beam`;
    else if ([...seen][0] !== 'beam') wrong = `It opened with ${[...seen][0]} instead of its beam`;
    const wall = { x: snail.pos.x + (hero.pos.x - snail.pos.x) / 2, z: snail.pos.z + (hero.pos.z - snail.pos.z) / 2, r: 1.3 };
    places.layout.BLOCKERS.push(wall);
    seen.clear();
    snail.warning?.cancel(); snail.go('tired');
    run(6);
    if (!wrong && seen.has('beam')) wrong = 'The beam went through rock';
    if (!wrong) { run(20); if (!seen.has('beam')) wrong = 'It never came round the rock to try again'; }
    hero.stats.set('check');
    await travel(start);
    hero.health.current = hero.health.max;
    return wrong;
  },
};
