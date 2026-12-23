// The Bellwether's fight on Bellfrost's lake, played in the page without drawing. See combat.mjs for how checks work. In order: each goes on from the one before.
// Named so that it runs after boss-sounds.mjs, which needs the sheep unbeaten.
export default {
  'the road over the lake leads past the Bellwether without waking it': async () => {
    const { boss, hero, THREE } = fun, still = new THREE.Vector3();
    await fun.travel('bellfrost');
    await boss.load();
    if (boss.now?.kind !== 'bellwether') return 'The model did not load';
    let clock = 1500;
    window.sheepRun = (seconds, until = () => false) => {
      for (let i = 0; i < seconds * 60; i++) {
        clock += 1 / 60;
        hero.update(1 / 60, clock, window.sheepWant ?? still); fun.fall.update(1 / 60); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
        if (until()) return true;
      }
      return false;
    };
    /** Walks from the west shore over the lake and around the great bell to the open way at the far end. */
    window.sheepWalk = () => {
      fun.enemies.clear(); // nothing moves them here, and one that stands still is as solid as a stone
      hero.place(-15, 1.8, 1.57);
      for (const [x, z] of [[-10.2, 1.2], [0, 1.1], [10.4, 0.6], [15, -0.6], [20, -2.6], [22.4, -2.2], [25.5, -0.6], [28.5, -0.6], [30.2, -2], [31.6, -3.4], [32.3, -4.8], [34.3, -4.6]]) {
        const there = sheepRun(8, () => {
          const dx = x - hero.pos.x, dz = z - hero.pos.z, d = Math.hypot(dx, dz);
          window.sheepWant = new THREE.Vector3(dx / d, 0, dz / d);
          return d < 0.6;
        });
        if (!there) { window.sheepWant = undefined; return `The hero got stuck at ${hero.pos.x.toFixed(1)}, ${hero.pos.z.toFixed(1)} on the way to ${x}, ${z}`; }
      }
      window.sheepWant = undefined;
    };
    const { way } = places.world.map;
    if (!way || Math.hypot(way.x - 34.3, way.z + 4.4) > 1) return 'The way on has moved: change the walk in this check';
    const stuck = sheepWalk();
    if (stuck) return stuck;
    if (boss.now.state !== 'asleep') return `Walking past left it ${boss.now.state}`;
    for (let x = -10; x <= 10; x += 0.5) { hero.place(x, 1.1, 1.57); sheepRun(0.1); if (boss.now.state !== 'asleep') return `It was ${boss.now.state} with the hero on the road at ${x}`; }
    if (Math.abs(hero.pos.y - hero.constructor.floor(0, 1.1)) > 0.2 && hero.pos.x < 5) return 'The hero is not standing on the ice';
    hero.place(1.6, -1.6, 0);
    if (!sheepRun(8, () => boss.now.state === 'ready')) return `It never finished waking (${boss.now.state})`;
  },
  'three blows on the hanging bell free it, and the sheep stands and listens': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    hero.health.heal(1000);
    b.begin('butt');
    if (!sheepRun(3, () => b.low)) return 'The bell never hung low after a butt';
    for (let i = 0; i < 3; i++) {
      hero.place(b.bell.x, b.bell.z, 0);
      fight.strike(b, { from: hero, damage: 5, kind: 'test' });
      sheepRun(0.25);
    }
    if (!b.open) return 'Three blows did not make the bell ring';
    if (b.armour >= 0) return `While it listened its armour was ${b.armour}`;
    if (!sheepRun(8, () => !b.open)) return 'It never stopped listening';
  },
  'ice breaks where it leaps, stops nobody for good and freezes again': async () => {
    const { boss, hero } = fun, b = boss.now, { BLOCKERS } = places.layout, before = BLOCKERS.length;
    sheepRun(4, () => b.state === 'ready');
    hero.place(-1, 2, 0); b.begin('pounce');
    let open = 0;
    sheepRun(5, () => { hero.health.heal(1000); open = Math.max(open, BLOCKERS.length - before); return false; });
    if (!open) return 'No ice broke';
    fun.fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    sheepRun(3);
    hero.place(-1, 17, 0);
    if (!sheepRun(40, () => b.state === 'asleep')) return `It never went back to rest (${b.state})`;
    if (Math.abs(b.health.ratio - (b.part ? b.parts[b.part - 1] : 1)) > 0.001) return `It rested in part ${b.part + 1} with ${Math.round(b.health.ratio * 100)}% health`;
    if (BLOCKERS.length !== before) return `${BLOCKERS.length - before} holes were left in the way`;
    sheepRun(10);
    if (hero.down) return 'The hero stayed down';
  },
  'its snowstorm comes again while a part lasts': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    hero.health.heal(1000); hero.place(1.6, -1.6, 0);
    if (!sheepRun(8, () => b.state === 'ready')) return `It never finished waking (${b.state})`;
    let storms = 0; const begin = b.begin;
    b.begin = function (m, ...a) { if (m === 'storm') storms++; return begin.call(this, m, ...a); };
    fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); // the second part begins with one
    sheepRun(65, () => { hero.health.heal(1000); return storms > 1; });
    delete b.begin;
    b.leave(); hero.place(-1, 17, 0);
    if (!sheepRun(40, () => b.state === 'asleep')) return `It never went back to rest (${b.state})`;
    sheepRun(1);
    if (storms < 2) return `Snowstorms in 65 seconds of its second part: ${storms}`;
  },
  'huge blows cannot skip a part, and in the end it lies down, freed': () => {
    const { boss, hero, fight } = fun, b = boss.now, seen = new Set();
    hero.health.heal(1000); hero.place(1.6, -1.6, 0);
    sheepRun(8, () => b.state === 'ready');
    for (let i = 0; i < 60 && !b.health.dead; i++) { hero.health.heal(1000); seen.add(b.part); fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); sheepRun(1); }
    let told = 0; const tell = b.tell;
    b.tell = function (what, ...a) { if (what === 'end') told++; return tell.call(this, what, ...a); };
    b.pos.x = 1; b.pos.z = 6.4; // the far end of the lake, with the hero between it and its place
    hero.place(1.2, 1, 0);
    if (!b.health.dead) return `It was still fighting in part ${b.part + 1} after a minute of huge blows`;
    if (!(seen.has(1) && seen.has(2))) return `Parts seen: ${[...seen].map((p) => p + 1)}`;
    hero.health.heal(1000);
    if (!sheepRun(40, () => b.lying)) return `It never lay down (${b.state})`;
    delete b.tell;
    if (told !== 1) return `The end was told ${told} times`;
    if (hero.health.ratio < 1) return 'It hurt the hero after being freed';
    const got = fun.loot.loot.lying.map((l) => l.item.rarity);
    fun.loot.leave(); fun.loot.gear.reset(); // the checks after this one start without gear
    if (got.length !== 6 || !got.includes('legendary')) return `Its rewards were ${got.join(', ') || 'missing'}`;
  },
  'it still lies there when the hero returns, off the road': async () => {
    const { boss, hero } = fun;
    await fun.travel('autumn');
    if (boss.now?.kind === 'bellwether') return 'It followed the hero to another map';
    await fun.travel('bellfrost');
    await boss.load();
    hero.place(0, 1.1, 0); sheepRun(1);
    const b = boss.now;
    if (b?.state !== 'calm') return `Back on the map it was ${b?.state}`;
    if (b.pos.z > -3) return 'It lies on the road over the lake';
    const stuck = sheepWalk();
    if (stuck) return stuck;
    await fun.travel('autumn');
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
