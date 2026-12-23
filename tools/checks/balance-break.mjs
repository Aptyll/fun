// The rule that blows wear down an enemy's balance until it breaks and stands open. See docs/BALANCE-BREAK.md, and combat.mjs for how checks work.
export default {
  'every big enemy breaks after about one chain of blows, stands open, and finds its feet': async () => {
    const { hero, fight, enemies, combat } = fun, { spawn } = places.world.map, wrong = [], kinds = ['scrapjaw', 'ruinbound', 'drumlin', 'floeguard', 'nightbloom', 'prismsnail', 'geodling', 'dunedelver', 'galewing'];
    await enemies.enter([]);
    enemies.models = { ...enemies.models, ...(await enemies.constructor.fetch([{ waves: [kinds.map((kind) => ({ kind }))] }])) };
    hero.place(spawn.x, spawn.z, 0);
    let t = 3000;
    const step = (n, until = () => false) => { for (let i = 0; i < n; i++) { t += 1 / 60; hero.health.heal(1e6); enemies.update(1 / 60, t); combat.update(1 / 60, t); if (until()) return true; } return false; };
    const chain = [1, 1.1, 1.7]; // slash, backslash and slam of the greatsword
    const blowsToBreak = (foe) => {
      let n = 0, broke = false;
      fight.on('break', (h) => { if (h.target === foe) broke = true; });
      // struck from behind and only while it can be hit at all, so that shells, shields and sand don't count
      while (!broke && n < 40) {
        if (!step(1500, () => !foe.hidden && !foe.asleep && !foe.balance.firm)) break;
        fight.strike(foe, { from: hero, damage: 0.01, power: chain[n % 3], kind: 'test', dir: new fun.THREE.Vector3(Math.sin(foe.heading), 0, Math.cos(foe.heading)) });
        n++; step(12);
      }
      return broke ? n : Infinity;
    };
    for (const kind of kinds) {
      const foe = enemies.spawn(kind, spawn.x - 3.5, spawn.z);
      if (!foe.balance) { wrong.push(`${kind}: has no balance`); continue; }
      fight.strike(foe, { from: hero, damage: 0.01, kind: 'test' }); // wakes it
      const n = blowsToBreak(foe);
      if (n < 2 || n > 9) wrong.push(`${kind}: broke after ${n} blows`);
      else {
        if (!foe.reeling) wrong.push(`${kind}: did not stagger when its balance broke`);
        const again = foe.balance.times; for (let i = 0; i < 6; i++) fight.strike(foe, { from: hero, damage: 0.01, power: 1.7, kind: 'test' });
        if (foe.balance.times !== again) wrong.push(`${kind}: broke again while it was open`);
        if (!step(200, () => !foe.balance.open && !foe.reeling)) wrong.push(`${kind}: never found its feet`);
      }
      fight.strike(foe, { from: null, damage: 1e6, kind: 'test' }); step(400);
      for (const e of [...enemies.all]) if (!e.health.dead) fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
    }
    await enemies.enter(places.world.map.encounters);
    return wrong.join('\n          ');
  },
  'small ones have no balance, and an elite of them does': async () => {
    const { enemies } = fun, { spawn } = places.world.map;
    await enemies.enter([]);
    const small = enemies.spawn('rustling', spawn.x - 4, spawn.z, { level: 1, elite: false }), big = enemies.spawn('rustling', spawn.x + 4, spawn.z, { level: 1, elite: true, power: 'ringing' });
    const wrong = small.balance ? 'A plain Rustling has a balance to break' : !big.balance ? 'An elite Rustling has none' : '';
    await enemies.enter(places.world.map.encounters);
    return wrong;
  },
  'every boss breaks, stands open for about three seconds, and not again right after': async () => {
    const { boss, hero, fight, combat, warnings, fall, THREE } = fun, still = new THREE.Vector3(), start = places.world.map.id, wrong = [];
    let t = 5000;
    for (const [map, off] of [['autumn', 3.6], ['bellfrost', 3.4], ['moonwater', 3], ['reach', 3.6], ['glasswood', 3.6]]) {
      if (places.world.map.id !== map) await fun.travel(map);
      if (!boss.now) await boss.load();
      const b = boss.now, run = (seconds, until = () => false) => {
        for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; hero.health.heal(1e6); hero.update(1 / 60, t, still); fall.update(1 / 60); combat.update(1 / 60, t); warnings.update(t); boss.update(1 / 60, t); if (until()) return true; }
        return false;
      };
      hero.stats.set('check', { add: { health: 5000 } });
      hero.place(b.pos.x + Math.sin(b.heading) * off, b.pos.z + Math.cos(b.heading) * off, b.heading + Math.PI);
      if (!run(12, () => b.state === 'ready')) { wrong.push(`${map}: the boss never woke (${b.state})`); continue; }
      const hit = () => fight.strike(b, { from: hero, damage: 0.01, power: 1.7, kind: 'test' });
      let n = 0;
      while (!b.balance.times && n < 60) { hit(); n++; run(0.15); }
      if (n < 6 || n > 30) wrong.push(`${b.kind}: broke after ${n} heavy blows`);
      if (!b.open) wrong.push(`${b.kind}: did not stand open once its balance broke`);
      let open = 0;
      run(8, () => { if (b.balance.open) open += 1 / 60; hit(); return !b.balance.open; });
      if (open < 2.5 || open > 4) wrong.push(`${b.kind}: stood open for ${open.toFixed(1)} s`);
      if (b.balance.times > 1) wrong.push(`${b.kind}: broke again at once`);
      if (!run(6, () => b.state === 'ready')) wrong.push(`${b.kind}: did not go on with the fight (${b.state})`);
      b.leave();
      if (b.balance.worn && !(run(0.1), b.balance.worn === 0)) wrong.push(`${b.kind}: went home still worn`);
      hero.stats.set('check', {});
    }
    if (places.world.map.id !== start) await fun.travel(start);
    return wrong.join('\n          ');
  },
  'left alone it finds its feet, and burning never breaks it': () => {
    const { enemies } = fun, { spawn } = places.world.map, foe = enemies.spawn('rustling', spawn.x - 4, spawn.z, { level: 1, elite: true, power: 'ringing' });
    fun.fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
    const b = new foe.balance.constructor({ size: 5, opens: 1.5 });
    const blow = (o) => ({ from: null, damage: 1, kind: 'test', ...o });
    for (let i = 0; i < 100; i++) if (b.bear(blow({ lingering: true }), 1, false)) return 'Fire broke it';
    if (b.worn) return 'Fire wore it down';
    b.bear(blow(), 1.7, false);
    const was = b.worn;
    for (let i = 0; i < 120; i++) b.update(1 / 60);
    if (b.worn < was) return 'It mended within two seconds, before the next chain could follow';
    for (let i = 0; i < 480; i++) b.update(1 / 60);
    if (b.worn > 0) return 'It was still worn after ten seconds of rest';
    let first = 0, second = 0;
    while (!b.bear(blow(), 1, false)) first++;
    for (let i = 0; i < 120; i++) b.update(1 / 60);
    while (!b.bear(blow(), 1, false)) second++;
    if (second <= first) return `The second break took ${second + 1} blows and the first ${first + 1}: it could be kept helpless`;
  },
};
