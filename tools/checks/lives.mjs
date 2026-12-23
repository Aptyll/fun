// Rules of what enemies do before they notice anybody. See combat.mjs for how a check works, and `node tools/lives.mjs` for pictures.
export default {
  'busy enemies are asleep for the fight: they look up first, and wake where sleepers do': async () => {
    const { hero, enemies, combat, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id, wrong = [], t0 = U.uTime.value;
    let t = 2100;
    const tick = () => { t += 1 / 60; U.uTime.value = t; hero.health.current = hero.health.max; warnings.update(t); combat.update(1 / 60, t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); }, run = (s) => { for (let n = Math.round(s * 60); n > 0; n--) tick(); };
    for (const map of ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood']) {
      if (places.world.map.id !== map) await travel(map);
      await enemies.follow();
      const plans = places.world.map.encounters, busy = plans.filter((p) => p.waves.flat().some((s) => s.life));
      if (busy.length < 1 || busy.length > 2) wrong.push(`${map} has ${busy.length} busy groups instead of one or two`);
      if (plans[0].waves.flat().some((s) => s.life)) wrong.push(`the first fight of ${map} gives itself away`);
      for (const p of busy) {
        if (p.waves.slice(1).flat().some((s) => s.life)) wrong.push(`${map}: a later wave is busy, and would go on with it beside a fight`);
        const all = enemies.all.filter((e) => e.life?.fight === p), at = (d) => { // from whichever side no other fight begins
          for (let a = 0; a < 6.3; a += 0.4) { const x = p.at[0] + Math.sin(a) * d, z = p.at[1] + Math.cos(a) * d; if (plans.every((q) => q === p || Math.hypot(q.at[0] - x, q.at[1] - z) > q.wake + 0.5)) { hero.place(x, z, a + Math.PI); return; } }
          hero.place(p.at[0], p.at[1] + d, Math.PI);
        };
        at(p.wake + 4);
        const spots = all.map((e) => e.home.clone()), far = all.map(() => 0);
        for (let n = 0; n < 60 * 15; n++) { tick(); all.forEach((e, i) => { far[i] = Math.max(far[i], e.pos.distanceTo(spots[i])); }); }
        const who = `${map}, ${all.map((e) => e.life.plan.does).join(' and ')}:`;
        if (all.some((e) => !e.asleep || e.hunting || e.body.outlined > 0.01)) wrong.push(`${who} not asleep while nobody is near`);
        if (Math.max(...far) > 3.6) wrong.push(`${who} strays ${Math.max(...far).toFixed(1)} m from where it stands`);
        at(p.wake + 0.3); run(1.5);
        if (all.some((e) => !e.asleep)) wrong.push(`${who} woke before the hero was near enough`);
        if (all.some((e) => e.life.look < 0.9)) wrong.push(`${who} did not look up before it woke`);
        at(p.wake + 4); run(1.5);
        if (all.some((e) => e.life.look > 0.1)) wrong.push(`${who} did not go back to its business when the hero left`);
        at(p.wake - 0.3); run(0.75);
        if (all.some((e) => e.asleep)) wrong.push(`${who} slept on with the hero beside it`);
        run(0.8);
        if (all.some((e) => e.body.warmth.value > 0.05)) wrong.push(`${who} its eyes are still gold in the fight`);
      }
    }
    if (places.world.map.id !== start) await travel(start);
    const { spawn } = places.world.map;
    hero.place(spawn.x, spawn.z, spawn.heading); run(0.1);
    U.uTime.value = t0;
    return wrong.join('\n          ');
  },
};
