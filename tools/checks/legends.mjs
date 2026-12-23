// The signature power of each legendary item. Same rules as combat.mjs: self-contained, and everything is put back afterwards.
// Each check sets up its own small stage, because a check cannot use anything outside itself.
export default {
  'every legendary item carries the power of its own look, and rare ones never do': () => {
    const { loot, hero } = fun, seen = {};
    for (let n = 0; n < 160; n++) for (const rarity of ['legendary', 'rare']) {
      const i = loot.loot.drop(hero.pos, { rarity, make: null }); // gear made in one place has its own check
      if (!i.power) return `A ${rarity} ${i.kind} has no power`;
      (seen[`${rarity} ${i.kind}`] ??= new Set()).add(i.power);
    }
    loot.leave(); loot.gear.reset();
    const legends = Object.entries(seen).filter(([k]) => k.startsWith('legendary')), own = legends.flatMap(([, s]) => [...s]);
    if (legends.length !== 8 || own.length !== 8 || new Set(own).size !== 8) return `Legendary powers: ${legends.map(([k, s]) => `${k}: ${[...s]}`).join('; ')}`;
    const strayed = Object.entries(seen).filter(([k, s]) => k.startsWith('rare') && [...s].some((p) => own.includes(p)));
    if (strayed.length) return `Rare items rolled a signature power: ${strayed.map(([k]) => k)}`;
  },
  'saved legendary items keep their power, older ones included': () => {
    const KEY = 'fun.save.gear', old = localStorage.getItem(KEY), Gear = fun.loot.gear.constructor, item = (kind, rarity, power) => ({ id: power + rarity + kind, kind, rarity, level: 1, roll: 0.5, extra: [], power, temper: 0 });
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, worn: {}, bag: [item('greatsword', 'legendary', 'wave'), item('greatsword', 'legendary', 'suns'), item('greatsword', 'rare', 'suns'), item('cleaver', 'legendary', 'suns')] }));
      const got = new Gear({ set() {} }).bag.map((i) => i.power ?? 'none').join(' ');
      if (got !== 'wave suns none none') return `Read back as: ${got}`;
    } finally { if (old === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, old); }
  },
  'each legendary power does what its card says': () => {
    const { hero, fight, loot, THREE } = fun, { gear, legends } = loot, still = new THREE.Vector3(), { spawn } = places.world.map, wrong = [], Health = hero.health.constructor;
    let t = 300, crowd = [], blows = [];
    fight.on('hit', (h) => blows.push(h));
    const step = (seconds, want = still) => { for (let i = 0; i < Math.round(seconds * 60); i++) { t += 1 / 60; hero.update(1 / 60, t, want); loot.update(1 / 60, t, fun.camera); } };
    const swing = (n) => { for (let i = 0; i < n; i++) { hero.act('attack'); step(0.75); } };
    const dummy = (x, z) => { const f = { side: 'enemy', kind: 'dummy', noLoot: true, pos: new THREE.Vector3(hero.pos.x + x, hero.pos.y, hero.pos.z + z), radius: 0.4, height: 1.6, health: new Health(1e5), surface: 'metal', weight: Infinity }; crowd.push(f); fight.add(f); return f; };
    const from = (kind) => blows.filter((h) => h.kind === kind), hurtHero = () => fight.strike(hero, { from: null, dir: new THREE.Vector3(1, 0, 0), damage: 20, kind: 'test' });
    const scene = (kind, run) => {
      loot.leave(); gear.reset();
      const slot = { greatsword: 'blade', cleaver: 'blade', longblade: 'blade', cloak: 'cloak', mail: 'mail' }[kind] ?? 'keepsake';
      let item; do { item = loot.loot.drop(hero.pos, { rarity: 'legendary', slot, make: null }); } while (item.kind !== kind);
      loot.leave(); gear.reset(); gear.take(item);
      hero.place(spawn.x, spawn.z, 0); hero.health.heal(1e6); hero.act('roll'); step(1.2); hero.place(spawn.x, spawn.z, 0);
      legends.clear(); blows = [];
      const bad = run();
      if (bad) wrong.push(`${kind}: ${bad}`);
      if (blows.some((h) => ['sun', 'bell', 'swallow', 'glass', 'road', 'leaves'].includes(h.kind) && !h.echo)) wrong.push(`${kind}: a blow of the power is not marked as an echo`);
      crowd.forEach((f) => fight.remove(f)); crowd = [];
      gear.reset();
      if (legends.art.mesh.visible) wrong.push(`${kind}: something stayed on screen after the item came off`);
    };
    scene('greatsword', () => { dummy(0, 1.4); swing(3); if (from('sun').length) return 'a sun flared on the blow that made it'; swing(1); if (from('sun').length !== 1) return `${from('sun').length} flares for one swing`; });
    scene('cleaver', () => { const far = dummy(0, -2.2); dummy(0, 1.4); swing(3); if (from('bell').length) return 'it rang without waiting'; step(1.4); swing(1); if (from('bell').filter((h) => h.target === far).length !== 1) return `the foe behind was struck ${from('bell').length} times`; });
    scene('longblade', () => { dummy(0, 1.4); const far = dummy(5, 3); swing(3); if (from('swallow').length) return 'swallows flew before the dodge'; hero.act('roll'); step(3); if (from('swallow').length !== 4 || !from('swallow').some((h) => h.target === far)) return `three swings, the third of them two cuts, sent ${from('swallow').length} swallows`; });
    scene('cloak', () => { const pace = hero.stats.now.moveSpeed; hero.act('roll'); step(0.1); hurtHero(); step(0.8); if (hero.stats.now.moveSpeed <= pace || !(fight.pace(0.016) < 0.012)) return 'the world did not slow'; step(1); for (let i = 0; i < 40; i++) fight.pace(0.05); if (hero.stats.now.moveSpeed !== pace) return 'the hero stayed quick'; });
    scene('mail', () => { dummy(0, 1.4); swing(16); const before = hero.health.current; hurtHero(); if (hero.health.current < before) return 'the glass let the blow through'; step(0.1); if (from('glass').length !== 1) return 'it did not burst'; const now = hero.health.current; hurtHero(); if (hero.health.current >= now) return 'it held twice'; });
    scene('lantern', () => { hero.act('whirl'); step(1.2); const mid = dummy(0, 2); hero.pos.z += 4; hero.act('wave', Math.PI / 2); step(1.5); if (!from('road').some((h) => h.target === mid)) return 'the light between two lamps burned nothing'; });
    scene('acorn', () => { dummy(0, 1.4); swing(18); hero.health.current = 30; step(2); if (hero.health.current < 35) return `two seconds of shade mended ${(hero.health.current - 30).toFixed(1)}`; });
    scene('leaf', () => { const f = dummy(1.4, 0); step(1.5); if (from('leaves').length) return 'leaves flew while standing still'; for (let i = 0; i < 90; i++) { hero.vel.z = 4; step(1 / 60, new THREE.Vector3(0, 0, 1)); hero.pos.z = spawn.z; } if (!from('leaves').some((h) => h.target === f)) return 'moving cut nothing'; });
    loot.update(0, 0, fun.camera); // the next check may start its clock earlier
    hero.health.heal(1e6); hero.place(spawn.x, spawn.z, spawn.heading);
    if (wrong.length) return wrong.join('; ');
  },
};
