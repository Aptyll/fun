// Bridges between lands: each can be walked to from where the hero arrives, leads into the mist, and brings the walker ashore on the bridge of the land it leads to.

export default {
  'every bridge can be reached and leads to a land with a bridge back': async () => {
    const { MAPS, layout: L } = places, { hero, walker, enemies, THREE } = fun, ids = Object.keys(MAPS), home = places.world.map.id, wrong = [];
    const out = (c, d, side = 0) => [c.x + Math.sin(c.heading) * d - Math.cos(c.heading) * side, c.z + Math.cos(c.heading) * d + Math.sin(c.heading) * side];
    let t = 12000;
    for (const id of ids) {
      const roads = Object.entries(MAPS[id].roads ?? {});
      for (const [to] of roads) if (!MAPS[to]?.roads?.[id] && MAPS[to]?.gate?.to !== id) wrong.push(`${id} has a bridge to ${to}, but nothing leads back`);
      const { to: behind } = MAPS[id].gate ?? {};
      if (behind && !MAPS[behind]?.roads?.[id]) wrong.push(`${id} has a gate to ${behind}, but no bridge leads back`);
      if (!roads.length) continue;
      await fun.travel(id);
      enemies.clear();
      const S = 0.3, key = (a, b) => a * 10000 + b, free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
      const first = [Math.round(MAPS[id].arrive.x / S), Math.round(MAPS[id].arrive.z / S)], seen = new Set([key(...first)]), todo = [first];
      while (todo.length) for (const n of (([a, b]) => [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]])(todo.pop())) if (!seen.has(key(...n)) && free(n[0] * S, n[1] * S)) { seen.add(key(...n)); todo.push(n); }
      for (const [, c] of roads) {
        const [x, z] = out(c, 14);
        if (![-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(key(Math.round(x / S) + a, Math.round(z / S) + b))))) wrong.push(`${id}: the bridge at ${c.x}, ${c.z} cannot be reached on foot`);
        // into the mist along its edge: the hero must be led in, and come out of it with the player back in control
        hero.place(...out(c, 14.5, 1.2), c.heading);
        const want = new THREE.Vector3(Math.sin(c.heading), 0, Math.cos(c.heading)), at = () => (hero.pos.x - c.x) * want.x + (hero.pos.z - c.z) * want.z;
        let gone = 0;
        const { into, closing, near } = walker;
        walker.into = () => { gone++; }; walker.closing = walker.near = () => {};
        for (let k = 0; k < 240 && !gone; k++) { t += 1 / 60; walker.update(1 / 60, MAPS[id], hero); hero.update(1 / 60, t, walker.steer ?? want); }
        if (!gone) wrong.push(`${id}: walking into the mist at ${c.x}, ${c.z} leads nowhere`);
        hero.place(...out(c, 18.5), c.heading + Math.PI);
        walker.ashore(c);
        for (let k = 0; k < 300 && walker.steer; k++) { t += 1 / 60; walker.update(1 / 60, MAPS[id], hero); hero.update(1 / 60, t, walker.steer ?? new THREE.Vector3()); }
        if (walker.steer || at() > 13.5 || gone > 1) wrong.push(`${id}: the hero does not come ashore at ${c.x}, ${c.z}`);
        Object.assign(walker, { into, closing, near }); walker.stop();
      }
    }
    await fun.travel(home);
    enemies.clear();
    return wrong.join('; ');
  },
  'whoever runs through the freed gate is on their way, whoever passes beside it is not': async () => {
    const { hero, portals, found, THREE } = fun, { gate } = places.MAPS.autumn, keep = found.keep, pass = portals.pass;
    let went = 0;
    if (places.world.map.id !== 'autumn') await fun.travel('autumn');
    try {
      found.keep = () => {}; found.add('boss/gatewarden'); portals.raise(); portals.pass = () => { went++; };
      const out = new THREE.Vector3(-Math.sin(gate.heading), 0, -Math.cos(gate.heading)), run = (side, fps) => {
        hero.place(gate.x - out.x * 6 + out.z * side, gate.z - out.z * 6 - out.x * side, gate.heading + Math.PI); went = 0; portals.update(1 / fps);
        for (let i = 0; i < 1.6 * fps; i++) { hero.pos.addScaledVector(out, 7.5 / fps); portals.update(1 / fps); }
        return went;
      };
      for (const fps of [60, 20]) for (const side of [-0.7, 0, 0.7]) { const n = run(side, fps); if (n !== 1) return `Running through at ${fps} pictures a second, ${side} m beside the middle, it took the hero ${n} times`; }
      const n = run(2, 60); if (n) return 'It took a hero who ran past beside it';
      hero.place(gate.x + out.x * 4, gate.z + out.z * 4, 0); went = 0; portals.update(1 / 60);
      for (let i = 0; i < 60; i++) { hero.pos.addScaledVector(out, -7.5 / 60); portals.update(1 / 60); }
      return went ? 'It took a hero who came out of it' : '';
    } finally { portals.pass = pass; found.fill([]); found.keep = keep; portals.raise(); const { spawn } = places.world.map; hero.place(spawn.x, spawn.z, 0); }
  },
  // As a player does it: stand in the freed gate until it takes them, come out on the village's bridge, walk back over it, and stand before the gate again.
  'the freed gate leads into Hearthwick, and its bridge back to the gate': async () => {
    const { MAPS } = places, { hero, portals, walker, enemies, found } = fun, home = places.world.map.id, here = () => places.world.map.id, keep = found.keep, { gate } = MAPS.autumn, back = MAPS.hearthwick.roads.autumn;
    const until = async (ok, each) => { for (let i = 0; i < 1500 && !ok(); i++) { each?.(); await new Promise((r) => setTimeout(r, 20)); } return ok(); };
    const there = (id) => until(() => here() === id && !portals.travelling), near = (x, z, r) => Math.hypot(hero.pos.x - x, hero.pos.z - z) < r;
    found.keep = undefined;
    try {
      await fun.travel('hearthwick'); enemies.clear();
      void portals.cross({ here: MAPS.hearthwick, from: back, to: MAPS.autumn });
      if (!(await there('autumn'))) return 'Nobody came over the bridge while the gate was shut';
      if (!near(MAPS.autumn.arrive.x, MAPS.autumn.arrive.z, 1)) return 'With the gate still shut the bridge led behind it';
      found.add('boss/gatewarden');
      await fun.travel('autumn'); enemies.clear();
      hero.place(gate.x, gate.z, gate.heading);
      if (!(await until(() => portals.travelling || here() !== 'autumn', () => portals.update(1 / 60)))) return 'Standing in the gate did nothing';
      if (!(await there('hearthwick'))) return 'The gate did not lead into Hearthwick';
      if (Math.abs(hero.pos.x - back.x) > 2 || hero.pos.z < back.z + 10 || !walker.steer) return `The hero is at ${hero.pos.x.toFixed(1)}, ${hero.pos.z.toFixed(1)}, not coming in over the bridge`;
      walker.stop(); enemies.clear();
      void portals.cross({ here: MAPS.hearthwick, from: back, to: MAPS.autumn });
      if (!(await there('autumn'))) return 'The bridge did not lead back';
      if (!near(gate.x, gate.z, 4) || near(gate.x, gate.z, 1.3)) return 'The way back does not end in front of the gate';
    } finally { found.fill([]); found.keep = keep; walker.stop(); await until(() => !portals.travelling); await fun.travel(home); enemies.clear(); }
  },
  // The land ahead is built while the hero is still walking up to the bridge, see src/game/ahead.ts
  'the land behind a bridge is made ready on the way there, and that is the one walked into': async () => {
    const { MAPS } = places, { ahead, portals, enemies, walker } = fun, here = () => places.world, { calm, leads } = ahead.p, wrong = [];
    ahead.p.leads = () => null; // the quest leads to the gate, which is another check
    const by = (from, to) => ({ here: MAPS[from], from: MAPS[from].roads[to], to: MAPS[to], onto: MAPS[to].roads[from] });
    const at = (c, d) => ({ x: c.x - Math.sin(c.heading) * d, z: c.z - Math.cos(c.heading) * d }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const road = MAPS.autumn.roads.bellfrost, step = (d) => ahead.update(MAPS.autumn, at(road, d), false);
    try {
      await fun.travel('autumn'); enemies.clear();
      ahead.p.calm = () => true;
      step(20); step(18);
      if (ahead.next) wrong.push('Building began for someone who only stands near the bridge');
      step(60); step(20);
      if (ahead.next?.id !== 'bellfrost') return 'Nothing was begun on the way to the bridge';
      let { site } = ahead;
      step(60);
      if (ahead.next) wrong.push('It went on after the hero had turned back');
      if (await site.land) wrong.push('What was called off was finished all the same');
      // a fight: nothing moves until it is over
      let peace = false;
      ahead.p.calm = () => peace;
      step(20);
      if (ahead.next) wrong.push('Building began in the middle of a fight');
      peace = true; step(20); peace = false;
      ({ site } = ahead);
      let done = false;
      void site.land.then(() => { done = true; });
      await wait(2500);
      if (done) wrong.push('A land was finished during a fight');
      peace = true;
      const ready = await site.land;
      await site.shown;
      const old = here(), had = new Set(fun.renderer.info.programs.map((p) => p.cacheKey));
      await portals.cross(by('autumn', 'bellfrost'));
      walker.stop(); enemies.clear();
      if (here() !== ready) wrong.push('The land that was ready was not the one walked into');
      if (here() === old || here().map.id !== 'bellfrost') return 'The hero is not on Bellfrost';
      if (!here().solid.parent || old.solid.parent) wrong.push('The wrong land is drawn');
      fun.shot({ x: fun.hero.pos.x, z: fun.hero.pos.z });
      const late = fun.renderer.info.programs.filter((p) => !had.has(p.cacheKey)).length;
      if (late > 35) wrong.push(`${late} shaders were built on arrival`); // about 20, for enemies and people; 67 without
      // on the way: the mist has closed before it is ready, so it is finished there
      ahead.update(MAPS.bellfrost, { x: 60, z: -60 }, false); ahead.update(MAPS.bellfrost, at(MAPS.bellfrost.roads.autumn, 5), false);
      if (ahead.next?.id !== 'autumn') return wrong.concat('Nothing was begun on the way back').join('; ');
      peace = false;
      const { land } = ahead.site;
      await portals.cross(by('bellfrost', 'autumn'));
      walker.stop();
      if (here() !== (await land)) wrong.push('A land begun but not finished was built a second time');
    } finally { ahead.drop(); ahead.p.calm = calm; ahead.p.leads = leads; }
    return wrong.join('; ');
  },
  'on the way to the gate the land behind it is made ready first, and not the one across the bridge': async () => {
    const { MAPS } = places, { ahead } = fun, { calm, leads } = ahead.p, begin = ahead.start, begun = [], yard = { x: -52, z: 9.2 }, bridge = MAPS.autumn.roads.bellfrost;
    ahead.drop();
    ahead.start = (to) => { begun.push(to.id); ahead.site = { to, off: new AbortController(), enough: new AbortController(), land: Promise.resolve(null), shown: Promise.resolve() }; };
    const walk = (lead, open, ...to) => { ahead.drop(); begun.length = 0; ahead.p.leads = () => lead; ahead.update(MAPS.hearthwick, { x: 0, z: 0 }, false); ahead.update(MAPS.autumn, { x: 40, z: 40 }, open); for (const p of to) { ahead.update(MAPS.autumn, p, open); ahead.update(MAPS.autumn, p, open); } return begun.join(); };
    try {
      ahead.p.calm = () => true;
      const near = { x: bridge.x, z: bridge.z + 5 }, between = { x: -40, z: -4 };
      for (const [what, got, want] of [
        ['to the shut gate, on the quest', walk('hearthwick', false, between, yard), 'hearthwick'],
        ['to the open gate, on the quest', walk('hearthwick', true, between, yard), 'hearthwick'],
        ['on the quest, but over the bridge', walk('hearthwick', true, between, near), 'hearthwick,bellfrost'],
        ['with the lamp lit, to the bridge', walk('bellfrost', true, between, near), 'bellfrost'],
        ['to a shut gate nobody has to go through', walk(null, false, yard), ''],
        ['walking ashore', (ahead.drop(), begun.length = 0, ahead.p.leads = () => null, ahead.update(MAPS.autumn, { x: 40, z: 40 }, false), [43, 38, 33, 30, 25, 18, 10].forEach((z) => ahead.update(MAPS.hearthwick, { x: 0, z }, false)), begun.join()), ''],
        ['and back again', (ahead.update(MAPS.hearthwick, { x: 0, z: 20 }, false), begun.join()), 'autumn'],
      ]) if (got !== want) return `${what}: it made ready "${got}" instead of "${want}"`;
    } finally { ahead.drop(); ahead.start = begin; ahead.p.calm = calm; ahead.p.leads = leads; }
  },
  'a land made ready ahead knows how many lamps its people carry': async () => {
    const { lampsCarried } = fun, home = places.world.map.id, wrong = [];
    const count = (root) => { let n = 0; root.traverse((o) => { n += o.isPointLight ? 1 : 0; }); return n; };
    for (const m of Object.values(places.MAPS)) {
      await fun.travel(m.id);
      const own = 1 + m.lamps.length + (m.fires?.length ?? 0), people = count(fun.scene) - own; // the teleporter has one too
      if (people !== lampsCarried(m.id)) wrong.push(`${m.id}: ${people} lamps, expected ${lampsCarried(m.id)}`);
    }
    await fun.travel(home); fun.enemies.clear();
    return wrong.join('; ');
  },
};
