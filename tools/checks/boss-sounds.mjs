// Every boss is heard before it strikes. Runs before boss.mjs and leaves them all unbeaten. See combat.mjs for how a check works.
export default {
  'every move of a boss is warned of by a sound of its own, and every blow is heard': async () => {
    const { boss, hero, fight, sounds, THREE } = fun, still = new THREE.Vector3(), wrong = new Set(), play = sounds.play;
    let clock = 500, heard = [];
    sounds.play = function (name, o) { heard.push(name); return play.call(this, name, o); };
    hero.stats.set('check', { add: { health: 1000 } }); // a hero who falls here is carried away in the middle of a later check
    try {
      for (const [map, x, z, moves] of [['autumn', -49, 9, ['slam', 'sweep', 'toss', 'charge', 'stomp', 'waves']], ['moonwater', -45.4, 15.6, ['stab', 'beat', 'jet', 'dive', 'pour', 'surge', 'drink']], ['glasswood', -47, 0, ['snuff', 'sweep', 'glare', 'sparks', 'draw', 'hush']], ['reach', -66, -1, ['cast', 'whirl', 'pinch', 'stamp', 'gale', 'devils']], ['bellfrost', 1.6, -1, ['butt', 'pounce', 'kick', 'run', 'flock', 'storm']]]) {
        await fun.travel(map);
        await boss.load();
        const b = boss.now, tell = b.tell, voices = new Map(), warned = new Set();
        b.tell = function (what, move, at) {
          heard = [];
          tell.call(this, what, move, at);
          const name = heard.find((n) => n.startsWith(what === 'warn' ? 'warn.' : 'boss.'));
          if (['warn', 'blow', 'lamp'].includes(what) && !name) wrong.add(`${b.kind}: ${what} ${move} was silent`);
          if (what === 'warn') { warned.add(move); if (name) voices.set(name, new Set([...(voices.get(name) ?? []), move])); }
        };
        const run = (seconds, until) => {
          for (let i = 0; i < seconds * 60 && !until(); i++) {
            clock += 1 / 60;
            hero.health.heal(2000);
            hero.update(1 / 60, clock, still); fun.combat.update(1 / 60, clock); fun.warnings.update(clock); boss.update(1 / 60, clock);
          }
          return until();
        };
        hero.place(x, z, -1.6);
        for (let part = 0; part < 3; part++) { // each move once in each part of the fight
          for (const m of moves) {
            if (!run(22, () => b.state === 'ready')) { wrong.add(`${b.kind}: it was still in "${b.state}" before ${m}`); break; }
            hero.place(b.pos.x + Math.sin(b.heading) * 3.6, b.pos.z + Math.cos(b.heading) * 3.6, 0);
            b.begin(m);
            run(1 / 60, () => false);
          }
          run(22, () => b.state === 'ready');
          if (part < 2) fight.strike(b, { from: hero, damage: 1e6, kind: 'test' }); // on to the next part, never past the last
        }
        delete b.tell;
        for (const m of moves) if (!warned.has(m)) wrong.add(`${b.kind}: ${m} never began`);
        for (const [name, by] of voices) if (by.size > 1) wrong.add(`${b.kind}: ${[...by].join(' and ')} share ${name}`);
      }
    } finally { sounds.play = play; hero.stats.set('check'); }
    await fun.travel('glasswood'); await fun.travel('autumn'); // a fresh boss for the next checks
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, places.world.map.spawn.heading);
    return [...wrong].join('\n          ');
  },
};
