// What a new player does first: win one fight, light the lamp beside it, and find the teleporter awake.
export default {
  'the first lamp lights once the first enemy is beaten': async () => {
    const { hero, quests, enemies, fight, world } = fun, p = quests.log.of('road');
    if (world.map.id !== 'autumn') return 'This check needs to start on the first map';
    if (p.found.length) return 'A lamp is already lit in a new game';
    await enemies.enter(world.map.encounters); // earlier checks move and beat them
    const [x, z] = world.map.lamps[0], first = world.map.encounters[0].waves.flat().map((s) => [...enemies.all].find((e) => Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < 0.5));
    if (first.some((e) => !e)) return 'The first fight is not where the map puts it';
    try {
      first.forEach((e) => e.pos.set(60, 0, 60)); // out of the way, as if beaten
      hero.place(x + 0.9, z - 0.9, 0);
      for (let i = 0; i < 90; i++) quests.update(1 / 30, 50 + i / 30);
      if (p.found[0] === 0) return '';
      return `It does not catch. Still within 7 m: ${fight.within('enemy', { x, y: 0, z }, 7.5).map((e) => `${e.kind} at ${e.pos.x.toFixed(1)}, ${e.pos.z.toFixed(1)}`).join('; ') || 'nobody'}`;
    } finally {
      p.found.length = 0;
      quests.log.save();
      enemies.clear(); // so nobody joins in the checks that follow
    }
  },
};
