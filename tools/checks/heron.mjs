// The Thirsty Heron's fight in Moonwater Gardens, played in the page without drawing. See combat.mjs for how checks work. In order: each goes on from the one before.
export default {
  'the Thirsty Heron wakes as the hero comes near': async () => {
    const { boss, hero, THREE } = fun, still = new THREE.Vector3();
    await fun.travel('moonwater');
    await boss.load();
    if (boss.now?.kind !== 'heron') return 'The model did not load';
    let clock = 1400;
    window.heronRun = (seconds, until = () => false) => {
      for (let i = 0; i < seconds * 60; i++) {
        clock += 1 / 60;
        hero.update(1 / 60, clock, still); fun.fall.update(1 / 60); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
        if (until()) return true;
      }
      return false;
    };
    window.heronAt = { far: [-30, 10], near: [-45.4, 15.6] };
    hero.place(...heronAt.far, -1.6); heronRun(1);
    if (boss.now.state !== 'asleep') return `It was ${boss.now.state} with the hero far away`;
    hero.place(...heronAt.near, -1.6);
    if (!heronRun(8, () => boss.now.state === 'ready')) return `It never finished waking (${boss.now.state})`;
    hero.stats.set('check', { add: { health: 1000 } }); // two heavy blows fell a hero without gear
  },
  'its flood strikes whoever stands in the water, and nobody on a dry millstone': () => {
    const { boss, hero, fight } = fun, b = boss.now, stones = b.stones;
    fight.strike(b, { from: hero, damage: 1e5, kind: 'test' });
    if (b.part !== 1) return `A huge blow took it to part ${b.part + 1}`;
    const surge = (x, z) => {
      if (!heronRun(50, () => { hero.health.heal(2000); hero.place(x, z, 0); return b.state === 'ready' && b.flooded; })) return 'never';
      hero.health.heal(2000); b.begin('surge');
      let hurt = false;
      heronRun(4, () => { hurt ||= hero.health.ratio < 1; hero.place(x, z, 0); return !b.surging; });
      return hurt ? 'hurt' : 'dry';
    };
    const wet = surge(b.middle.x, b.middle.z);
    if (wet !== 'hurt') return `In the water the hero was ${wet}`;
    const low = stones.find((s) => s.h < 0.4), tall = stones.find((s) => s.h > 0.5);
    for (const s of [low, tall]) { const got = surge(s.x, s.z); if (got !== 'dry') return `On the stone ${s.h} m high the hero was ${got}`; }
    fight.strike(b, { from: hero, damage: 1e5, kind: 'test' }); // the last part: deeper water
    if (surge(low.x, low.z) !== 'hurt') return 'The low stones stayed dry in deep water';
    if (surge(tall.x, tall.z) !== 'dry') return 'The tall stones were no refuge in deep water';
  },
  'a millstone holds its bill fast, and water does not': () => {
    const { boss, hero } = fun, b = boss.now;
    const dive = (x, z) => {
      if (!heronRun(20, () => { hero.health.heal(2000); hero.place(x, z, 0); return b.state === 'ready'; })) return 'It never came to rest';
      b.begin('dive');
      return heronRun(6, () => { hero.health.heal(2000); hero.place(x, z, 0); return b.act?.name === 'stuck' && b.open; });
    };
    const s = b.stones[0];
    if (dive(s.x, s.z) !== true) return 'Lured onto a stone, it did not get stuck';
    if (b.armour >= 0) return `Stuck, its armour was ${b.armour}`;
    if (dive(b.middle.x, b.middle.z) !== false) return 'It got stuck in open water';
  },
  'struck hard while it drinks, it chokes': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    const keep = () => { hero.health.heal(2000); hero.place(b.middle.x, b.middle.z, 0); };
    if (!heronRun(20, () => { keep(); return b.state === 'ready'; })) return 'It never came to rest';
    b.begin('drink');
    if (!heronRun(3, () => { keep(); return b.open; })) return 'It never began to drink';
    const before = b.health.current;
    heronRun(1, keep);
    if (!(b.health.current > before)) return 'Drinking did not mend it';
    fight.strike(b, { from: hero, damage: b.health.max * 0.06, kind: 'test' });
    if (b.act?.name !== 'choke') return `After a hard blow it was in ${b.act?.name}`;
  },
  'a fallen hero sends it back to its post, healed, and the court dries': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    heronRun(3);
    hero.place(...heronAt.far, -1.6);
    if (!heronRun(40, () => b.state === 'asleep')) return `It never went back to rest (${b.state})`;
    if (Math.abs(b.health.ratio - (b.part ? b.parts[b.part - 1] : 1)) > 0.001) return `It rested in part ${b.part + 1} with ${Math.round(b.health.ratio * 100)}% health`;
    if (b.level > 0.001) return `Water still stood ${b.level} m deep`;
    heronRun(10);
    if (hero.down) return 'The hero stayed down';
  },
  'huge blows cannot skip a part, and in the end it is a fountain that harms nobody': () => {
    const { boss, hero, fight } = fun, b = boss.now, seen = new Set();
    b.part = 0; b.health.heal(1e9); // the parts beaten before the fall above would stay beaten
    hero.place(...heronAt.near, -1.6);
    heronRun(8, () => b.state === 'ready');
    for (let i = 0; i < 60 && !b.health.dead; i++) { hero.health.heal(2000); seen.add(b.part); fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); heronRun(1); }
    if (!b.health.dead) return `It was still fighting in part ${b.part + 1} after a minute of huge blows`;
    if (!(seen.has(1) && seen.has(2))) return `Parts seen: ${[...seen].map((p) => p + 1)}`;
    hero.health.heal(2000);
    if (!heronRun(40, () => b.fountain)) return 'It never began to pour';
    heronRun(6);
    if (hero.health.ratio < 1) return 'It hurt the hero after being freed';
    if (b.level > 0.001) return 'The court stayed under water';
    hero.stats.set('check');
    const got = fun.loot.loot.lying.map((l) => l.item.rarity);
    fun.loot.leave(); fun.loot.gear.reset(); // the checks after this one start without gear
    if (got.length !== 6 || !got.includes('legendary')) return `Its rewards were ${got.join(', ') || 'missing'}`;
  },
  'it stays a fountain when the hero returns': async () => {
    const { boss, hero } = fun;
    await fun.travel('autumn');
    if (boss.now?.kind === 'heron') return 'It followed the hero to another map';
    await fun.travel('moonwater');
    await boss.load();
    hero.place(...heronAt.near, -1.6); heronRun(3);
    if (boss.now.state !== 'calm' || !boss.now.fountain) return `Back on the map it was ${boss.now.state}`;
    await fun.travel('autumn');
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
