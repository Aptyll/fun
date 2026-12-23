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
  // walks wherever the guiding light points, like someone who does not know the map
  const follow = (what, at, reach = 2.2) => {
    const from = hero.pos.clone(), dir = new THREE.Vector3(), light = quests.sparks.guide;
    for (let i = 0, blind = 0; i < 45 * 30; i++) {
      if (Math.hypot(at.x - hero.pos.x, at.z - hero.pos.z) < reach) return;
      dir.set(light.position.x - hero.pos.x, 0, light.position.z - hero.pos.z);
      if (light.visible) blind = 0; else if (++blind > 240) throw new Error('No light leads to ' + what + ' from ' + hero.pos.x.toFixed(1) + ', ' + hero.pos.z.toFixed(1) + ', still ' + Math.hypot(at.x - hero.pos.x, at.z - hero.pos.z).toFixed(1) + ' m away');
      if (light.visible && dir.length() > 0.3) dir.normalize(); else dir.set(0, 0, 0);
      t += 1 / 30; hero.update(1 / 30, t, dir); quests.update(1 / 30, t); talk.update(1 / 30);
    }
    throw new Error('The light led from ' + from.x.toFixed(1) + ', ' + from.z.toFixed(1) + ' to ' + hero.pos.x.toFixed(1) + ', ' + hero.pos.z.toFixed(1) + ' and not to ' + what);
  };
  const task = (word) => talk.tasks.filter((k) => k.label().includes(word));
  speak();
  if (p.step !== 1) return 'Nobody gave the quest';
  if (quests.log.restored('${map}')) return 'The map counts as restored too early';
  const wrong = await (${play})({ p, wait, press, near, go, follow, task, hero, talk, quests });
  if (wrong) return wrong;
  follow('the one who asked', who, 3.6);
  const before = JSON.stringify(hero.stats.now);
  speak();
  if (p.step !== ${done} || !quests.log.restored('${map}')) return 'The quest did not finish: step ' + p.step;
  if (JSON.stringify(hero.stats.now) === before) return 'There was no reward';
  // their small talk moves on, and comes round again
  const said = [];
  while (talk.with) press();
  for (let i = 0; i < 9; i++) { press(); said.push(talk.lines[0]); while (talk.with) press(); }
  const round = said.indexOf(said[0], 1);
  if (round < 3 || said.some((s, i) => s !== said[i % round])) return 'Small talk after the quest does not go round: ' + said.join(' | ');
  // leave no trace for the checks that follow
  p.step = 0; p.found = []; quests.log.save(); hero.stats.set('quest:${id}'); hero.health.heal(1e6); talk.clear();
  await fun.travel(home);
})()`);

export default {
  'the bell quest can be finished': finish('bellfrost', 'bell', 4, ({ p, wait, near, follow, task }) => {
    const [bell] = task('Strike');
    if (!bell) return 'The bell does not ask to be struck';
    follow('the bell', bell.at, 3.6);
    near(bell.at, 2.0);
    for (let i = 0; i < 3; i++) { bell.run(); wait(1.4); }
    if (p.step !== 2) return 'Three blows did not free the bell';
    wait(30);
    if (p.step !== 2) return 'The lost found their way without the bell';
    for (let i = 0; i < 40 && p.step === 2; i++) { bell.run(); wait(3); }
    if (p.step !== 3) return 'Only ' + p.found.length + ' of the lost reached the bell';
  }),
  'the water quest can be finished': finish('moonwater', 'water', 3, ({ p, wait, press, follow, task, hero }) => {
    const gates = task('Turn the wheel');
    if (gates.length !== 3) return 'There are ' + gates.length + ' gates to open instead of 3';
    const nearest = () => task('Turn the wheel').map((g) => g.at).sort((a, b) => a.distanceTo(hero.pos) - b.distanceTo(hero.pos))[0], closest = { get x() { return nearest().x; }, get z() { return nearest().z; } };
    for (let n = 1; n <= 3; n++) { // whichever the light picks
      follow('a gate', closest, 2.0);
      press(); wait(3);
      if (p.found.length !== n) return 'Gate ' + n + ' did not open';
    }
    if (p.step !== 2) return 'Only ' + p.found.length + ' gates opened';
  }),
  'the ship quest can be finished': finish('reach', 'ship', 4, ({ p, wait, press, near, go, follow, task, hero }) => {
    for (const what of ['Lift the sail', 'Lift the fan']) {
      const [piece] = task(what);
      if (!piece) return 'Nothing offers "' + what + '"';
      go(-16, 2.4);
      follow('the ' + what.slice(9), piece.at, 2.0); press(); wait(0.2);
      if (task('Lift').length) return '"' + what + '" did nothing';
      hero.act('roll'); wait(0.8);
      if (!task(what).length) return 'A roll did not let go of it';
      near(piece.at); press(); follow('the launch', { x: -25.4, z: 7.6 }, 3.7); wait(0.3);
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
  'the glass quest can be finished': finish('glasswood', 'glass', 3, ({ p, wait, press, follow, task }) => {
    const glasses = task('Turn the glass');
    if (glasses.length !== 3) return 'There are ' + glasses.length + ' glasses instead of 3';
    for (const [i, g] of glasses.entries()) { follow('glass ' + (i + 1), g.at, 2.0); for (let n = 0; n < 3 && !p.found.includes(i); n++) { press(); wait(0.7); } if (!p.found.includes(i)) return 'Glass ' + (i + 1) + ' takes more than three turns'; }
    wait(1);
    if (p.step !== 2) return 'The light did not get through: ' + p.found;
  }),
};
