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
  'its first meeting can be watched or skipped, and the fight starts as without it': async () => {
    const { boss, hero, stage, THREE } = fun, none = new THREE.Vector3(), real = performance.now;
    let late = 0;
    window.bossScene = async (name, skipAt) => {
      const b = boss.now;
      void stage.play(b.scenes[name]());
      for (let t = 0, asked = false; stage.on && t < 60; t += 1 / 30) {
        const clock = window.bossClock += 1 / 30;
        hero.update(1 / 30, clock, stage.steer ?? none); fun.combat.update(1 / 30, clock); fun.warnings.update(clock); boss.update(1 / 30, clock); stage.update(1 / 30, clock);
        if (name === 'meet' && stage.on && b.fighting && b.state !== 'wake' && b.state !== 'ready') return `It attacked during the scene (${b.state})`;
        if (skipAt === undefined || t < skipAt || asked) continue;
        asked = true; performance.now = () => real.call(performance) + late;
        for (late = 10000; late < 12000; late += 1000) dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
        for (let i = 0; i < 40 && stage.on; i++) await new Promise((r) => setTimeout(r, 50));
        performance.now = real;
      }
      if (stage.on) return `${name} never ended`;
      if (hero.staged) return `The hero kept a pose of ${name}`;
      if (fun.input.paused) return `The controls stayed off after ${name}`;
      return '';
    };
    for (const at of [undefined, 3, 12]) { // a fresh machine each time
      boss.enter('autumn'); await boss.load();
      hero.health.heal(1000); hero.place(-47.2, 9, -1.6);
      const why = await bossScene('meet', at);
      if (why) return why;
      if (boss.now.state !== 'wake' && boss.now.state !== 'ready') return `After the meeting it was ${boss.now.state}`;
      const d = Math.hypot(hero.pos.x - boss.now.pos.x, hero.pos.z - boss.now.pos.z);
      if (d < 5) return `The fight began with the hero only ${d.toFixed(1)} m away`;
    }
    boss.enter('autumn'); await boss.load(); // as at the start, for what follows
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
  'the scene of its freeing ends well, and the rewards come after it, once': async () => {
    const { boss, hero, stage } = fun, b = boss.now;
    hero.health.heal(1000); hero.place(-49, 9, -1.6);
    b.s.perform = () => true; // as if its scene were starting
    b.soften();
    const early = fun.loot.loot.lying.length, why = await bossScene('free');
    b.s.perform = undefined;
    if (why) return why;
    bossRun(3);
    const got = fun.loot.loot.lying.length - early;
    fun.loot.leave(); fun.loot.gear.reset();
    if (got !== 6) return `It gave ${got} rewards after the scene`;
    if (b.give) return 'It would give its rewards twice';
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
