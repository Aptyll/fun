// The Great Snuffer's fight in Glasswood, played in the page without drawing. See combat.mjs for how checks work. In order: each goes on from the one before.
export default {
  'the Great Snuffer wakes as the hero comes near': async () => {
    const { boss, hero, THREE } = fun, still = new THREE.Vector3();
    await fun.travel('glasswood');
    await boss.load();
    if (boss.now?.kind !== 'snuffer') return 'The model did not load';
    let clock = 900;
    window.snufferRun = (seconds, until = () => false) => {
      for (let i = 0; i < seconds * 60; i++) {
        clock += 1 / 60;
        hero.update(1 / 60, clock, still); fun.fall.update(1 / 60); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
        if (until()) return true;
      }
      return false;
    };
    for (let i = 0; i < 240; i++) fun.fall.update(1 / 60); // a fall left over from an earlier check would carry the hero off in the middle of this one
    hero.place(-36, 2, -1.6); snufferRun(1);
    if (boss.now.state !== 'asleep') return `It was ${boss.now.state} with the hero far away`;
    hero.place(-47, 0, -1.6);
    if (!snufferRun(8, () => boss.now.state === 'ready')) return `It never finished waking (${boss.now.state})`;
    hero.stats.set('check', { add: { health: 1000 } }); // its heaviest blow fells a hero without gear at once
  },
  'no single blow of a boss fells a healthy hero': () => {
    const { boss, hero } = fun;
    hero.health.heal(1e4);
    boss.now.blow('test', 1e6, 0, 0);
    const left = hero.health.current / hero.health.max;
    hero.health.heal(1e4);
    if (left < 0.29) return `The heaviest blow left ${Math.round(left * 100)}% of its health`;
  },
  'it puts the lamps out and shuts, and lighting all three again throws it open': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    const safe = () => { hero.health.heal(1000); };
    fight.strike(b, { from: hero, damage: 1e5, kind: 'test' });
    if (b.part !== 1) return `A huge blow took it to part ${b.part + 1}`;
    let light = 1; // how much of it its music would let through
    fun.scoreBoss({ bossFight() {}, bossLight: (share) => { light = share; } });
    if (!snufferRun(12, () => { safe(); return b.lamps.every((l) => !l.lit); })) return 'The lamps never went out';
    if (light > 0.01) return `Its music kept ${light.toFixed(2)} of its light when the lamps went out`;
    if (b.armour < 100) return `Shut, its armour was only ${b.armour}`;
    snufferRun(1, safe);
    for (const l of b.lamps) {
      hero.place(l.at.x + 0.9, l.at.z, 0);
      if (!snufferRun(1.5, () => { safe(); return l.lit; })) return `The lamp at ${l.at.x}, ${l.at.z} did not catch from the hero`;
    }
    if (!snufferRun(1.5, () => { safe(); return b.open; })) return 'Three burning lamps did not open its shutters';
    if (light < 0.99) return `Its music had ${light.toFixed(2)} of its light back with every lamp burning`;
    if (b.armour >= 0) return `Open, its armour was ${b.armour}`;
    if (!snufferRun(40, () => { safe(); return b.lamps.every((l) => !l.lit); })) return 'It did not put the lamps out a second time within 40 seconds';
  },
  'a fallen hero sends it back to its post, healed, with the lamps lit': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    snufferRun(3);
    hero.place(-36, 2, -1.6);
    if (!snufferRun(40, () => b.state === 'asleep')) return `It never went back to rest (${b.state})`;
    if (Math.abs(b.health.ratio - (b.part ? b.parts[b.part - 1] : 1)) > 0.001) return `It rested in part ${b.part + 1} with ${Math.round(b.health.ratio * 100)}% health`;
    if (!b.lamps.every((l) => l.lit)) return 'It left lamps dark';
    snufferRun(10);
    if (hero.down) return 'The hero stayed down';
  },
  'huge blows cannot skip a part, and in the end it is a lamp, dark and unharmed': () => {
    const { boss, hero, fight } = fun, b = boss.now, seen = new Set();
    b.part = 0; b.health.heal(1e9); // the parts beaten before the fall above would stay beaten
    hero.place(-47, 0, -1.6);
    const played = []; // what its music would be told
    fun.scoreBoss({ bossFight: (who, step) => played.push(`${who} ${step}`), bossLight: () => {} });
    snufferRun(8, () => b.state === 'ready');
    for (let i = 0; i < 60 && !b.health.dead; i++) { hero.health.heal(1000); seen.add(b.part); fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); snufferRun(1); }
    if (!b.health.dead) return `It was still fighting in part ${b.part + 1} after a minute of huge blows`;
    if (!(seen.has(1) && seen.has(2))) return `Parts seen: ${[...seen].map((p) => p + 1)}`;
    hero.health.heal(1000);
    if (!snufferRun(30, () => b.hoodBlock)) return 'It never knelt in the middle of the ground';
    if (!['snuffer start', 'snuffer 2', 'snuffer 3', 'snuffer calm'].every((p) => played.includes(p))) return `Its music was told only: ${played.join(', ')}`;
    snufferRun(3);
    if (b.state !== 'calm') return `After the fight it was ${b.state}`;
    if (b.body.flame > 0.01) return 'Its light did not go out, so the hero has nothing to give';
    if (hero.health.ratio < 1) return 'It hurt the hero after being freed';
    hero.stats.set('check');
    const got = fun.loot.loot.lying.map((l) => l.item.rarity);
    fun.loot.leave(); fun.loot.gear.reset(); // the checks after this one start without gear
    if (got.length !== 7 || !got.includes('legendary')) return `Its rewards were ${got.join(', ') || 'missing'}`;
  },
  'it stays a lamp when the hero returns, and the ending can light it': async () => {
    const { boss, hero } = fun;
    await fun.travel('autumn');
    if (boss.now?.kind === 'snuffer') return 'It followed the hero to another map';
    if (await boss.finale()) return 'The ending found a lamp on the wrong map';
    await fun.travel('glasswood');
    const lamp = await boss.finale();
    if (!lamp) return 'The ending found no lamp';
    hero.place(-47, 2, -1.6); snufferRun(2);
    if (boss.now.state !== 'calm') return `Back on the map it was ${boss.now.state}`;
    lamp.setLight(1); snufferRun(0.5);
    const lit = boss.now.body.flame;
    lamp.setLight(0); snufferRun(0.5);
    if (lit < 0.9 || boss.now.body.flame > 0.05) return `Asked for 1 and then 0, it burned at ${lit} and ${boss.now.body.flame}`;
    const { x, z } = lamp.wick;
    if (Math.hypot(x - boss.now.pos.x, z - boss.now.pos.z) > 0.5) return 'The wick is not above the lamp';
    await fun.travel('autumn');
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
