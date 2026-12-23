// The quests of the four later maps, each from the first word to the reward. tools/quests.mjs plays them on foot and takes pictures.
const finish = (map, id, done, play) => new Function(`return (async () => {
  const { hero, quests, input, fight, THREE } = fun, still = new THREE.Vector3(), home = places.world.map.id, p = quests.log.of('${id}'), { talk } = quests;
  let t = 5000;
  p.step = 0; p.found = [];
  await fun.travel('${map}');
  await quests.everyone();
  for (const f of fight.fighters) if (f.side === 'enemy') fight.remove(f);
  const wait = (s, act) => { if (act) hero.act(act); for (let i = 0; i < s * 30; i++) { t += 1 / 30; hero.update(1 / 30, t, still); quests.update(1 / 30, t); talk.update(1 / 30); } };
  const press = () => { input.press('interact', 'desktop'); input.release('interact'); };
  const who = quests.errands[0].folk[0].pos, go = (x, z) => { hero.place(x, z, 0); wait(0.1); };
  const near = (o, away = 1.5) => { // beside something, on the first side with room
    const L = places.layout, k = Array.from({ length: 16 }, (_, i) => i * 0.3927).find((k) => { const x = o.x + Math.sin(k) * away, z = o.z + Math.cos(k) * away; return L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35); });
    if (k === undefined) throw new Error('No room to stand at ' + o.x.toFixed(1) + ', ' + o.z.toFixed(1));
    go(o.x + Math.sin(k) * away, o.z + Math.cos(k) * away);
  };
  const speak = () => { near(who, 1.8); for (let i = 0; i < 12; i++) { press(); if (!talk.with) return; } };
  const task = (word) => talk.tasks.filter((k) => k.label().includes(word));
  speak();
  if (p.step !== 1) return 'Nobody gave the quest';
  if (quests.log.restored('${map}')) return 'The map counts as restored too early';
  const wrong = await (${play})({ p, wait, press, near, go, task, hero, talk, quests });
  if (wrong) return wrong;
  const before = JSON.stringify(hero.stats.now);
  speak();
  if (p.step !== ${done} || !quests.log.restored('${map}')) return 'The quest did not finish: step ' + p.step;
  if (JSON.stringify(hero.stats.now) === before) return 'There was no reward';
  // leave no trace for the checks that follow
  p.step = 0; p.found = []; quests.log.save(); hero.stats.set('quest:${id}'); hero.health.heal(1e6); talk.clear();
  await fun.travel(home);
})()`);

export default {
  'the bell quest can be finished': finish('bellfrost', 'bell', 4, ({ p, wait, near, task }) => {
    const [bell] = task('Strike');
    if (!bell) return 'The bell does not ask to be struck';
    near(bell.at, 2.0);
    for (let i = 0; i < 3; i++) { bell.run(); wait(1.4); }
    if (p.step !== 2) return 'Three blows did not free the bell';
    wait(30);
    if (p.found.length) { if (p.step > 2) return 'The lost found their way without the bell'; }
    for (let i = 0; i < 40 && p.step === 2; i++) { bell.run(); wait(3); }
    if (p.step !== 3) return 'Only ' + p.found.length + ' of the lost reached the bell';
  }),
  'the water quest can be finished': finish('moonwater', 'water', 3, ({ p, wait, press, near, task }) => {
    const gates = task('Turn the wheel');
    if (gates.length !== 3) return 'There are ' + gates.length + ' gates to open instead of 3';
    near(gates[2].at); press(); wait(3);
    if (p.found.length) return 'The highest gate opened first';
    wait(3);
    for (const g of gates) { near(g.at); press(); wait(3); }
    if (p.step !== 2) return 'Only ' + p.found.length + ' gates opened';
  }),
  'the ship quest can be finished': finish('reach', 'ship', 4, ({ p, wait, press, near, go, task, hero }) => {
    for (const what of ['Lift the fan', 'Lift the sail']) {
      const [piece] = task(what);
      if (!piece) return 'Nothing offers "' + what + '"';
      near(piece.at); press(); wait(0.2);
      if (task('Lift').length) return '"' + what + '" did nothing';
      hero.act('roll'); wait(0.8);
      if (!task(what).length) return 'A roll did not let go of it';
      near(piece.at); press(); go(-23.4, 5.2); wait(0.3);
    }
    if (p.step !== 2) return 'The launch is not whole';
    const [bow] = task('Give your flame');
    if (!bow) return 'The launch does not ask for a flame';
    hero.health.heal(1e6);
    near(bow.at, 1.6); press(); wait(2);
    if (hero.health.dead || hero.health.ratio > 0.25) return 'The flame cost ' + (1 - hero.health.ratio);
    wait(20);
    if (p.step !== 3) return 'The launch did not come back';
  }),
  'the glass quest can be finished': finish('glasswood', 'glass', 3, ({ p, wait, press, near, task }) => {
    const glasses = task('Turn the glass');
    if (glasses.length !== 3) return 'There are ' + glasses.length + ' glasses instead of 3';
    for (const [i, g] of glasses.entries()) { near(g.at); for (let n = 0; n < 8 && !p.found.includes(i); n++) { press(); wait(0.7); } }
    wait(1);
    if (p.step !== 2) return 'The light did not get through: ' + p.found;
  }),
};
