// A village wakes, on a copy of the first map with three houses put on it, so this tests the machinery and not one village. Same rules as in combat.mjs.
const sleeping = `
  const { MAPS } = places, home = places.world.map.id, homes = [{ id: 'near', x: -30, z: -6, r: 3 }, { id: 'east', x: -24, z: 2, r: 3 }, { id: 'far', x: -44, z: 6, r: 3, waits: 'somebody' }];
  MAPS.trial = { ...MAPS.autumn, village: { lamp: [-34, 4.6, 2], near: 2.4, first: 'near', homes, people: [] } };
  await fun.travel('trial');
  const v = places.world.village, back = async () => { delete MAPS.trial; await fun.travel(home); };
`;
const inVillage = (body) => new Function(`return (async () => { ${sleeping} let wrong; try { wrong = await (${body})(v, homes); } finally { await back(); } return wrong; })()`);

export default {
  'a village sleeps until its lamp is lit, then wakes by itself and once': inVillage(async (v, homes) => {
    const { U } = fun, told = [];
    v.on('lit', () => told.push('lit')); v.on('awake', () => told.push('awake'));
    if (v.lit || v.awake || homes.some((h) => v.wokenAt(h.x, h.z) > 0) || v.light.intensity > 0) return 'It was awake from the start';
    if (!(U.uAsleepSun.value.r < 0.6) || !(U.uMurk.value > 0.3)) return 'A sleeping village looks like any other place';
    for (let i = 0; i < 60; i++) v.update(0.1, i / 10);
    if (v.lit || told.length) return 'It woke although nobody lit the lamp';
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
  'windows that wait for somebody stay dark': inVillage(async (v, homes) => {
    v.settle();
    const [a, b] = fun.U.uShut.value;
    if (a.x !== homes[2].x || !(a.z > 0)) return 'The house of a missing person is lit';
    if (b.z > 0) return 'A house with nobody missing stays dark';
  }),
};
