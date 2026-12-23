// The storm of falling stars: fair to anyone who keeps moving, a danger to anyone who does not, and gone without a trace afterwards.
export default {
  'every star is announced in time, keeps off portals, and a careful player gets through': () => {
    const { events, hero, enemies, fight, warnings, U, THREE } = fun, { spawn, way } = places.world.map, [tx, tz] = places.layout.TELEPORTER, storm = events.all.find((e) => e.id === 'stars'), wrong = [];
    const ROAD = [-23, 3], dt = 1 / 30, move = new THREE.Vector3(), kept = events.ctx.rng, start = warnings.start.bind(warnings), { visit } = enemies;
    let t = 400, short = Infinity, near = Infinity, stars = 0, hits = 0, still = true;
    fight.on('hit', (h) => { if (h.target === hero && h.kind === 'falling star') hits++; });
    warnings.start = (size, at, heading, seconds) => { if (size.faint) { stars++; short = Math.min(short, seconds); for (const [x, z] of [[tx, tz], ...(way ? [[way.x, way.z]] : [])]) near = Math.min(near, Math.hypot(at.x - x, at.z - z)); } return start(size, at, heading, seconds); };
    enemies.visit = () => null; // stars alone: enemies have rules of their own
    const play = (seed) => {
      let s = seed; events.ctx.rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
      hits = 0; hero.place(ROAD[0], ROAD[1], 0); hero.health.current = hero.health.max;
      if (!events.begin('stars')) return -1;
      for (let i = 0; i < 100 / dt && events.now; i++) {
        t += dt; move.set(0, 0, 0);
        if (!still) {
          const bad = storm.goals().filter((g) => g.kind === 'avoid'), at = (x, z) => bad.reduce((n, g) => n + Math.max(0, g.radius + 0.9 - Math.hypot(g.at.x - x, g.at.z - z)), 0) + (places.layout.edgeDist(x, z) < 1.5 ? 9 : 0) + (places.layout.BLOCKERS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.4) ? 9 : 0);
          let best = at(hero.pos.x, hero.pos.z);
          if (best > 0) for (const d of [1.5, 3, 4.5, 6]) for (let a = 0; a < 16; a++) { const x = Math.sin(a * 0.3927), z = Math.cos(a * 0.3927), n = at(hero.pos.x + x * d, hero.pos.z + z * d) + d * 0.02; if (n < best) { best = n; move.set(x, 0, z); } }
        }
        hero.vel.copy(move).multiplyScalar(6); hero.pos.addScaledVector(hero.vel, dt); hero.health.current = hero.health.max; warnings.update(t); events.update(dt, false); fun.world.sky.advance(dt); U.uTime.value = t;
      }
      return hits;
    };
    try {
      const stood = play(11); still = false;
      const moved = [play(11), play(12), play(13)]; hero.vel.set(0, 0, 0);
      window.starfall = { stood, moved, stars, short, near };
      if (stood < 5) wrong.push(`Standing still all storm cost only ${stood} blows`);
      if (Math.min(...moved) < 0) wrong.push('There was no room for a storm at the start of the first map');
      if (moved.reduce((n, v) => n + v, 0) > 6) wrong.push(`Three storms hit a player who steps aside ${moved.join(', ')} times`);
      if (short < 1.39) wrong.push(`A star gave only ${short.toFixed(2)} s of warning`);
      if (near < 6.4) wrong.push(`A star came down ${near.toFixed(1)} m from a portal`);
      if (stars < 200) wrong.push(`Only ${stars} stars fell in four storms`);
      const { sky } = fun.world;
      if (events.now || sky.event || U.uFlameCol.value.r || storm.pieces.length) wrong.push('Something of the storm stayed behind');
    } finally { hero.vel.set(0, 0, 0); events.leave(); events.ctx.rng = kept; delete warnings.start; delete enemies.visit; warnings.clear(); hero.place(spawn.x, spawn.z, spawn.heading); hero.health.current = hero.health.max; events.wait = 1e9; }
    return wrong.join('; ');
  },
  'the light turns and comes back without a jump': () => {
    const { events, hero, warnings } = fun, { sky } = fun.world, { spawn } = places.world.map;
    hero.place(spawn.x - 6, spawn.z, 0); sky.hold('golden');
    const see = () => { const { sunPower, sky: a, pale, sun } = sky.live; return [sunPower / 6, a.r, a.b, pale.r, pale.b, sun.r]; }, before = see();
    let last = before, dark = 9, t = 900;
    events.begin('stars');
    while (events.now) {
      t += 0.05; warnings.update(t); events.update(0.05, false); sky.advance(0.05);
      const now = see(); hero.health.current = hero.health.max; dark = Math.min(dark, now[0]);
      if (now.some((v, i) => Math.abs(v - last[i]) > 0.02)) { events.leave(); return `The light jumped: ${last.map((v) => v.toFixed(2))} to ${now.map((v) => v.toFixed(2))}`; }
      last = now;
    }
    sky.advance(0.05);
    const after = see(); sky.hold(); warnings.clear();
    if (dark > before[0] * 0.7) return 'The light hardly changed';
    if (after.some((v, i) => Math.abs(v - before[i]) > 0.02)) return 'The light did not come back';
  },
  'leaving in the middle takes everything along': () => {
    const { events, enemies, hero, warnings, U } = fun, storm = events.all.find((e) => e.id === 'stars'), { spawn } = places.world.map, n = enemies.all.length;
    hero.place(spawn.x - 6, spawn.z, 0); events.begin('stars');
    for (let i = 0; i < 1500; i++) { warnings.update(900 + i / 30); events.update(1 / 30, false); hero.health.current = hero.health.max; }
    if (!storm.pieces.length) return 'No starlight lay on the ground in the middle of it';
    const e = enemies.visit(hero.pos.x + 3, hero.pos.z); storm.woken.push(e);
    events.leave(); enemies.update(1 / 30, 960); warnings.clear();
    if (fun.world.sky.event || storm.pieces.length || storm.fx.group.visible || U.uFlameCol.value.r) return 'Something of the storm stayed behind';
    if (enemies.all.length > n) return 'An enemy it woke stayed behind';
  },
};
