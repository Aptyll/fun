// A village wakes, on a copy of the first map with three houses put on it, so this tests the machinery and not one village. Same rules as in combat.mjs.
const sleeping = `
  const { MAPS } = places, home = places.world.map.id, homes = [{ id: 'near', x: -30, z: -6, r: 3, mark: { shape: 'M0 0 H100 V100 H0 Z' } }, { id: 'east', x: -24, z: 2, r: 3 }, { id: 'far', x: -44, z: 6, r: 3, waits: 'somebody', mark: { shape: 'M0 0 H100 V100 H0 Z' } }];
  MAPS.trial = { ...MAPS.autumn, village: { lamp: [-34, 4.6, 2], near: 2.4, first: 'near', homes, people: [] } };
  await fun.travel('trial');
  const v = places.world.village, back = async () => { delete MAPS.trial; await fun.travel(home); };
`;
const inVillage = (body) => new Function(`return (async () => { ${sleeping} let wrong; try { wrong = await (${body})(v, homes); } finally { await back(); } return wrong; })()`);

export default {
  'a village sleeps until its lamp is lit, then wakes by itself and once': inVillage(async (v, homes) => {
    const { U } = fun, told = [];
    v.on('lit', () => told.push('lit')); v.on('awake', () => told.push('awake'));
    if (v.lit || v.awake || homes.some((h) => v.wokenAt(h.x, h.z) > 0) || fun.U.uLamp.value.w > 0) return 'It was awake from the start';
    if (!(U.uAsleepSun.value.r < 0.6) || !(U.uMurk.value > 0.3)) return 'A sleeping village looks like any other place';
    for (let i = 0; i < 60; i++) v.update(0.1, i / 10);
    if (v.lit || told.length) return 'It woke although nobody lit the lamp';
    const { sky } = places.world;
    if (sky.share('dusk') !== 1) return 'A sleeping village is not kept at dusk';
    v.relight();
    let last = v.radius, alone = false;
    for (let i = 0; i < v.cues.end * 30 + 60; i++) {
      v.update(1 / 30, i / 30);
      if (v.radius < last - 1e-6) return 'The light went back at ' + v.now.toFixed(1) + ' s';
      last = v.radius;
      if (U.uFirst.value.w > 0.99 && homes.slice(1).every((h) => v.wokenAt(h.x, h.z) === 0)) alone = true;
    }
    if (!alone) return 'No moment with only one lit window';
    if (told.join() !== 'lit,awake') return 'It told: ' + told.join();
    if (homes.some((h) => v.wokenAt(h.x, h.z) < 1)) return 'The light never came to a house';
    if (sky.keeps || sky.share('dusk') < 0.99) return 'It did not wake into the evening';
    sky.advance(150);
    if (!(sky.share('night') > 0.3)) return 'No night follows the evening';
    if (U.uMurk.value > 0) return 'Mist stayed in a woken village';
  }),
  'skipping, or jumping about in time, ends in the same village': inVillage(async (v) => {
    const { U } = fun, state = () => JSON.stringify([v.radius, U.uFront.value.toArray(), U.uFirst.value.toArray(), U.uMurk.value, v.power, v.doorAt(-30, -6)].flat().map((n) => Math.round(n * 1000)));
    v.at(v.cues.end + 30); const played = state();
    v.at(12); v.at(3); v.settle();
    if (state() !== played) return 'Skipped: ' + state() + ', played: ' + played;
    if (!v.awake) return 'A skipped village does not count as awake';
    let late = 0; v.on('awake', () => late++);
    if (late !== 1) return 'Whoever asks later is not told';
  }),
  'the lamp shines past houses, not through them, and draws a sign only for those who are home': inVillage(async (v, homes) => {
    v.settle();
    const { uLampMap: { value: map }, uLampRect: { value: r } } = fun.U, { data, width } = map.image;
    const at = (x, z, k) => data[(Math.floor((z - r.y) * r.z * width) * width + Math.floor((x - r.x) * r.z * width)) * 4 + k];
    const foot = (h) => { const d = Math.hypot(h.x + 34, h.z - 2), k = 1 + (h.r + 2.5) / d; return [-34 + (h.x + 34) * k, 2 + (h.z - 2) * k]; };
    if (!(at(-31, 2, 0) > 200)) return 'No light three metres from the lamp: ' + at(-31, 2, 0);
    let dark = 0; for (let i = 3; i < data.length; i += 4) if (data[i - 3] < 20) dark++;
    if (!(dark > data.length / 4 * 0.05)) return 'Nothing on the whole map throws a shadow';
    if (!(at(...foot(homes[0]), 1) > 120)) return 'No light under the sign of a home';
    if (at(...foot(homes[2]), 1) > 0) return 'The home of a missing person shows its sign';
  }),
  'after a scene the light goes on by itself, to the ends of the village': inVillage(async (v, homes) => {
    v.at(v.cues.catch + 1);
    const held = v.now; v.update(1, 0);
    if (v.now !== held) return 'Time ran on while a scene was leading';
    v.free();
    for (let i = 0; i < v.last + 5; i++) v.update(1, i);
    if (!v.awake || homes.some((h) => v.wokenAt(h.x, h.z) < 1)) return 'It stopped halfway';
  }),
  'the story lights it, and it is still awake after going away and coming back': inVillage(async (v, homes) => {
    const { quests: { log }, villages } = fun, was = structuredClone(log.all), windows = () => fun.U.uShut.value.filter((s) => s.z > 0).length;
    try {
      villages.lightVillage('elsewhere');
      if (v.now >= 0) return 'It woke when another land was lit';
      villages.lightVillage(v.map);
      if (v.now !== 0) return 'The lamp was lit and nothing began';
      if (windows() !== 1) return 'No window waits for the missing person';
      await fun.travel('trial');
      const again = places.world.village;
      if (again === v || !again.awake || again.radius < 100) return 'It slept again after a journey';
      villages.bringHome('somebody');
      if (windows() !== 0) return 'The window stays dark although its person is home';
      v.recall();
    } finally { log.all = was; log.save(); }
  }),
  'the waking is heard as it happens, and only then': inVillage(async (v, homes) => {
    const { sounds } = fun, play = sounds.play, heard = [], names = () => heard.map(([n]) => n.replace('wake.village.', '')).join();
    if (!sounds.has('wake.village.catch')) return 'The sounds of a waking village are not in the bank';
    sounds.play = function (name, o) { if (name.startsWith('wake.')) heard.push([name, v.now, o?.at]); return play.call(this, name, o); };
    try {
      v.relight();
      for (let i = 0; i < v.cues.end * 30 + 60; i++) v.update(1 / 30, i / 30);
      if (names() !== 'lift,catch,home,home') return 'Heard: ' + names(); // the third home waits for somebody, so it stays silent
      const [lift, caught, first] = heard.map(([, s]) => s);
      if (Math.abs(caught - v.cues.catch) > 0.1) return 'The lamp is seen at ' + v.cues.catch + ' and heard at ' + caught;
      if (!(caught - lift > 3)) return 'No room for silence before the lamp catches';
      if (Math.abs(first - v.cues.front[1][0]) > 0.1) return 'The first window is heard at ' + first;
      heard.length = 0;
      v.at(3); v.settle(); v.at(12); v.at(v.cues.end + 30);
      if (heard.length) return 'Heard after skipping: ' + names();
    } finally { sounds.play = play; }
  }),
  'windows that wait for somebody stay dark': inVillage(async (v, homes) => {
    v.settle();
    const [a, b] = fun.U.uShut.value;
    if (a.x !== homes[2].x || !(a.z > 0)) return 'The house of a missing person is lit';
    if (b.z > 0) return 'A house with nobody missing stays dark';
  }),
};
