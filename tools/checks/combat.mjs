// Rules of a fight. Each check runs inside the page, where `fun` holds the game and `places` the maps, and returns what is wrong or nothing.
// It must be self-contained (no imports, no outside variables) and leave the hero healthy and the fight empty.
export default {
  'three swings hurt what stands in front, and only that': () => {
    const { hero, fight, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map;
    hero.place(spawn.x, spawn.z, 0); // facing +z
    const dummy = (z) => ({ side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1000, current: 1000 }), surface: 'metal', weight: Infinity });
    const front = dummy(1.4), behind = dummy(-1.4);
    let blows = 0;
    fight.on('hit', (h) => { if (h.target === front) blows++; });
    fight.add(front); fight.add(behind);
    for (let i = 0; i < 180; i++) { if (i % 40 === 0 && i < 120) hero.act('attack'); hero.update(1 / 60, 5 + i / 60, still); }
    fight.remove(front); fight.remove(behind);
    if (blows < 3) return `Three attacks landed ${blows} blows`;
    if (front.health.current >= 1000) return 'The blows took no health';
    // the slam that ends the chain covers a circle ahead, so nothing here may reach behind
    if (behind.health.current < 1000) return 'A swing forward hurt something behind the hero';
  },
  'the hero falls at zero health and gets back up': () => {
    const { hero, fight, THREE } = fun, still = new THREE.Vector3();
    hero.act('roll'); // a hero in a dodge is safe, so let any old move finish first
    for (let i = 0; i < 120; i++) hero.update(1 / 60, 20 + i / 60, still);
    fight.strike(hero, { from: null, damage: 1e6, kind: 'test' });
    if (!hero.health.dead || !hero.down) return 'A huge blow did not bring the hero down';
    for (let i = 0; i < 600; i++) { fun.fall.update(1 / 60); hero.update(1 / 60, 30 + i / 60, still); }
    if (hero.health.dead || hero.down) return 'The hero was still down after ten seconds';
    if (hero.health.ratio < 1) return 'The hero got up without full health';
  },
  'a dodge lets blows pass': () => {
    const { hero, fight, THREE } = fun, still = new THREE.Vector3(), before = hero.health.current;
    hero.act('roll');
    for (let i = 0; i < 6; i++) hero.update(1 / 60, 50 + i / 60, still);
    if (hero.doing !== 'roll') return `The dodge did not begin (${hero.doing})`;
    fight.strike(hero, { from: null, damage: 20, kind: 'test' });
    if (hero.health.current < before) return 'A blow hurt the hero in the middle of a dodge';
    for (let i = 0; i < 120; i++) hero.update(1 / 60, 51 + i / 60, still);
  },
  'a second dodge pressed as the first one ends still comes': () => {
    const { hero, THREE } = fun, still = new THREE.Vector3(), run = (n, t) => { for (let i = 0; i < n; i++) hero.update(1 / 60, t + i / 60, still); };
    run(120, 60);
    let dodges = 0;
    fun.fight.on('act', (a) => { if (a.move === 'roll') dodges++; });
    hero.act('roll'); run(27, 63); // 0.45 s: the safe part is over, the roll is not
    hero.act('roll'); run(30, 64);
    const seen = dodges;
    run(120, 65);
    if (seen !== 2) return `Two presses gave ${seen} dodge(s)`;
  },
  'a light blow in the middle of a swing shows, and does not break it': () => {
    const { hero, fight, combat, THREE } = fun, still = new THREE.Vector3();
    combat.kick.set(0, 0, 0);
    hero.act('attack');
    for (let i = 0; i < 6; i++) hero.update(1 / 60, 70 + i / 60, still);
    const swing = hero.doing;
    fight.strike(hero, { from: null, damage: 5, kind: 'test' });
    const flash = hero.struck.value;
    let push = 0;
    for (let i = 0; i < 20; i++) { combat.update(1 / 60, 71 + i / 60); push = Math.max(push, combat.kick.length()); }
    const kept = hero.doing;
    for (let i = 0; i < 120; i++) hero.update(1 / 60, 71 + i / 60, still);
    hero.health.heal(1000);
    if (!swing || kept !== swing) return `The swing ${swing} became ${kept}`;
    if (flash < 0.5) return 'The hero did not flash';
    if (hero.struck.value > 0) return 'The flash never went away';
    if (push < 0.02 || push > 0.12) return `The camera moved ${push.toFixed(3)} m, outside 0.02 to 0.12`;
  },
  'gear bonuses add up and come off again': () => {
    const { hero } = fun, base = { ...hero.stats.now };
    hero.stats.set('check', { add: { damage: 10, health: 50 }, more: { damage: 0.5 } });
    const worn = { ...hero.stats.now }, max = hero.health.max;
    hero.stats.set('check');
    if (worn.damage <= base.damage + 10) return `Damage went from ${base.damage} to ${worn.damage}`;
    if (max !== worn.health || worn.health <= base.health) return `Health is ${max}, the stats say ${worn.health}`;
    if (JSON.stringify(hero.stats.now) !== JSON.stringify(base) || hero.health.max !== base.health) return 'Taking the bonus off did not restore the old numbers';
  },
  'warnings still show after the gear screen was open': () => {
    const { warnings, hero, loot, tick } = fun; let t = 3000;
    const run = (s) => { for (let i = 0; i < s * 20; i++) tick((t += 0.05)); };
    run(0.2); loot.screen.toggle(); run(3); loot.screen.toggle(); run(0.1);
    warnings.start({ shape: 'circle', radius: 2 }, hero.pos, 0, 1); run(0.2);
    const { value: now } = warnings.mesh.children[0].material.uniforms.uTime, [start, end] = warnings.data.aTime.array;
    warnings.clear();
    if (now < start || now > end) return `A warning from ${start.toFixed(1)} to ${end.toFixed(1)} is drawn as if it were ${now.toFixed(1)}, so nobody sees it`;
  },
};
