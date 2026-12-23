// The first quest, "Light the road", from the first word to the reward. tools/quest.mjs plays it on foot and takes pictures.
export default {
  'the road quest can be finished': () => {
    const { hero, quests, fight, input, world, THREE } = fun, p = quests.log.of('road'), { talk } = quests;
    let t = 100;
    const wait = (s) => { for (let i = 0; i < s * 30; i++) quests.update(1 / 30, (t += 1 / 30)); };
    const speak = () => { for (let i = 0; i < 12; i++) { input.press('interact', 'desktop'); input.release('interact'); if (!talk.with) return; } };
    if (world.map.id !== 'autumn') return 'This check needs to start on the first map';
    if (p.step !== 0 || p.found.length) return 'A new game does not start with the quest unasked';
    hero.place(-6, 3.6, 0);
    speak();
    if (p.step !== 1) return 'Barnaby did not give the quest';
    const foe = { side: 'enemy', kind: 'test', pos: new THREE.Vector3(), radius: 0.4, height: 1, health: new hero.health.constructor(10), surface: 'leaf', weight: 1 };
    for (const [i, [x, z]] of world.map.lamps.entries()) {
      hero.place(x + 0.9, z + 0.9, 0);
      if (i === 1) {
        foe.pos.set(x + 3, 0, z);
        fight.add(foe);
        wait(2);
        fight.remove(foe);
        if (p.found.length !== 1) return 'A lamp caught although an enemy stood beside it';
      }
      wait(2);
      if (p.found.length !== i + 1) return `Lamp ${i + 1} did not catch`;
    }
    const before = hero.health.max;
    hero.place(-6, 3.6, 0);
    speak();
    wait(2);
    if (p.step !== 2) return 'Barnaby did not finish the quest';
    if (hero.health.max !== before + 20) return `The reward changed health from ${before} to ${hero.health.max} instead of adding 20`;
    talk.clear();
  },
};
