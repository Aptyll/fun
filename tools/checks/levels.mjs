// Levels 1 to 30: what they ask for, what they give, and that nobody loses anything. Each check runs inside the page: see combat.mjs.
const wrap = (run) => `(() => { const { hero, fight, THREE } = fun, { forms } = hero, { keep } = forms; let saved = null;
  forms.keep = (all) => { saved = JSON.parse(JSON.stringify(all)); }; forms.fill(null);
  try { return (${run})({ hero, forms, fight, THREE, saved: () => saved }); } finally { forms.keep = keep; forms.fill(null); hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0); } })()`;

export default {
  'whoever had learned something before there were levels still has it': wrap(({ forms }) => {
    const had = [[0, 1], [120, 2], [300, 3], [560, 4], [1000, 5], [1450, 6], [2600, 7], [4200, 8], [6000, 9]];
    for (const [earned, level] of had) { forms.fill({ earned }); if (forms.level < level) return `${earned} experience gave level ${level} and now gives ${forms.level}`; }
  }),
  'levels end at 30, and bring 22 sparks': wrap(({ forms }) => {
    forms.fill({ earned: 1e9 });
    if (forms.level !== 30 || forms.experience) return `It ended at level ${forms.level}`;
    if (forms.sparks !== 22) return `It gave ${forms.sparks} sparks`;
    forms.learn(500);
    if (forms.level !== 30) return 'It went on after 30';
  }),
  'each level adds health and damage, once, and a new one makes whole': wrap(({ hero, forms }) => {
    const base = hero.stats.now.health, hit = hero.stats.now.damage;
    forms.fill({ earned: 49 });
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
  'both shapes of every ability work together and come to an end': wrap(({ hero, forms, fight, THREE }) => {
    forms.fill({ earned: 1e9 });
    for (const a of forms.list) { forms.preview(a.role, a.forms[0].id); forms.preview(a.role, 'mastery.both'); }
    if (forms.list.some((a) => a.forms.some((f) => !forms.has(f.id)))) return 'Not every ability has both shapes when mastered';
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
