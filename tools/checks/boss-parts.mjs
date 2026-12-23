// What a fall and a retreat do to a boss, for all five. Played in the page without drawing; see combat.mjs for how checks work.
export default {
  'a beaten part stays beaten after a fall, and running away starts any boss over': async () => {
    const { boss, hero, fight, combat, warnings, fall, THREE } = fun, still = new THREE.Vector3(), start = places.world.map.id, wrong = [];
    let t = 9000;
    for (const [map, off] of [['autumn', 3.6], ['bellfrost', 3.4], ['moonwater', 3], ['reach', 3.6], ['glasswood', 3.6]]) {
      if (places.world.map.id !== map) await fun.travel(map);
      boss.enter(map); await boss.load(); // one that has not been fought yet
      const b = boss.now, { spawn } = places.world.map, say = (what) => wrong.push(`${b.kind}: ${what}`), full = b.health.max;
      if (b.state === 'calm') { say('was free already'); continue; }
      const run = (seconds, until = () => false, safe = true) => {
        for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; if (safe && !hero.down) hero.health.heal(1e6); hero.update(1 / 60, t, still); fall.update(1 / 60); combat.update(1 / 60, t); warnings.update(t); boss.update(1 / 60, t); if (until()) return true; }
        return false;
      };
      const { x, z } = b.pos.clone(), { heading } = b;
      const enter = () => { hero.place(x + Math.sin(heading) * off, z + Math.cos(heading) * off, heading + Math.PI); return run(14, () => b.state === 'ready'); };
      const back = () => { const d = 26 / Math.hypot(spawn.x - x, spawn.z - z); hero.place(x + (spawn.x - x) * d, z + (spawn.z - z) * d, 0); }; // far from it, but near enough that it is not left out of the picture
      const away = () => { back(); return run(60, () => b.state === 'asleep') && run(20, () => !hero.down) && (back(), run(2), true); }; // a fallen hero gets up at the entrance first
      const share = () => Math.round((b.health.current / full) * 100);
      hero.stats.set('check', { add: { health: 5000 } });
      for (const part of [1, 2]) {
        if (!enter()) { say(`never got ready for part ${part} (${b.state})`); break; }
        if (b.part !== part - 1) { say(`began the try after a fall in part ${b.part + 1}, not ${part}`); break; }
        for (let i = 0; i < 40 && b.part < part; i++) { fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); run(0.5); }
        run(6, () => b.state !== 'shift');
        fight.strike(b, { from: hero, damage: full * 0.05, kind: 'test' });
        fight.strike(hero, { from: null, damage: 1e9, kind: 'test' });
        run(3, undefined, false);
        if (!away()) { say(`never went back to rest after a fall (${b.state})`); break; }
        const right = Math.round(b.parts[part - 1] * 100);
        if (b.part !== part || share() !== right) { say(`after a fall in part ${part + 1} it rested in part ${b.part + 1} with ${share()}% health, not ${right}%`); break; }
      }
      if (!enter()) say(`never got ready again (${b.state})`);
      if (!away()) say(`never went back to rest when the hero ran (${b.state})`);
      if (b.part || share() !== 100) say(`the hero ran, and it rested in part ${b.part + 1} with ${share()}% health`);
      hero.stats.set('check', {});
      hero.health.heal(1e6);
    }
    if (places.world.map.id !== start) await fun.travel(start);
    return wrong.join('\n          ');
  },
};
