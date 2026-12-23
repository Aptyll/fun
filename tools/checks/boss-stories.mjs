// The scenes around a boss's fight: whatever the player does, the fight must start and end as it would without them. tools/scene.mjs draws them.
/** Which maps have a boss with scenes, and where the hero comes close to it. */
const MEETINGS = { autumn: [-47.2, 9], reach: [-64.8, 0.2], moonwater: [-43.6, 15.8], glasswood: [-45.6, 0.4] };

const met = (map, [x, z]) => `(async () => {
  window.bossClock ??= 100;
  const { boss, hero, stage, THREE } = fun, none = new THREE.Vector3(), real = performance.now;
  let late = 0;
  window.bossScene = async (name, skipAt) => {
    const b = boss.now;
    void stage.play(b.scenes[name]());
    for (let t = 0, asked = false; stage.on && t < 60; t += 1 / 30) {
      const clock = window.bossClock += 1 / 30;
      hero.update(1 / 30, clock, stage.steer ?? none); fun.combat.update(1 / 30, clock); fun.warnings.update(clock); boss.update(1 / 30, clock); stage.update(1 / 30, clock);
      if (name === 'meet' && stage.on && b.fighting && b.state !== 'wake' && b.state !== 'ready') return \`It attacked during the scene (\${b.state})\`;
      if (skipAt === undefined || t < skipAt || asked) continue;
      asked = true; performance.now = () => real.call(performance) + late;
      for (late = 10000; late < 12000; late += 1000) dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      for (let i = 0; i < 40 && stage.on; i++) await new Promise((r) => setTimeout(r, 50));
      performance.now = real;
    }
    if (stage.on) return \`\${name} never ended\`;
    if (hero.staged) return \`The hero kept a pose of \${name}\`;
    if (fun.input.paused) return \`The controls stayed off after \${name}\`;
    return '';
  };
  if (places.world.map.id !== '${map}') await fun.travel('${map}');
  for (const at of [undefined, 3, 12]) { // a fresh boss each time
    boss.enter('${map}'); await boss.load();
    hero.health.heal(1000); hero.place(${x}, ${z}, -1.6);
    const why = await bossScene('meet', at), b = boss.now;
    if (why) return why;
    if (b.state !== 'wake' && b.state !== 'ready') return 'After the meeting it was ' + b.state;
    if (Math.hypot(hero.pos.x - b.pos.x, hero.pos.z - b.pos.z) < 5) return 'The fight began with the hero right in front of it';
  }
  return '';
})()`;

export default {
  ...Object.fromEntries(Object.entries(MEETINGS).map(([map, at]) => [`the boss of ${map} can be met with its scene watched or skipped`, met(map, at)])),
  'the scene of the Gatewarden\'s freeing ends well, and the rewards come after it, once': async () => {
    await fun.travel('autumn'); await fun.boss.load();
    const { boss, hero } = fun, b = boss.now;
    hero.health.heal(1000); hero.place(-49, 9, -1.6);
    b.s.perform = () => true; // as if its scene were starting
    b.soften();
    const early = fun.loot.loot.lying.length, why = await bossScene('free');
    b.s.perform = undefined;
    if (why) return why;
    for (let i = 0; i < 180; i++) { bossClock += 1 / 60; boss.update(1 / 60, bossClock); }
    const got = fun.loot.loot.lying.length - early;
    fun.loot.leave(); fun.loot.gear.reset();
    if (got !== 6) return `It gave ${got} rewards after the scene`;
    if (b.give) return 'It would give its rewards twice';
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  },
};
