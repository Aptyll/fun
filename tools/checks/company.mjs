// The people of the later maps: each one is there, has room around them to stand and talk without waking a fight, and says something that comes to an end.
export default {
  'someone can be met on every later map': async () => {
    const { quests, hero, input, scene } = fun, { MAPS, layout: L } = places, home = places.world.map.id, wrong = [];
    const free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
    for (const [map, name] of Object.entries({ bellfrost: 'Ansel', moonwater: 'Hester', reach: 'Tamsin', glasswood: 'Umber' })) {
      if (!MAPS[map]) { wrong.push(`there is no map ${map}`); continue; }
      await fun.travel(map);
      await quests.everyone();
      const folk = [];
      scene.traverse((o) => { if (o.userData.folk) folk.push(o); });
      const who = folk.find((o) => o.userData.folk === name), { talk } = quests;
      if (!who) { wrong.push(`${name} is not in ${map}`); continue; }
      const { x, z } = who.position;
      const spots = Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.3927) * 1.8, z + Math.sin(i * 0.3927) * 1.8]).filter(([a, b]) => free(a, b));
      if (spots.length < 6) { wrong.push(`only ${spots.length} of 16 spots around ${name} have room to stand`); continue; }
      const fight = (MAPS[map].encounters ?? []).find((e) => Math.hypot(e.at[0] - x, e.at[1] - z) < e.wake + 1.8);
      if (fight) { wrong.push(`talking to ${name} would wake the fight at ${fight.at.join(', ')}`); continue; }
      hero.place(...spots[0], 0);
      let said = 0;
      const long = new Set();
      do { input.press('interact', 'desktop'); input.release('interact'); for (const l of talk.lines) if (l.length > 140) long.add(l); } while (talk.with?.def.name === name && ++said < 20);
      for (const l of long) wrong.push(`${name} says ${l.length} letters at once, more than 140: "${l}"`);
      if (!said || said >= 20) wrong.push(said ? `${name} never stops talking` : `${name} does not answer`);
      talk.clear();
    }
    await fun.travel(home);
    return wrong.join('; ');
  },
};
