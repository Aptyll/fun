// Bridges between lands: each can be walked to from where the hero arrives, leads into the mist, and brings the walker ashore on the bridge of the land it leads to.
export const query = 'hearthwick'; // the village and the ways to it, before it opens to everybody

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
};
