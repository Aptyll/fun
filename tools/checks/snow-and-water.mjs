// Rules of the enemies in Bellfrost and Moonwater Gardens, tried out in the pillar plaza of the first map. See combat.mjs for how a check works.
/** The code (a string, because a check cannot see variables of this file) that puts one enemy of a kind near a standing hero and plays until the hero is hurt. */
const meet = (kind, blow, steps = 1) => `(async () => {
  const { hero, fight, enemies, warnings, U, THREE } = fun, { map } = places.world, still = new THREE.Vector3(), x = -34, z = 2, wrong = [];
  await enemies.enter([{ at: [x, z], wake: 9, waves: [[{ kind: '${kind}', x: x + 1, z: z - 4.4 }]] }]);
  hero.place(x, z, 0); hero.health.current = hero.health.max;
  let t = 200;
  const warned = [], start = warnings.start.bind(warnings), foe = enemies.all[0], hits = [];
  warnings.start = (...a) => { warned.push(t); return start(...a); };
  fight.on('hit', (h) => { if (h.target === hero && t > 199) hits.push({ kind: h.kind, wait: t - (warned.at(-${steps}) ?? t) }); });
  for (let i = 0; i < 1500 && !hits.some((h) => h.kind === '${blow}'); i++) {
    t += 1 / 60; U.uTime.value = t;
    warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t);
    if (![foe.pos.x, foe.pos.y, foe.pos.z].every(Number.isFinite)) { wrong.push('Its position stopped being a number'); break; }
  }
  const hit = hits.find((h) => h.kind === '${blow}');
  if (!hit) wrong.push('It stood by for 25 seconds without a ${blow}');
  else if (hit.wait < 0.3) wrong.push('The ${blow} landed ' + hit.wait.toFixed(2) + ' s after its warning');
  if ('${blow}' === 'tongue' && hit) {
    for (let i = 0; i < 24; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); }
    const now = Math.hypot(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z);
    if (now > 2.6) wrong.push('The tongue left the hero ' + now.toFixed(1) + ' m away');
  }
  delete warnings.start; warnings.clear(); t = 0;
  hero.place(map.spawn.x, map.spawn.z, map.spawn.heading); hero.health.current = hero.health.max;
  await enemies.enter(map.encounters);
  return wrong.join('; ');
})()`;

export default {
  'a Drumlin rolls into a hero who stands still': meet('drumlin', 'roll'),
  'a Drumlin rolls out of the snow first, even while it is being struck': async () => {
    const { hero, fight, enemies, warnings, U, THREE } = fun, { map } = places.world, still = new THREE.Vector3(), x = -34, z = 2;
    await enemies.enter([{ at: [x, z], wake: 9, waves: [[{ kind: 'drumlin', x: x + 1, z: z - 3 }]] }]);
    hero.place(x, z, 0);
    const [foe] = enemies.all, went = [];
    let t = 200;
    for (let i = 0; i < 300 && !went.includes('roll'); i++) {
      t += 1 / 60; U.uTime.value = t;
      warnings.update(t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t);
      if (i % 20 === 0) fight.strike(foe, { from: hero, damage: 0.01, kind: 'test', power: 1 });
      if (went.at(-1) !== foe.state) went.push(foe.state);
    }
    warnings.clear();
    hero.place(map.spawn.x, map.spawn.z, map.spawn.heading); hero.health.current = hero.health.max;
    await enemies.enter(map.encounters);
    if (!went.includes('roll')) return 'Struck three times a second it never rolled, only: ' + went.join(', ');
    if (went.includes('stagger') || went.includes('stalk')) return 'It unrolled before its first roll: ' + went.join(', ');
  },
  'a Floeguard swings at a hero who stands still': meet('floeguard', 'swing'),
  'a Padcroak pulls the hero close': meet('padcroak', 'tongue'),
  'a Nightbloom sends out rings': meet('nightbloom', 'ring', 2), // the band it rises from is painted first
  'shields and petals turn blows aside only while they cover': async () => {
    const { hero, fight, enemies, THREE } = fun, { map } = places.world, wrong = [];
    await enemies.enter([{ at: [-34, 2], wake: 1, waves: [[{ kind: 'floeguard', x: -36, z: 2 }, { kind: 'nightbloom', x: -32, z: 2 }]] }]);
    const [guard, bloom] = enemies.all, lost = (foe, way) => fight.strike(foe, { from: null, dir: way, damage: 10, kind: 'test' }).lost;
    guard.go('stalk'); bloom.go('stalk'); guard.heading = 0;
    const front = lost(guard, new THREE.Vector3(0, 0, -1)), behind = lost(guard, new THREE.Vector3(0, 0, 1)), shut = lost(bloom, new THREE.Vector3(0, 0, 1));
    guard.go('stuck'); bloom.go('bloom');
    const stuck = lost(guard, new THREE.Vector3(0, 0, -1)), open = lost(bloom, new THREE.Vector3(0, 0, 1));
    if (front > 2) wrong.push(`A blow on the shield took ${front} of 10`);
    if (behind < 9) wrong.push(`A blow from behind took only ${behind} of 10`);
    if (stuck < 9) wrong.push(`With its fist stuck it lost only ${stuck} of 10`);
    if (shut > 2 || open < 9) wrong.push(`The flower lost ${shut} shut and ${open} open`);
    hero.health.current = hero.health.max;
    await enemies.enter(map.encounters);
    return wrong.join('; ');
  },
};
