// The first quest, "Light the road", from the first word to the reward. tools/quest.mjs plays it on foot and takes pictures.
export default {
  'the road quest can be finished': async () => {
    const { hero, quests, enemies, input, world } = fun, p = quests.log.of('road'), { talk } = quests;
    await quests.everyone();
    await enemies.enter(world.map.encounters); // checks before this one may have emptied the map
    let t = 100;
    const wait = (s) => { for (let i = 0; i < s * 30; i++) quests.update(1 / 30, (t += 1 / 30)); };
    const speak = () => { for (let i = 0; i < 12; i++) { input.press('interact', 'desktop'); input.release('interact'); if (!talk.with) return; } };
    if (world.map.id !== 'autumn') return 'This check needs to start on the first map';
    if (p.step !== 0 || p.found.length) return 'A new game does not start with the quest unasked';
    hero.place(-3.4, -0.4, 0);
    speak();
    if (p.step !== 1) return 'Barnaby did not give the quest';
    const [px, pz] = world.map.lamps[1];
    hero.place(px + 0.9, pz + 0.9, 0);
    wait(2);
    if (p.found.length) return 'A lamp caught although enemies hide beside it';
    enemies.clear();
    for (const [i, [x, z]] of world.map.lamps.entries()) {
      hero.place(x + 0.9, z + 0.9, 0);
      wait(2);
      if (p.found.length !== i + 1) return `Lamp ${i + 1} did not catch`;
    }
    const before = hero.health.max;
    hero.place(-3.4, -0.4, 0);
    speak();
    for (let i = 0; i < 12; i++) { input.press('interact', 'desktop'); input.release('interact'); wait(0.25); } // someone impatient
    if (p.step !== 2) return 'Barnaby did not finish the quest';
    if (hero.health.max !== before + 20) return `The reward changed health from ${before} to ${hero.health.max} instead of adding 20`;
    talk.clear();
  },
};
