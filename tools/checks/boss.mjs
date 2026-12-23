// The Gatewarden's fight, played in the page without drawing. See combat.mjs for how checks work. In order: each goes on from the one before.
export default {
  'the Gatewarden wakes as the hero comes near, and can be fought': async () => {
    const { boss, hero, THREE } = fun, still = new THREE.Vector3();
    if (places.world.map.id !== 'autumn') await fun.travel('autumn');
    if (!boss.now) await boss.load();
    if (!boss.now) return 'The model did not load';
    window.bossClock = 100;
    window.bossRun = (seconds, until = () => false) => {
      for (let i = 0; i < seconds * 60; i++) {
        const clock = window.bossClock += 1 / 60;
        hero.update(1 / 60, clock, still); fun.fall.update(1 / 60); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
        if (until()) return true;
      }
      return false;
    };
    hero.place(-30, 5, -1.6); bossRun(1);
    if (boss.now.state !== 'asleep') return `It was ${boss.now.state} with the hero far away`;
    hero.place(-49, 9, -1.6);
    if (!bossRun(6, () => boss.now.state !== 'asleep' && boss.now.state !== 'wake')) return `It never finished waking (${boss.now.state})`;
  },
  'a fallen hero sends it back to its post, as strong as before': () => {
    const { boss, hero, fight } = fun, { max } = boss.now.health;
    fight.strike(boss.now, { from: hero, damage: 200, kind: 'test' });
    if (boss.now.health.ratio === 1) return 'A blow took no health from it';
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    bossRun(3);
    hero.place(-30, 5, -1.6);
    if (!bossRun(40, () => boss.now.state === 'asleep')) return `It never went back to rest (${boss.now.state})`;
    if (boss.now.health.ratio < 1) return 'It rested without mending';
    if (boss.now.health.max !== max) return `Its full health went from ${max} to ${boss.now.health.max}`;
    bossRun(10);
    if (hero.down) return 'The hero stayed down';
  },
  'armour that burst off stays off after a fall, but not when the hero runs away': () => {
    const { boss, hero, fight } = fun, b = boss.now, rested = () => bossRun(40, () => b.state === 'asleep') && (bossRun(4), true);
    const enter = () => { hero.place(-49, 9, -1.6); return bossRun(8, () => b.state === 'ready'); };
    if (!enter()) return `It never got ready (${b.state})`;
    fight.strike(b, { from: hero, damage: 1e5, kind: 'test' });
    bossRun(9, () => { hero.health.heal(1000); return b.part === 1 && b.state !== 'shift'; });
    const off = b.body.loose.size;
    if (!off) return 'No armour came off with part 2';
    fight.strike(b, { from: hero, damage: 300, kind: 'test' });
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    bossRun(3);
    hero.place(-30, 5, -1.6);
    if (!rested()) return `It never went back to rest after the fall (${b.state})`;
    if (b.part !== 1 || Math.abs(b.health.ratio - 0.66) > 0.001) return `After the fall it rested in part ${b.part + 1} with ${Math.round(b.health.ratio * 100)}% health`;
    if (b.body.loose.size !== off) return `${off - b.body.loose.size} pieces of armour climbed back on after the fall`;
    if (!enter()) return `It never got ready again (${b.state})`;
    if (b.part !== 1) return `The next try began in part ${b.part + 1}`;
    hero.place(-20, 5, -1.6);
    if (!rested()) return `It never went back to rest when the hero ran (${b.state})`;
    if (b.part || b.health.ratio < 1) return `The hero ran, and it rested in part ${b.part + 1} with ${Math.round(b.health.ratio * 100)}% health`;
    if (b.body.loose.size) return `${b.body.loose.size} pieces of armour stayed on the ground when the hero ran`;
  },
  'one huge blow cannot skip a part of the fight, and the last one frees it': () => {
    const { boss, hero, fight } = fun, b = boss.now, seen = [];
    hero.place(-49, 9, -1.6);
    bossRun(6, () => b.state === 'ready');
    fight.strike(b, { from: hero, damage: 1e5, kind: 'test' });
    if (!bossRun(9, () => { hero.health.heal(1000); return b.state === 'run'; })) return `Part 2 did not open with a charge at a hero in sword range (${b.state})`;
    seen.push(b.part);
    for (let i = 0; i < 60 && !b.health.dead; i++) { hero.health.heal(1000); fight.strike(b, { from: hero, damage: 1e5, kind: 'test' }); bossRun(1); if (seen.at(-1) !== b.part) seen.push(b.part); }
    if (!b.health.dead) return `It was still fighting in part ${b.part + 1} after a minute of huge blows`;
    if (!(seen.includes(1) && seen.includes(2))) return `Parts seen: ${seen.map((p) => p + 1)}`;
    hero.health.heal(1000);
    bossRun(16);
    if (b.state !== 'calm') return `After the fight it was ${b.state}`;
    if (hero.health.ratio < 1) return 'It hurt the hero after being freed';
    const got = fun.loot.loot.lying.map((l) => l.item.rarity);
    fun.loot.leave(); fun.loot.gear.reset(); // the checks after this one start without gear
    if (got.length !== 6 || !got.includes('legendary')) return `Its rewards were ${got.join(', ') || 'missing'}`;
  },
  'it stays freed when the hero returns': async () => {
    const other = Object.keys(places.MAPS).find((id) => id !== 'autumn');
    await fun.travel(other);
    if (fun.boss.now) return 'It followed the hero to another map';
    await fun.travel('autumn'); await fun.boss.load();
    fun.hero.place(-49, 9, -1.6); bossRun(3);
    if (fun.boss.now.state !== 'calm') return `Back on the map it was ${fun.boss.now.state}`;
    fun.hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
