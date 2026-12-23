// Hidden places: each can be walked to from where the hero arrives, its floor holds the hero, the mouse can point at it, and its fight opens its chest.
export default {
  'hidden places can be reached, and their fight opens the chest': async () => {
    const { MAPS, layout: L } = places, { hero, THREE, enemies, fight } = fun, leave = async () => { await fun.travel(home); enemies.clear(); }; // the checks after this one expect nobody about
    const home = places.world.map.id, wrong = [], still = new THREE.Vector3();
    let t = 9000;
    for (const id of Object.keys(MAPS).filter((k) => MAPS[k].hidden?.length)) {
      await fun.travel(id);
      const S = 0.3, key = (i, k) => i * 10000 + k, free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
      const first = [Math.round(MAPS[id].arrive.x / S), Math.round(MAPS[id].arrive.z / S)], seen = new Set([key(...first)]), todo = [first];
      let near = MAPS[id].hidden.map(() => Infinity);
      while (todo.length) {
        const [i, k] = todo.pop();
        near = near.map((d, n) => Math.min(d, Math.hypot(i * S - MAPS[id].hidden[n].at[0], k * S - MAPS[id].hidden[n].at[1])));
        for (const n of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) {
          if (seen.has(key(...n)) || !free(n[0] * S, n[1] * S)) continue;
          if (Math.abs(L.heightAt(n[0] * S, n[1] * S) - L.heightAt(i * S, k * S)) > 0.45) { wrong.push(`${id}: a drop the hero could walk off at ${(n[0] * S).toFixed(1)}, ${(n[1] * S).toFixed(1)}`); if (wrong.length > 4) { await leave(); return wrong.join('; '); } }
          seen.add(key(...n)); todo.push(n);
        }
      }
      near.forEach((d, n) => { if (d > 1.5) wrong.push(`${id}: ${MAPS[id].hidden[n].id} cannot be reached on foot`); });
      for (const h of MAPS[id].hidden) {
        hero.place(h.at[0], h.at[1], 0);
        for (let i = 0; i < 60; i++) { t += 1 / 60; hero.update(1 / 60, t, still); }
        if (Math.abs(hero.pos.y - L.heightAt(...h.at)) > 0.3) wrong.push(`${h.id}: the hero stands at ${hero.pos.y.toFixed(1)}, not on its floor`);
      }
      for (const plan of (MAPS[id].encounters ?? []).filter((e) => e.opens)) {
        const chest = fun.props.chests.find((c) => c.spot.id === plan.opens);
        if (!chest?.sealed) { wrong.push(`${id}: the chest "${plan.opens}" is not sealed before its fight`); continue; }
        hero.place(...plan.at, 0);
        const full = hero.health.max;
        hero.health.resize(1e6); // this is about the chest, not about surviving
        for (let i = 0; i < 60 * 25 && chest.sealed; i++) {
          t += 1 / 60;
          hero.update(1 / 60, t, still); enemies.update(1 / 60, t);
          if (i % 30 === 0) for (const e of enemies.standing.filter((e) => e.hunting)) fight.strike(e, { from: hero, damage: 1e5, kind: 'slam', power: 1 });
        }
        hero.health.resize(full);
        hero.health.heal(full);
        if (chest.sealed) wrong.push(`${id}: beating the fight does not open "${plan.opens}"`);
      }
    }
    await leave();
    return wrong.join('; ');
  },
};
