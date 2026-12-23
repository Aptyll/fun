// Gear made in one place: where it drops, that saves keep it, and that each of its powers does what its card says.
// Same rules as combat.mjs: self-contained, and everything is put back afterwards.
export default {
  'each map mostly drops its own make, and only better finds have one': () => {
    const { loot, hero } = fun, { loot: L, gear } = loot, was = L.here, wrong = [];
    gear.reset();
    gear.embers = 1;
    for (const map of ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood']) {
      L.here = map;
      const seen = {};
      let made = 0;
      for (let n = 0; n < 400; n++) {
        const i = L.drop(hero.pos, { rarity: ['magic', 'rare', 'legendary', 'common'][n % 4] });
        if (i.make) made++;
        seen[i.make ?? 'none'] = (seen[i.make ?? 'none'] ?? 0) + 1;
        if (i.make && (i.rarity === 'common' || !i.power)) wrong.push(`a ${i.rarity} ${i.make} ${i.kind} with power ${i.power}`);
        if (!loot.look.picture(i)) wrong.push(`no picture for ${i.make} ${i.kind} ${i.rarity}`);
      }
      const others = made - (seen[map] ?? 0);
      if ((seen[map] ?? 0) < 60 || others > (seen[map] ?? 0) / 2 || made > 200) wrong.push(`${map}: ${JSON.stringify(seen)}`);
    }
    loot.leave(); gear.reset(); L.here = was;
    if (wrong.length) return wrong.slice(0, 4).join('; ');
  },
  'saves keep the make of an item, also after an older version of the game': () => {
    const KEY = 'fun.save.gear', old = localStorage.getItem(KEY), Gear = fun.loot.gear.constructor, item = (id, kind, rarity, power, more) => ({ id, kind, rarity, level: 1, roll: 0.5, extra: [], temper: 0, power, ...more });
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, worn: {}, bag: [
        item('a', 'cleaver', 'rare', 'chill', { make: 'bellfrost' }), item('b', 'cleaver', 'legendary', 'thaw', { make: 'bellfrost' }),
        item('c', 'cleaver', 'magic', undefined, { unknown: { power: 'chill' } }), // what a version without makes leaves behind
        item('d', 'cleaver', 'rare', 'chill', { make: 'nowhere' }), item('e', 'cloak', 'rare', 'drift', { make: 'reach' }), item('f', 'cleaver', 'rare', 'spark'), item('g', 'cleaver', 'rare', 'thaw', { make: 'bellfrost' }),
      ] }));
      const g = new Gear({ set() {} }), got = g.bag.map((i) => `${i.id}:${i.make ?? '-'}:${i.power ?? '-'}`).join(' '), want = 'a:bellfrost:chill b:bellfrost:thaw c:bellfrost:chill f:-:spark g:bellfrost:-';
      if (got !== want) return `Read back as ${got}`;
      if (g.aside.length !== 2) return `${g.aside.length} items this version does not know were kept instead of 2`;
    } finally { if (old === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, old); }
  },
  'each power of made gear does what its card says': () => {
    const { hero, fight, loot, THREE } = fun, { gear, makes } = loot, still = new THREE.Vector3(), { spawn } = places.world.map, wrong = [], Health = hero.health.constructor;
    const SLOT = { greatsword: 'blade', cleaver: 'blade', longblade: 'blade', cloak: 'cloak', mail: 'mail' }, plainRandom = Math.random;
    let t = 900, crowd = [], blows = [], open = true;
    fight.on('hit', (h) => { if (open) blows.push(h); });
    const step = (seconds, want = still) => { for (let i = 0; i < Math.round(seconds * 60); i++) { t += 1 / 60; hero.update(1 / 60, t, want); loot.update(1 / 60, t, fun.camera); } };
    const swing = (n) => { for (let i = 0; i < n; i++) { hero.act('attack'); step(1); } };
    const dummy = (x, z, health = 1e5) => { const f = { side: 'enemy', kind: 'dummy', noLoot: true, pos: new THREE.Vector3(hero.pos.x + x, hero.pos.y, hero.pos.z + z), radius: 0.4, height: 1.6, health: new Health(health), surface: 'metal', weight: Infinity }; crowd.push(f); fight.add(f); return f; };
    const from = (kind) => blows.filter((h) => h.kind === kind), hurtHero = (damage = 20, by = null) => fight.strike(hero, { from: by, dir: new THREE.Vector3(1, 0, 0), damage, kind: 'test' });
    const blow = (target, kind = 'slash', crit = false) => fight.strike(target, { from: hero, kind, crit, damage: 10 })?.lost;
    const scene = (make, kind, rarity, run) => {
      loot.leave(); gear.reset();
      const item = loot.loot.drop(hero.pos, { rarity, slot: SLOT[kind] ?? 'keepsake', make });
      loot.leave(); gear.reset(); gear.take(item);
      hero.place(spawn.x, spawn.z, 0); hero.health.heal(1e6); step(0.1); makes.clear(); makes.tided = makes.saved = -999; blows = [];
      const before = JSON.stringify(hero.stats.now), bad = run();
      if (bad) wrong.push(`${make} ${rarity} ${kind} (${item.power}): ${bad}`);
      if (blows.some((h) => ['backswing', 'splinter', 'facet', 'spring', 'gust', 'thaw', 'snow', 'moon', 'tide', 'noon', 'honeyglass', 'geode'].includes(h.kind) && !h.echo)) wrong.push(`${item.power}: a blow of the power is not marked as an echo`);
      crowd.forEach((f) => fight.remove(f));
      makes.clear();
      if (JSON.stringify(hero.stats.now) !== before) wrong.push(`${item.power}: a bonus stayed behind`);
      if (crowd.some((f) => f.slowed)) wrong.push(`${item.power}: a foe stayed slow`);
      crowd = [];
      gear.reset();
      if (makes.art.mesh.visible) wrong.push(`${item.power}: something stayed on screen after the item came off`);
    };
    Math.random = () => 0.5; // no lucky critical blows
    try {
      scene('autumn', 'greatsword', 'rare', () => { dummy(0, 1.4); swing(3); if (from('backswing').length) return 'the first three blows already doubled'; swing(1); if (from('backswing').length !== 1) return `the fourth blow doubled ${from('backswing').length} times`; });
      scene('autumn', 'leaf', 'rare', () => { const pace = hero.stats.now.moveSpeed; blow(dummy(0, 1.4, 1)); if (hero.stats.now.moveSpeed <= pace) return 'no wind after beating a foe'; step(3.2); if (hero.stats.now.moveSpeed !== pace) return 'the wind never dropped'; });
      scene('bellfrost', 'cleaver', 'rare', () => { const f = dummy(0, 1.4), a = blow(f), slow = f.slowed, b = blow(f); if (!(slow > 0.3)) return `the foe is slowed by ${slow}`; if (!(b > a * 1.15)) return `the second blow took ${b} after ${a}`; step(3.2); if (f.slowed) return 'the cold never left'; });
      scene('bellfrost', 'cloak', 'rare', () => { step(1.4); const a = hero.health.current; hurtHero(); const first = a - hero.health.current, b = hero.health.current; hurtHero(); const second = b - hero.health.current; if (!(first < second * 0.7)) return `the first blow took ${first}, the next ${second}`; });
      scene('moonwater', 'longblade', 'rare', () => { const f = dummy(0, 1.4), alone = blow(f), g = dummy(1, 1.4), both = blow(f); if (!(alone > both * 1.2)) return `alone ${alone}, with company ${both}`; });
      scene('moonwater', 'acorn', 'rare', () => { hero.health.current = 40; hero.act('whirl'); step(0.2); if (!(hero.health.current > 42)) return `health went from 40 to ${hero.health.current}`; });
      scene('reach', 'longblade', 'rare', () => { const f = dummy(0, 1.4), a = blow(f), b = blow(f); if (!(a > b * 1.5)) return `first ${a}, then ${b}`; });
      scene('reach', 'lantern', 'rare', () => { hero.act('whirl'); step(1); const a = hero.ready('whirl'); blow(dummy(0, 1.4, 1)); if (!(hero.ready('whirl') > a + 0.1)) return `readiness went from ${a} to ${hero.ready('whirl')}`; });
      scene('glasswood', 'greatsword', 'rare', () => { const f = dummy(0, 1.4), g = dummy(1.5, 1.4); blow(f); step(0.2); if (from('splinter').length) return 'a plain blow splintered'; blow(f, 'slash', true); step(0.2); if (from('splinter').length !== 1 || from('splinter')[0].target !== g) return `${from('splinter').length} splinters struck`; });
      scene('glasswood', 'mail', 'rare', () => { const f = dummy(0, 1.4); hurtHero(20, f); step(0.2); if (from('facet').length !== 1) return `struck back ${from('facet').length} times`; });
      scene('autumn', 'greatsword', 'legendary', () => { dummy(0, 1.4); swing(3); hero.act('whirl'); step(1.6); if (from('spring').length !== 3) return `three blows gave ${from('spring').length} turns`; });
      scene('autumn', 'leaf', 'legendary', () => { const f = dummy(0, 5.5); hero.act('roll', 0); step(1); if (from('gust').filter((h) => h.target === f).length !== 1) return `the gust struck ${from('gust').length} times`; });
      scene('bellfrost', 'cleaver', 'legendary', () => { const f = dummy(0, 1.4), g = dummy(1.8, 1.4); blow(f); blow(f); step(0.2); if (from('thaw').length) return 'the ice broke early'; blow(f); step(0.2); if (from('thaw').length !== 2 || !g.slowed) return `it reached ${from('thaw').length} foes`; });
      scene('bellfrost', 'cloak', 'legendary', () => { const f = dummy(0.5, 0.5); hero.act('roll', 0); step(1); if (!f.slowed) return 'nobody is slowed in the drift'; if (from('snow').length) return 'it burst early'; step(2); if (from('snow').length !== 1) return `it burst ${from('snow').length} times`; });
      scene('moonwater', 'longblade', 'legendary', () => { const f = dummy(0, 4); fight.tell('swing', { hero, move: 'slam', at: hero.pos, heading: 0 }); step(3); if (from('moon').filter((h) => h.target === f).length !== 2) return `it cut ${from('moon').length} times`; if (makes.moons.length) return 'it never came back'; });
      scene('moonwater', 'acorn', 'legendary', () => { dummy(0, 3.5); hero.act('whirl'); step(1); if (from('tide').length !== 1) return `the tide struck ${from('tide').length} times`; hero.act('leap'); step(1.5); if (from('tide').length !== 1) return 'it came again at once'; });
      scene('reach', 'longblade', 'legendary', () => { const f = dummy(0, 1.4); for (let i = 0; i < 9; i++) { blow(f); step(0.1); } if (from('noon').length) return 'light fell before noon'; blow(f); step(0.2); if (from('noon').length !== 1) return `light fell ${from('noon').length} times`; step(4.2); blow(f); step(0.2); if (from('noon').length !== 1) return 'the sun never went down'; });
      scene('reach', 'lantern', 'legendary', () => { step(3.2); const at = hero.pos.clone(); hero.place(spawn.x + 1.5, spawn.z, 0); step(0.5); hurtHero(1e5); step(0.1); if (hero.down) return 'the hero fell'; if (hero.pos.distanceTo(at) > 0.2) return `the hero stands ${hero.pos.distanceTo(at).toFixed(1)} m from where they were`; if (Math.abs(hero.health.ratio - 0.4) > 0.05) return `health is ${hero.health.ratio}`; if (!(makes.turning === false && makes.time - makes.saved < 1)) return 'it is not spent'; });
      scene('glasswood', 'greatsword', 'legendary', () => { const f = dummy(0, 1.4), g = dummy(1.5, 1.4); blow(f); blow(f); step(0.2); if (from('honeyglass').length) return 'plain blows shattered it'; blow(f, 'whirl'); step(0.2); if (from('honeyglass').length !== 2) return `it reached ${from('honeyglass').length} foes`; });
      scene('glasswood', 'mail', 'legendary', () => { const f = dummy(0, 3), armour = hero.stats.now.armour; hurtHero(5); step(0.4); hurtHero(5); if (!(hero.stats.now.armour > armour + 20)) return `armour went from ${armour} to ${hero.stats.now.armour}`; hero.act('wave', Math.PI); step(1.4); if (!from('geode').some((h) => h.target === f)) return 'no crystal struck'; if (hero.stats.now.armour !== armour) return 'the armour stayed'; });
      const wall = hero.pos.clone(); // a fall spends nothing twice: with the glass used, the next deadly blow counts
      scene('reach', 'lantern', 'legendary', () => { hurtHero(1e5); step(0.1); if (hero.down) return 'the hero fell at once'; let safe = false; makes.clear(); fight.tell('before', { target: hero, blow: { damage: 1e5, kind: 'test', from: null } }); safe = makes.turning; if (safe) return 'the glass turned twice'; });
      hero.pos.copy(wall);
    } finally { Math.random = plainRandom; open = false; crowd.forEach((f) => fight.remove(f)); }
    makes.saved = makes.tided = -999;
    loot.update(0, 0, fun.camera); // the next check may start its clock earlier
    hero.health.heal(1e6); hero.place(spawn.x, spawn.z, spawn.heading);
    if (wrong.length) return wrong.join('; ');
  },
};
