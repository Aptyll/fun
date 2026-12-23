// Levels 1 to 30: what they ask for, what they give, and that nobody loses anything. Each check runs inside the page: see combat.mjs.
const wrap = (run) => `(() => { const { hero, fight, THREE } = fun, { forms } = hero, { keep } = forms; let saved = null;
  forms.keep = (all) => { saved = JSON.parse(JSON.stringify(all)); }; forms.fill(null);
  try { return (${run})({ hero, forms, fight, THREE, saved: () => saved }); } finally { forms.keep = keep; forms.fill(null); hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0); } })()`;

export default {
  'the first nine levels come where abilities and forms came before there were levels': wrap(({ forms }) => {
    const want = [[0, 1], [120, 2], [300, 3], [560, 4], [1000, 5], [1450, 6], [2600, 7], [4200, 8], [6000, 9]];
    for (const [earned, level] of want) { forms.fill({ earned }); if (forms.level !== level) return `${earned} experience gives level ${forms.level} instead of ${level}`; }
  }),
  'levels end at 30, and by then every ability can have both forms': wrap(({ forms }) => {
    forms.fill({ earned: 1e9 });
    if (forms.level !== 30 || forms.experience) return `It ended at level ${forms.level}`;
    if (forms.spare !== 6 || forms.seconds !== 6 || forms.points !== 15) return `It gave ${forms.spare} forms, ${forms.seconds} second forms and ${forms.points} ranks`;
    forms.learn(500);
    if (forms.level !== 30) return 'It went on after 30';
  }),
  'each level adds health and damage, once, and a new one makes whole': wrap(({ hero, forms }) => {
    const base = hero.stats.now.health, hit = hero.stats.now.damage;
    forms.fill({ earned: 119 });
    hero.health.current = 5;
    forms.learn(1);
    const one = hero.stats.now.health / base;
    if (Math.abs(one - 1.02) > 1e-6 || Math.abs(hero.stats.now.damage / hit - 1.02) > 1e-6) return `Level 2 gives ${one} times the health`;
    if (hero.health.ratio < 1) return 'A new level did not heal';
    forms.fill({ earned: 1e9 }); forms.fill({ earned: 1e9 });
    if (Math.abs(hero.stats.now.health / base - 1.58) > 1e-6) return `Level 30 gives ${hero.stats.now.health / base} times the health`;
    forms.fill(null);
    if (hero.stats.now.health !== base) return 'A new hero kept the strength of the old one';
  }),
  'an ability takes its second form only when levels allow it, and can let go of either': wrap(({ forms }) => {
    forms.fill({ earned: 6000 });
    forms.pick('fan'); forms.pick('homing');
    if (forms.has('fan') || !forms.has('homing')) return 'Before level 13 the other form should take the place of the first';
    forms.learn(1e9, 1e9);
    forms.pick('fan');
    if (!forms.has('fan') || !forms.has('homing') || forms.seconds !== 5) return 'The second form was not added';
    forms.pick('homing');
    if (forms.has('homing') || !forms.has('fan') || forms.seconds !== 6 || forms.spare !== 5) return 'Letting go of the first form took more than that';
    forms.pick('fan');
    if (forms.has('fan') || forms.spare !== 6) return 'The last form stayed';
  }),
  'ranks cannot be overspent, and make an ability stronger and sooner ready': wrap(({ hero, forms, fight, THREE }) => {
    if (forms.raise('whirl')) return 'A new hero could strengthen an ability';
    forms.fill({ earned: 1e9 });
    const wait = hero.lasts('whirl'), blows = [], dummy = { side: 'enemy', kind: 'dummy', pos: hero.pos.clone(), radius: 0.4, height: 1.6, surface: 'metal', weight: Infinity, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e6, current: 1e6 }) };
    fight.add(dummy);
    const lost = (kind, echo) => fight.strike(dummy, { from: hero, kind, damage: 100, echo, dir: new THREE.Vector3(0, 0, 1) }).lost;
    for (let i = 0; i < 5; i++) if (!forms.raise('whirl')) { fight.remove(dummy); return `Rank ${i + 1} was refused`; }
    const spin = lost('whirl'), leap = lost('leap'), gear = lost('whirl', true);
    fight.remove(dummy);
    if (forms.raise('whirl')) return 'A sixth rank was possible';
    if (forms.points !== 10) return `${forms.points} ranks were left`;
    if (Math.abs(spin / leap - 1.5) > 0.01 || gear !== leap) return `Five ranks gave ${spin}, no rank ${leap}, and what gear adds ${gear}`;
    if (!(hero.lasts('whirl') < wait * 0.85)) return 'The spin is not ready sooner';
    if (!forms.raise('whirl', -1) || forms.rank('whirl') !== 4 || forms.points !== 11) return 'A rank could not be taken back';
  }),
  'second forms and ranks are saved, and what a newer version added waits': wrap(({ forms, saved }) => {
    forms.fill({ version: 1, earned: 1e9, picked: { wave: 'fan', leap: 'twice' }, also: { wave: 'homing', shield: 'wide' }, ranks: { star: 3, shield: 2 } });
    forms.raise('star');
    const s = saved();
    if (s.also.wave !== 'homing' || s.also.shield !== 'wide' || s.ranks.star !== 4 || s.ranks.shield !== 2) return `Saved as ${JSON.stringify(s)}`;
    forms.fill(s);
    if (!forms.has('homing') || !forms.has('fan') || forms.rank('star') !== 4) return 'It did not come back';
    for (const bad of [{ also: 7, ranks: 'x' }, { earned: 1e9, picked: { wave: 'fan' }, also: { wave: 'fan', leap: 'hearth' }, ranks: { star: -2, wave: 1.5, leap: 99 } }]) forms.fill(bad);
    if (forms.seconds !== 6 || forms.rank('leap') !== 5 || forms.rank('star') || forms.rank('wave')) return 'Damaged parts were not left out';
  }),
  'both forms of every ability work together and come to an end': wrap(({ hero, forms, fight, THREE }) => {
    forms.fill({ earned: 1e9 });
    for (const a of forms.list) for (const f of a.forms) forms.pick(f.id);
    if (forms.list.some((a) => a.forms.some((f) => !forms.has(f.id)))) return 'Not every ability could take both forms';
    const still = new THREE.Vector3(), { spawn } = places.world.map, blows = {};
    const all = [[1.5, 0], [0, 2], [4.4, 0], [0, 6]].map(([x, z]) => ({ side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, surface: 'metal', weight: Infinity, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e6, current: 1e6 }) }));
    all.forEach((d) => fight.add(d));
    let now = '', t = 3000;
    fight.on('hit', (h) => { if (now && all.includes(h.target)) blows[now] = (blows[now] ?? 0) + 1; });
    let bad = '';
    for (const { move } of forms.list) {
      now = move;
      hero.place(spawn.x, spawn.z, 0);
      hero.act(move, 0, 4);
      for (let i = 0; i < 60 * 6; i++) hero.update(1 / 60, (t += 1 / 60), still);
      if (hero.doing) bad ||= `${move} never ended`;
      const n = blows[move] ?? 0;
      for (let i = 0; i < 60 * 3; i++) hero.update(1 / 60, (t += 1 / 60), still);
      if ((blows[move] ?? 0) !== n) bad ||= `${move} still struck after six seconds`;
    }
    now = '';
    all.forEach((d) => fight.remove(d));
    if (bad) return bad;
    if (!(blows.whirl >= 12)) return `The spin struck ${blows.whirl} times`; // three within wide reach, six turns
    if (!(blows.wave >= 2) || !(blows.star >= 2) || !(blows.leap >= 2)) return `It struck ${JSON.stringify(blows)}`;
  }),
};
