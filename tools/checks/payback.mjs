// What good fighting gives back: health for breaking and beating enemies, and the narrow dodge. See combat.mjs for how checks work.
export default {
  'a dodge at the last moment trips the attacker, an early one does not': () => {
    const { hero, fight, enemies, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, wrong = [];
    hero.place(spawn.x, spawn.z, 0);
    const foe = enemies.spawn('rustling', spawn.x - 5, spawn.z, { level: 1, elite: true, power: 'ringing' });
    let t = 6000, told = 0;
    const run = (n) => { for (let i = 0; i < n; i++) { t += 1 / 60; hero.update(1 / 60, t, still); } };
    fight.on('narrow', () => told++);
    const dodge = (frames) => {
      run(150); hero.act('roll'); run(frames);
      if (hero.doing !== 'roll') wrong.push(`the dodge did not begin (${hero.doing})`);
      const had = foe.balance.worn, energy = (hero.energy.current = 50);
      const hit = fight.strike(hero, { from: foe, damage: 5, power: 1, kind: 'test' }); fight.strike(hero, { from: foe, damage: 5, power: 1, kind: 'test' });
      if (hit) wrong.push('the blow landed in the dodge');
      return [foe.balance.worn - had, hero.energy.current - energy];
    };
    const [worn, gained] = dodge(5), [late] = dodge(20);
    if (Math.abs(worn - foe.balance.size * 0.25) > 0.01) wrong.push(`a narrow dodge wore off ${worn}`);
    if (gained > 1) wrong.push(`it brought ${gained} energy, which is what the passive Close Call is for`);
    if (late) wrong.push(`a dodge begun early wore off ${late}`);
    if (told !== 1) wrong.push(`${told} narrow dodges were told of`);
    for (let i = 0; i < 9; i++) foe.balance.trip(0.25);
    if (foe.balance.times || foe.balance.open || foe.balance.worn >= foe.balance.size) wrong.push('dodging alone broke its balance');
    fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
    for (let i = 0; i < 400; i++) enemies.update(1 / 60, t + i / 60);
    run(150); hero.energy.fill();
    return wrong.join('\n          ');
  },
  'beating enemies mends a share of the hero, more for the bigger ones': () => {
    const { hero, fight, enemies } = fun, { spawn } = places.world.map, max = hero.health.max, won = [];
    for (const rank of [{ level: 1, elite: false }, { level: 1, elite: true, power: 'ringing' }]) {
      const foe = enemies.spawn('rustling', spawn.x - 5, spawn.z, rank);
      hero.health.current = max * 0.4;
      fight.strike(foe, { from: hero, damage: 1e6, kind: 'test' });
      won.push(hero.health.current / max - 0.4);
    }
    hero.health.current = max;
    for (let i = 0; i < 400; i++) enemies.update(1 / 60, 6100 + i / 60);
    if (won[0] < 0.025 || won[0] > 0.06) return `A small one gave ${won[0].toFixed(3)} of full health`;
    if (won[1] < won[0] * 2) return `An elite gave ${won[1].toFixed(3)}, a small one ${won[0].toFixed(3)}`;
  },
};
