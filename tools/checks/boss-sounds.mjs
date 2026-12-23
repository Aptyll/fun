// Both bosses are heard before they strike. Runs before boss.mjs and leaves both unbeaten. See combat.mjs for how a check works.
export default {
  'every move of a boss is warned of by a sound of its own, and every blow is heard': async () => {
    const { boss, hero, fight, sounds, THREE } = fun, still = new THREE.Vector3(), wrong = new Set(), play = sounds.play;
    let clock = 500, heard = [];
    sounds.play = function (name, o) { heard.push(name); return play.call(this, name, o); };
    try {
      for (const [map, x, z, moves] of [['autumn', -47, 8, 4], ['glasswood', -47, 0, 5]]) {
        await fun.travel(map);
        await boss.load();
        const b = boss.now, tell = b.tell, voices = new Map();
        b.tell = function (what, move, at) {
          heard = [];
          tell.call(this, what, move, at);
          const name = heard.find((n) => n.startsWith(what === 'warn' ? 'warn.' : 'boss.'));
          if (['warn', 'blow', 'lamp'].includes(what) && !name) wrong.add(`${b.kind}: ${what} ${move} was silent`);
          if (what === 'warn' && name) voices.set(name, new Set([...(voices.get(name) ?? []), move]));
        };
        hero.place(x, z, -1.6);
        for (let i = 0; i < 90 * 60; i++) {
          clock += 1 / 60;
          hero.health.heal(1000);
          if (i % 1800 === 1799) fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); // on to the next part, never past the last
          hero.update(1 / 60, clock, still); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
          if (b.part === 2 && i > 80 * 60) break;
        }
        delete b.tell;
        if (voices.size < moves) wrong.add(`${b.kind}: only ${[...voices.keys()].join(', ') || 'no warnings'} in a minute and a half`);
        for (const [name, by] of voices) if (by.size > 1) wrong.add(`${b.kind}: ${[...by].join(' and ')} share ${name}`);
      }
    } finally { sounds.play = play; }
    await fun.travel('glasswood'); await fun.travel('autumn'); // a fresh boss for the next checks
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, places.world.map.spawn.heading);
    return [...wrong].join('\n          ');
  },
};
