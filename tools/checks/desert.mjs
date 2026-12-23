// Rules of the Dunedelver and the Galewing. See combat.mjs for how a check works.
const visit = (kind) => `(async () => {
  const { hero, fight, enemies, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id;
  await travel('reach');
  const { x, z } = places.world.map.encounters.flatMap((e) => e.waves[0].length === 1 ? e.waves[0] : []).find((s) => s.kind === '${kind}'), foe = enemies.all.find((e) => e.kind === '${kind}' && Math.hypot(e.pos.x - x, e.pos.z - z) < 1);
  for (const e of [...enemies.all]) if (e !== foe) fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
  let t = 100;
  const seen = new Set(), run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); if (until?.()) return true; } return false; };
  fight.on('hit', (h) => { if (h.target === hero && h.from === foe) seen.add(h.kind); });
  hero.stats.set('check', { add: { armour: 900 } }); // one blow here fells a hero without gear
  hero.place(x + 3.5, z + 1, 0);
  let wrong;
  WHAT
  foe.state === 'gone' || fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
  hero.stats.set('check');
  await travel(start);
  hero.health.current = hero.health.max;
  return wrong;
})()`;
const check = (kind, what) => visit(kind).replace('WHAT', what);

export default {
  'a Dunedelver is well covered under the sand, and open once it is up': check('dunedelver', `
    let under, up;
    if (!run(6, () => foe.state === 'tunnel')) wrong = 'It never went under';
    else if (!(under = fight.strike(foe, { from: hero, damage: 10, power: 0.1, kind: 'test' })?.lost)) wrong = 'A blow missed it under the sand';
    else if (!run(12, () => foe.state === 'shake')) wrong = 'It never came up';
    else if (!seen.has('burst')) wrong = 'It came up under a hero who stood still and did not hurt them';
    else if (!((up = fight.strike(foe, { from: hero, damage: 10, power: 0.1, kind: 'test' })?.lost) > under * 3)) wrong = 'A blow of 10 did ' + under + ' under the sand and ' + up + ' once it was up, so there was no reason to wait';
    else { run(6, () => foe.state === 'tunnel'); foe.calm(); run(15, () => foe.asleep); if (!foe.asleep || !fight.fighters.has(foe)) wrong = 'After giving up it did not come home where it can be struck'; }`),
  'a Dunedelver struck hard while the ground trembles is thrown out and does not burst': check('dunedelver', `
    const slam = () => fight.strike(foe, { from: hero, damage: 1, power: 1.7, kind: 'test' });
    if (!run(12, () => foe.state === 'tunnel')) wrong = 'It never went under';
    else {
      slam();
      if (foe.reeling) wrong = 'One blow on the running mound threw it out';
      else if (!run(12, () => foe.state === 'tremble')) wrong = 'The ground never trembled';
      else {
        for (let i = 0; i < 3 && !foe.reeling; i++) slam();
        const burst = seen.size;
        if (!foe.reeling || foe.hidden) wrong = 'Heavy blows on the trembling ground did not throw it out';
        else if (run(1.2, () => seen.size > burst)) wrong = 'It hurt the hero although it had been thrown out';
        else if (foe.pos.y < -5 || foe.hidden) wrong = 'It slipped back under at once';
      }
    }`),
  'before the last wave of the last fight there is a quiet moment that gives back health': async () => {
    const { hero, fight, enemies, travel, THREE } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    await travel('reach');
    const plan = places.world.map.encounters.find((e) => e.breath), f = enemies.fights.find((x) => x.plan === plan), before = plan.waves.length - 2;
    let t = 7000, wrong = '';
    const run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; enemies.update(1 / 60, t); if (until?.()) return true; } return false; };
    const beat = (w) => { for (const e of f.waves[w]) if (!e.health.dead) fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); };
    hero.stats.set('check', { add: { health: 5000 } });
    hero.place(plan.at[0], plan.at[1], 0);
    run(1, () => f.on);
    for (let w = 0; w <= before; w++) { run(2, () => f.wave === w); beat(w); }
    hero.health.current = hero.health.max * 0.3;
    const at = t;
    if (f.wave !== before) wrong = 'The waves did not follow each other: ' + f.wave;
    else if (!run(plan.breath + 1, () => f.wave > before)) wrong = 'The last wave never came';
    else if (t - at < plan.breath - 0.1) wrong = `The last wave came after ${(t - at).toFixed(1)} s, before the hero could breathe`;
    else if (hero.health.ratio < 0.5) wrong = 'The quiet moment gave back no health';
    beat(before + 1); run(1);
    hero.stats.set('check'); hero.health.current = hero.health.max;
    await travel(start);
    return wrong;
  },
  'enemies keep more of their wounds each time the hero falls in the same fight': async () => {
    const { hero, fight, enemies, travel, fall, THREE } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    await travel('reach');
    const plan = places.world.map.encounters.find((e) => e.breath), f = enemies.fights.find((x) => x.plan === plan), foe = f.waves[0][0], kept = [];
    let t = 8000;
    const run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; hero.update(1 / 60, t, still); fall?.update(1 / 60); enemies.update(1 / 60, t); if (until?.()) return true; } return false; };
    for (let n = 0; n < 3; n++) {
      hero.place(plan.at[0], plan.at[1], 0);
      if (!run(3, () => f.on && foe.hunting)) return 'The fight did not begin, try ' + n;
      foe.health.current = foe.health.max * 0.4;
      fight.strike(hero, { from: null, damage: 1e7, kind: 'test' });
      if (f.falls !== n + 1) return `The fight counted ${f.falls} falls after ${n + 1}`;
      if (!run(12, () => !hero.down && !hero.safe)) return 'The hero never got up again';
      hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0); // far from every fight
      kept.push(1 - foe.whole / foe.health.max); // what it will have mended to once it is home; far from the hero it stands still
      run(1);
    }
    hero.health.current = hero.health.max;
    await travel(start);
    return kept[0] > 0.25 && kept[0] < 0.35 && kept[1] > kept[0] + 0.1 && kept[2] > kept[1] + 0.1 ? '' : 'Wounds kept after three falls, of 60%: ' + kept.map((k) => Math.round(k * 100) + '%').join(', ');
  },
  'a Galewing opens with its swoop': check('galewing', `
    let first = '';
    if (!run(12, () => (first ||= foe.state === 'tuck' ? 'swoop' : foe.state === 'lift' ? 'gust' : ''))) wrong = 'It never attacked';
    else if (first !== 'swoop') wrong = 'It opened with a ' + first;`),
  'a Galewing swoops past a hero who stepped off its line': check('galewing', `
    if (!run(12, () => foe.state === 'swoop')) wrong = 'It never swooped';
    else {
      const { x, z } = foe.pos, way = foe.way;
      hero.place(x + way.x * 2.5 + way.z * 1.25, z + way.z * 2.5 - way.x * 1.25, 0);
      seen.clear();
      run(2, () => foe.state === 'rundown');
      if (seen.has('swoop')) wrong = 'It hit the hero 0.3 m outside the painted line';
    }`),
  'the paint of a warning lies on the ground, up and down the dunes too': async () => {
    const { hero, warnings, travel, THREE } = fun, start = places.world.map.id, wrong = [];
    await travel('reach');
    let t = 50, steepest = 0;
    for (const [x, z] of [[-20.6, -18.4], [-22, 5.6], [-35, 4], [-9.6, 5.8]]) for (let heading = 0; heading < 6; heading += 1) {
      hero.place(x, z, 0);
      const w = warnings.start({ shape: 'fan', radius: 4.6, arc: 0.5 }, new THREE.Vector3(x, hero.pos.y, z), heading, 1);
      warnings.update(t += 0.01);
      const [a, b, low, high, c, d, e] = w.lie;
      let bare = 0, all = 0;
      for (let r = 0.6; r <= 4.4; r += 0.6) for (const side of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const X = Math.sin(heading + side) * r, Z = Math.cos(heading + side) * r;
        if (places.layout.edgeDist(x + X, z + Z) < 0.8) continue;
        hero.place(x + X, z + Z, 0);
        const rise = hero.pos.y - w.at.y, over = rise - (a * X + b * Z + c * X * X + d * X * Z + e * Z * Z);
        steepest = Math.max(steepest, Math.abs(rise)); all++;
        if (over < low - 0.85 || over > high + 0.7) bare++;
      }
      if (bare > all * 0.25) wrong.push(`${bare} of ${all} places without paint at ${x}, ${z}, heading ${heading}`);
      if (high > 0.41) wrong.push(`At ${x}, ${z} the paint would climb ${high.toFixed(1)} m up whoever stands there`);
      w.cancel(); warnings.update(t += 1);
    }
    if (steepest < 1.2) wrong.push(`The steepest ground tried was only ${steepest.toFixed(1)} m high, so this proves nothing`);
    await travel(start);
    return wrong.slice(0, 5).join('\n          ');
  },
  'a Galewing gusts, swoops again, and then lies still long enough to strike': check('galewing', `
    if (!run(35, () => foe.state === 'rundown' && seen.has('gust'))) wrong = 'It never ran down after gusts, only met: ' + [...seen].join(', ');
    else if (!seen.has('swoop')) wrong = 'No swoop reached a hero who stood still';
    else { const from = t; run(5, () => foe.state !== 'rundown'); if (t - from < 1.5) wrong = 'It was up again after ' + (t - from).toFixed(1) + ' s'; }`),
};
