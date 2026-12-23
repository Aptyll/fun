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
  'gear bonuses add up and come off again': () => {
    const { hero } = fun, base = { ...hero.stats.now };
    hero.stats.set('check', { add: { damage: 10, health: 50 }, more: { damage: 0.5 } });
    const worn = { ...hero.stats.now }, max = hero.health.max;
    hero.stats.set('check');
    if (worn.damage <= base.damage + 10) return `Damage went from ${base.damage} to ${worn.damage}`;
    if (max !== worn.health || worn.health <= base.health) return `Health is ${max}, the stats say ${worn.health}`;
    if (JSON.stringify(hero.stats.now) !== JSON.stringify(base) || hero.health.max !== base.health) return 'Taking the bonus off did not restore the old numbers';
  },
};
