// Rules of the Dunedelver and the Galewing. See combat.mjs for how a check works.
const visit = (kind) => `(async () => {
  const { hero, fight, enemies, warnings, travel, THREE, U } = fun, still = new THREE.Vector3(), start = places.world.map.id;
  await travel('reach');
  const { x, z } = places.world.map.encounters.flatMap((e) => e.waves[0].length === 1 ? e.waves[0] : []).find((s) => s.kind === '${kind}'), foe = enemies.all.find((e) => e.kind === '${kind}' && Math.hypot(e.pos.x - x, e.pos.z - z) < 1);
  for (const e of [...enemies.all]) if (e !== foe) fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
  let t = 100;
  const seen = new Set(), run = (seconds, until) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); if (until?.()) return true; } return false; };
  fight.on('hit', (h) => { if (h.target === hero && h.from === foe) seen.add(h.kind); });
  hero.place(x + 3.5, z + 1, 0);
  let wrong;
  WHAT
  foe.state === 'gone' || fight.strike(foe, { from: null, damage: 1e6, kind: 'test' });
  await travel(start);
  hero.health.current = hero.health.max;
  return wrong;
})()`;
const check = (kind, what) => visit(kind).replace('WHAT', what);

export default {
  'a Dunedelver cannot be struck under the sand, and can once it is up': check('dunedelver', `
    if (!run(6, () => foe.state === 'tunnel')) wrong = 'It never went under';
    else if (fight.strike(foe, { from: hero, damage: 5, kind: 'test' })) wrong = 'A blow reached it under the sand';
    else if (!run(12, () => foe.state === 'shake')) wrong = 'It never came up';
    else if (!seen.has('burst')) wrong = 'It came up under a hero who stood still and did not hurt them';
    else if (!fight.strike(foe, { from: hero, damage: 5, kind: 'test' })) wrong = 'A blow missed it while it shook off the sand';
    else { run(6, () => foe.state === 'tunnel'); foe.calm(); run(15, () => foe.asleep); if (!foe.asleep || !fight.fighters.has(foe)) wrong = 'After giving up it did not come home where it can be struck'; }`),
  'a Galewing gusts, swoops, and then lies still long enough to strike': check('galewing', `
    if (!run(25, () => foe.state === 'rundown')) wrong = 'It never ran down';
    else if (!seen.has('gust') || !seen.has('swoop')) wrong = 'A hero who stood still only met: ' + ([...seen].join(', ') || 'nothing');
    else { const from = t; run(5, () => foe.state !== 'rundown'); if (t - from < 1.5) wrong = 'It was up again after ' + (t - from).toFixed(1) + ' s'; }`),
};
