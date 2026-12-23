// Chests, breakables and puzzles on every map: all can be reached, seals hold until solved, and everything opens.
export default {
  'every find can be reached and opened': async () => {
    const { MAPS, layout: L } = places, { hero, THREE } = fun, still = new THREE.Vector3(), home = places.world.map.id, wrong = [];
    let t = 3000;
    const run = (seconds, act) => {
      if (act) hero.act(act);
      for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; hero.update(1 / 60, t, still); fun.props.update(1 / 60, t, hero); fun.combat.update(1 / 60, t); }
    };
    const free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
    const hit = (pos, away = 1.4) => { // from the first side with room to stand
      const side = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 0.785).find((a) => free(pos.x + Math.sin(a) * away, pos.z + Math.cos(a) * away)) ?? 0;
      hero.place(pos.x + Math.sin(side) * away, pos.z + Math.cos(side) * away, side + Math.PI);
      run(0.6, 'attack');
    };
    const visit = (c) => { hero.place(c.front.x, c.front.z, c.spot.ry + Math.PI); run(0.5); return c.opened; };
    /** Counts places to stand within `far` of a point that connect to where the hero arrives. */
    const walk = (from) => {
      const S = 0.3, key = (i, k) => i * 10000 + k, first = [Math.round(from.x / S), Math.round(from.z / S)], seen = new Map([[key(...first), first]]), todo = [first];
      while (todo.length) {
        const [i, k] = todo.pop();
        for (const n of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) {
          const x = n[0] * S, z = n[1] * S;
          if (seen.has(key(...n)) || !free(x, z)) continue;
          seen.set(key(...n), n); todo.push(n);
        }
      }
      return (x, z, far) => [...seen.values()].some(([i, k]) => Math.hypot(i * S - x, k * S - z) < far);
    };
    /** Metres on foot between two points, along the grid, so a little longer than a player's own line. */
    const onFoot = (a, b) => {
      const S = 0.3, seen = new Set(), key = (i, k) => i * 10000 + k;
      let edge = [[Math.round(a.x / S), Math.round(a.z / S)]];
      for (let steps = 0; edge.length && steps < 600; steps++) {
        const next = [];
        for (const [i, k] of edge) {
          if (Math.hypot(i * S - b.x, k * S - b.z) < 1.3) return steps * S;
          for (const n of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) {
            if (seen.has(key(...n)) || (steps > 4 && !free(n[0] * S, n[1] * S))) continue; // the first steps leave the lantern itself
            seen.add(key(...n)); next.push(n);
          }
        }
        edge = next;
      }
      return Infinity;
    };
    for (const id of Object.keys(MAPS).filter((id) => MAPS[id].props)) {
      await fun.travel(id);
      for (const f of fun.fight.fighters) if (f.side === 'enemy') fun.fight.remove(f); // blows turn toward enemies close by, so they are beaten first
      const P = fun.props, say = (what) => wrong.push(`${id}: ${what}`);
      let near = walk(MAPS[id].arrive);
      for (const b of P.breakables) if (!near(b.pos.x, b.pos.z, b.radius + 1)) say(`a ${b.kind} at ${b.pos.x.toFixed(1)}, ${b.pos.z.toFixed(1)} is out of reach`);
      for (const b of P.breakables.filter((b) => b.kind === 'rubble')) { for (let n = 0; n < 8 && !b.health.dead; n++) hit(b.pos, 1.7); if (!b.health.dead) say('rubble does not break'); }
      near = walk(MAPS[id].arrive);
      for (const c of P.chests) {
        if (!near(c.front.x, c.front.z, 0.7)) say(`chest "${c.spot.id}" cannot be reached`);
        if (visit(c) === !!c.spot.sealed) say(`chest "${c.spot.id}" ${c.spot.sealed ? 'opened through its seal' : 'did not open'}`);
      }
      for (const p of P.puzzles) {
        if (p.body?.kind === 'ice') { // a chest frozen in ice: ordinary blows must free it
          for (let n = 0; n < 12 && p.chest.sealed; n++) hit(p.chest.pos, 1.7);
          if (!visit(p.chest)) say(`breaking the ice does not open "${p.chest.spot.id}"`);
          continue;
        }
        const what = p.bells ? 'bells' : p.lamps ? 'lanterns' : MAPS[id].props.puzzles.find((q) => q.opens === p.chest.spot.id).kind;
        const parts = p.bells ?? p.lamps ?? p.parts;
        for (const o of parts) if (!near(o.pos.x, o.pos.z, 1.3)) say(`part of the ${what} at ${o.pos.x.toFixed(1)}, ${o.pos.z.toFixed(1)} is out of reach`);
        if (what === 'lanterns') { // the best of the three middle lanterns, at a run of 5.6 m/s, with a second for the swings
          const at = parts.map((o) => o.pos), need = Math.min(...at.map((m) => at.reduce((sum, o) => sum + (o === m ? 0 : onFoot(o, m)), 0))) / 5.6 + 1;
          const have = MAPS[id].props.puzzles.find((q) => q.opens === p.chest.spot.id).seconds;
          if (need > have) say(`the lanterns need ${need.toFixed(1)} s on foot but burn for ${have}`);
        }
        if (what === 'moonflowers') {
          const by = (o, act) => { const a = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 0.785).find((k) => free(o.pos.x + Math.sin(k) * 1.3, o.pos.z + Math.cos(k) * 1.3)) ?? 0; hero.place(o.pos.x + Math.sin(a) * 1.3, o.pos.z + Math.cos(a) * 1.3, a + Math.PI); run(1.2); if (act) run(0.3, act); };
          by(parts[0], 'attack');
          if (parts[0].open > 0.3) say('a moonflower does not mind a blow beside it');
          for (const o of parts) { by(o); run(1.6); if (!o.done) say(`the moonflower at ${o.pos.x.toFixed(1)}, ${o.pos.z.toFixed(1)} does not open`); }
        } else if (what === 'beam') {
          parts.forEach((c, n) => {
            const to = parts[n + 1]?.pos ?? p.chest.pos, far = Math.hypot(to.x - c.pos.x, to.z - c.pos.z);
            for (let d = 0.8; d < far - 0.8; d += 0.2) { const x = c.pos.x + (to.x - c.pos.x) * d / far, z = c.pos.z + (to.z - c.pos.z) * d / far, b = L.BLOCKERS.find((q) => Math.hypot(q.x - x, q.z - z) < q.r); if (b) { say(`light from crystal ${n + 1} is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); break; } }
            for (let k = 0; k < 6 && c.left; k++) hit(c.pos, 1.3);
            if (c.left) say(`crystal ${n + 1} does not turn`);
          });
          run(3);
        } else if (what === 'whirl') { // first left behind, then run after for real, around whatever stands in the way
          const s = p.parts[0].pos, go = new THREE.Vector3();
          hero.place(s.x, s.z, 0); run(0.2); hero.place(MAPS[id].arrive.x, MAPS[id].arrive.z, 0); run(5);
          if (p.running || !p.chest.sealed) say('the whirlwind does not wait for a hero who falls behind');
          hero.place(s.x, s.z, 0);
          for (let i = 0; i < 20 * 60 && p.chest.sealed; i++) {
            t += 1 / 60; go.set(p.pos.x - hero.pos.x, 0, p.pos.z - hero.pos.z);
            if (go.length() < 0.8) go.set(0, 0, 0); else go.normalize();
            hero.update(1 / 60, t, go); fun.props.update(1 / 60, t, hero); fun.combat.update(1 / 60, t);
          }
        } else for (const o of parts) hit(o.pos, 1.3);
        if (!visit(p.chest)) say(`solving the ${what} does not open "${p.chest.spot.id}"`);
      }
    }
    await fun.travel(home);
    return wrong.join('; ');
  },
};
