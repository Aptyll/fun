// Rules of the pose before a blow. See combat.mjs for how a check works, and `node tools/windups.mjs` for pictures.
export default {
  'enemies take one clear pose early in an attack and hold it': async () => {
    const { hero, enemies, combat, warnings, THREE, U } = fun, { spawn } = places.world.map, wrong = [], x = -24, z = 3, way = 1.2, t0 = U.uTime.value;
    // attack: kind, metres from the hero, what keeps it from choosing another one, seconds until it strikes, metres its parts must move on average
    const attacks = { leap: ['rustling', 3.2, {}, 0.62, 0.1], bite: ['scrapjaw', 2.8, { reload: 99, hunger: 0 }, 0.55, 0.25], mortar: ['scrapjaw', 6, { reload: 0, hunger: 99 }, 0.95, 0.2], toss: ['lampwright', 5, { reload: 0, scared: 99 }, 0.7, 0.2], flash: ['lampwright', 2.2, { reload: 99, scared: 0 }, 0.71, 0.12],
      tongue: ['padcroak', 5, { flopWait: 99 }, 0.8, 0.12], flop: ['padcroak', 2.2, { flopWait: 0 }, 0.7, 0.1], stomp: ['geodling', 2, {}, 0.66, 0.2],
      roll: ['drumlin', 5, {}, 0.85, 0.1], swing: ['floeguard', 2.4, {}, 0.92, 0.2], bloom: ['nightbloom', 5, {}, 0.85, 0.1], tremble: ['dunedelver', 1, {}, 0.78, 0.1],
      gust: ['galewing', 4, { spring: 1 }, 0.85, 0.2], swoop: ['galewing', 3.4, { spring: 0 }, 0.9, 0.2], beam: ['prismsnail', 6, { flashIn: 99 }, 1.25, 0.1], burst: ['prismsnail', 2.2, { flashIn: 0 }, 0.85, 0.1] };
    await enemies.bring(['rustling', 'scrapjaw', 'lampwright', 'padcroak', 'geodling', 'drumlin', 'floeguard', 'nightbloom', 'dunedelver', 'galewing', 'prismsnail']);
    let t = 1900;
    hero.place(x, z, way);
    for (const [name, [kind, far, set, until, least]] of Object.entries(attacks)) {
      const e = enemies.spawn(kind, x + Math.sin(way) * far, z + Math.cos(way) * far, { level: 1, elite: false }, true), home = e.pos.clone();
      e.heading = way + Math.PI; e.rouse(0);
      const tick = () => { t += 1 / 120; U.uTime.value = t; hero.health.current = hero.health.max; warnings.update(t); enemies.update(1 / 120, t); };
      const look = () => { e.body.root.updateMatrixWorld(true); return Object.values(e.body.parts).map((p) => new THREE.Vector3(0, 0.3, 0.3).applyMatrix4(p.bone.matrixWorld).sub(e.pos)); }; // the body alone: something beside it may push it a little
      const apart = (a, b) => a.reduce((n, v, i) => n + v.distanceTo(b[i]), 0) / a.length;
      for (let i = 0; i < 1500 && !e.attacking; i++) {
        Object.assign(e, i > 150 ? set : { reload: 9, hunger: 9, scared: 9, wait: 9, flopWait: 9, flashIn: 9 }); if (i === 151) e.wait = 0;
        e.pos.x = home.x; e.pos.z = home.z; e.vel.set(0, 0, 0);
        tick();
      }
      if (!e.attacking) { wrong.push(`the ${name} never began`); e.vanish(); continue; }
      const run = (s) => { for (let n = Math.round(s * 120); n > 0; n--) tick(); }, first = look();
      run(until * 0.45);
      const held = look();
      run(until * 0.4);
      const late = look(), moved = apart(first, held), drift = apart(held, late);
      if (moved < least) wrong.push(`the ${name} moves its parts only ${moved.toFixed(2)} m before it strikes, so nobody sees it coming`);
      if (drift > moved * 0.35) wrong.push(`the ${name} is not held: its parts drift ${drift.toFixed(2)} m after a pose of ${moved.toFixed(2)} m`);
      e.vanish(); warnings.clear?.(); combat.clear?.();
    }
    hero.place(spawn.x, spawn.z, spawn.heading);
    U.uTime.value = t0;
    return wrong.join('\n          ');
  },
};
