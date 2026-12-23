// The Harbourmaster's fight in Golden Reach, played in the page without drawing. See combat.mjs for how checks work. In order: each goes on from the one before.
export default {
  'the Harbourmaster wakes as the hero comes near': async () => {
    const { boss, hero, THREE } = fun, still = new THREE.Vector3();
    await fun.travel('reach');
    await boss.load();
    if (boss.now?.kind !== 'harbour') return 'The model did not load';
    let clock = 1500;
    window.harbourRun = (seconds, until = () => false) => {
      for (let i = 0; i < seconds * 60; i++) {
        clock += 1 / 60;
        hero.update(1 / 60, clock, still); fun.fall.update(1 / 60); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
        if (until()) return true;
      }
      return false;
    };
    /** Puts the hero straight behind a post, seen from the boss. */
    window.behindPost = (i, far = 1.4) => {
      const b = boss.now, p = b.posts.standing[i].at, x = p.x - b.pos.x, z = p.z - b.pos.z, d = Math.hypot(x, z);
      hero.place(p.x + (x / d) * far, p.z + (z / d) * far, 0);
      return Math.atan2(x, z);
    };
    hero.place(-52, 0, -1.6); harbourRun(1);
    if (boss.now.state !== 'asleep') return `It was ${boss.now.state} with the hero far away`;
    hero.place(-66, -1, -1.6);
    if (!harbourRun(8, () => boss.now.state === 'ready')) return `It never finished waking (${boss.now.state})`;
  },
  'an anchor thrown at a hero behind a post catches there and opens it to blows': () => {
    const { boss, hero } = fun, b = boss.now, posts = b.posts.standing.length;
    const far = b.posts.standing.map((p, i) => [Math.hypot(p.at.x - b.pos.x, p.at.z - b.pos.z), i]).sort((p, q) => q[0] - p[0])[0][1];
    hero.health.heal(1000);
    b.heading = behindPost(far); b.begin('cast');
    if (!harbourRun(4, () => b.open)) return 'The chain did not catch';
    if (b.armour >= 0) return `Caught, its armour was ${b.armour}`;
    if (hero.health.ratio < 1) return 'The anchor went through the post';
    if (!harbourRun(8, () => b.state === 'ready')) return 'It never got free';
    if (b.posts.standing.length !== posts - 1) return 'The post was not torn out';
  },
  'a gale is safe behind a post and nowhere else': () => {
    const { boss, hero } = fun, b = boss.now;
    const blown = (place) => { harbourRun(12, () => { hero.health.heal(1000); return b.state === 'ready'; }); place(); hero.health.heal(1000); b.begin('gale'); place(); harbourRun(3.4); return hero.health.ratio < 1; };
    if (blown(() => { const all = b.posts.standing.map((p, i) => [Math.hypot(p.at.x - b.pos.x, p.at.z - b.pos.z), i]).sort((p, q) => p[0] - q[0]); behindPost(all[0][1]); /* the nearest: no other post stands in front of it */ })) return 'It struck the hero behind a post';
    if (!blown(() => hero.place(b.pos.x + 2.4, b.pos.z, 0))) return 'It missed the hero in the open';
  },
  'a fallen hero sends it back to its post, healed, with its posts standing': () => {
    const { boss, hero, fight } = fun, b = boss.now;
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    harbourRun(3);
    hero.place(-52, 0, -1.6);
    if (!harbourRun(40, () => b.state === 'asleep')) return `It never went back to rest (${b.state})`;
    if (b.health.ratio < 1) return 'It rested without mending';
    if (b.posts.standing.length !== 4) return `Only ${b.posts.standing.length} posts stood again`;
    harbourRun(10);
    if (hero.down) return 'The hero stayed down';
  },
  'huge blows cannot skip a part, and in the end it lays its anchor down': () => {
    const { boss, hero, fight } = fun, b = boss.now, seen = new Set();
    hero.place(-66, -1, -1.6);
    harbourRun(8, () => b.state === 'ready');
    let ended = false;
    const tell = b.tell; b.tell = function (what, ...rest) { if (what === 'end') ended = true; return tell.call(this, what, ...rest); };
    for (let i = 0; i < 60 && !b.health.dead; i++) { hero.health.heal(1000); seen.add(b.part); fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); harbourRun(1); }
    if (!b.health.dead) return `It was still fighting in part ${b.part + 1} after a minute of huge blows`;
    if (!(seen.has(1) && seen.has(2))) return `Parts seen: ${[...seen].map((p) => p + 1)}`;
    const post = b.posts.standing.sort((p, q) => q.at.x - p.at.x || p.at.z - q.at.z)[0].at; // the hardest walk home: a post stands exactly in between
    b.pos.x = post.x + 2.5; b.pos.z = post.z + 1.7;
    harbourRun(1);
    hero.health.heal(1000);
    if (!harbourRun(30, () => b.settled)) return 'It never settled at its mooring';
    delete b.tell;
    if (!ended) return 'It never told that the fight was over, so the way on stays shut';
    const { way } = places.world.map; // from the middle of the ground to the way on must stay free
    if (way) for (let k = 0; k <= 1; k += 0.1) if (Math.hypot(-68 + (way.x + 68) * k - b.pos.x, -1 + (way.z + 1) * k - b.pos.z) < 3.5) return 'It settled in the way on';
    if (b.state !== 'calm') return `After the fight it was ${b.state}`;
    if (hero.health.ratio < 1) return 'It hurt the hero after being freed';
    const got = fun.loot.loot.lying.map((l) => l.item.rarity);
    fun.loot.leave(); fun.loot.gear.reset(); // the checks after this one start without gear
    if (got.length !== 6 || !got.includes('legendary')) return `Its rewards were ${got.join(', ') || 'missing'}`;
  },
  'it is still at rest when the hero comes back': async () => {
    const { boss, hero } = fun;
    await fun.travel('autumn');
    if (boss.now?.kind === 'harbour') return 'It followed the hero to another map';
    await fun.travel('reach');
    await boss.load();
    hero.place(-66, -1, -1.6); harbourRun(2);
    if (boss.now.state !== 'calm') return `Back on the map it was ${boss.now.state}`;
    await fun.travel('autumn');
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
