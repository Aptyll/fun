// Enemies and those who fight beside the hero. Each check runs inside the page: see combat.mjs for the rules it has to keep.
const beside = (run) => `(async () => {
  const { hero, enemies, fight, warnings, combat, THREE } = fun, { spawn, encounters } = places.world.map, Health = hero.health.constructor, plan = encounters.find((e) => e.waves[0].length > 1);
  const ally = (x, z, more) => ({ side: 'ally', kind: 'friend', pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), radius: 0.35, height: 1.8, weight: 1, surface: 'metal', health: new Health(1e6), down: false, company: true, ...more });
  let t = 700;
  const run = (s, each) => { for (let i = 0; i < s * 60; i++) { t += 1 / 60; fun.U.uTime.value = t; warnings.update(t); each?.(); enemies.update(1 / 60, t); } }, lost = (f) => f.health.max - f.health.current;
  const friends = [];
  const join = (f) => { friends.push(f); fight.add(f); return f; };
  hero.health.max = 1e6; hero.health.current = 1e6;
  await enemies.enter([plan]);
  hero.place(plan.at[0], plan.at[1], 0);
  try { return await (${run})({ ally, join, run, lost, plan, hero, enemies, fight, THREE }); } finally {
    for (const f of friends) fight.remove(f);
    enemies.company = 0; hero.health.max = hero.stats.now.health; hero.health.current = hero.health.max;
    await enemies.enter(encounters); hero.place(spawn.x, spawn.z, 0);
  }
})()`;

export default {
  'enemies turn on an ally who is closer, and never on one who fell': beside(({ ally, join, run, lost, plan, hero, enemies }) => {
    run(2);
    const f = join(ally(plan.at[0] + 1, plan.at[1]));
    hero.pos.x -= 12; // the hero draws them more than an ally does, so well away
    run(14);
    if (!lost(f)) return 'Nobody struck the ally in the middle of them';
    f.down = true; f.health.current = f.health.max;
    run(8);
    if (lost(f)) return 'A fallen ally was struck';
    if (enemies.standing.some((e) => e.target === f)) return 'Someone is still after a fallen ally';
  }),
  'side by side, the hero draws most of them': beside(({ ally, join, run, hero, enemies }) => {
    const f = join(ally(hero.pos.x + 1.2, hero.pos.z)), after = { hero: 0, ally: 0 };
    run(20, () => { for (const e of enemies.standing) if (e.hunting) after[e.target.side]++; });
    if (after.hero < after.ally * 1.2) return `For ${after.hero} moments they were after the hero, for ${after.ally} after the ally`;
  }),
  'a blow on the ground hurts everyone who stands in it': beside(({ ally, join, run, lost, hero }) => {
    const f = join(ally(hero.pos.x + 0.3, hero.pos.z + 0.3));
    run(14);
    if (!lost(f) || !lost(hero)) return `The hero lost ${lost(hero)}, someone at their elbow ${lost(f)}`;
  }),
  'an enemy can prefer someone, and turn on whoever strikes it': beside(({ ally, join, run, hero, enemies, fight }) => {
    const wagon = join(ally(hero.pos.x + 5, hero.pos.z, { kind: 'wagon', radius: 2, weight: Infinity }));
    for (const e of enemies.standing) e.taste = { likes: (p) => (p.kind === 'wagon' ? 6 : 1), grudge: 3 };
    run(5);
    const e = enemies.standing.find((e) => e.hunting);
    if (e.target !== wagon) return 'It did not go for what it prefers';
    e.health.max = e.health.current = 1e6;
    fight.strike(e, { from: hero, damage: 1, kind: 'test' });
    run(2.5);
    if (e.target !== hero) return 'It did not turn on the hero who struck it';
    run(8);
    if (e.target !== wagon) return 'It never went back to what it prefers';
  }),
  'with a party one more attacks at once, but no more go for the hero': beside(({ ally, join, run, hero, enemies }) => {
    for (const [x, z] of [[2, 0], [0, 2]]) join(ally(hero.pos.x + x, hero.pos.z + z));
    enemies.company = 2;
    let wrong = '';
    run(20, () => {
      const busy = enemies.standing.filter((e) => e.attacking), most = 1 + Math.floor(enemies.standing.filter((e) => e.hunting).length / fun.difficulty.crowd) + 1; // one more, since someone may have fallen after the turns were given
      if (busy.length > most + 1 || busy.filter((e) => e.target === hero).length > most) wrong = `${busy.length} attacked at once, ${busy.filter((e) => e.target === hero).length} of them the hero`;
    });
    if (wrong) return wrong;
  }),
  'a boss goes for a companion at most every third move, never for a passer-by, and its blows hurt both': async () => {
    const { boss, hero, fight, warnings, combat, THREE } = fun, Health = hero.health.constructor, { spawn } = places.world.map;
    await boss.load();
    const b = boss.now, still = new THREE.Vector3(), begin = b.begin;
    const f = { side: 'ally', kind: 'friend', company: true, pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: 0.35, height: 1.8, weight: 1, surface: 'metal', health: new Health(1e6), down: false, hurt() {} };
    let t = 5000, all = 0, his = 0;
    const run = (s, each) => { for (let i = 0; i < s * 60; i++) { t += 1 / 60; fun.U.uTime.value = t; hero.health.current = hero.health.max; hero.update(1 / 60, t, still); combat.update(1 / 60, t); warnings.update(t); boss.update(1 / 60, t); each?.(); } };
    b.begin = (m) => { all++; if (b.foe === f) his++; begin.call(b, m); };
    try {
      hero.place(b.pos.x + 5, b.pos.z + 1, 0);
      hero.stats.set('check', { add: { health: 1e5 } });
      run(8);
      f.pos.set(b.pos.x + 2, 0, b.pos.z - 3); fight.add(f);
      all = his = 0; run(90);
      if (!his || his > Math.ceil(all / 3)) return `${his} of ${all} moves were for the companion`;
      if (f.health.current === f.health.max) return 'No blow ever hurt the companion';
      f.company = false; run(6); his = 0; run(40);
      if (his) return `${his} moves were for someone outside the party`;
    } finally {
      b.begin = begin; fight.remove(f); hero.stats.set('check', {}); hero.place(spawn.x, spawn.z, 0);
      run(60);
    }
  },
};
