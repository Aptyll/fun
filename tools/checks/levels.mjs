// Levels 1 to 30: what they ask for, what they give, and that nobody loses anything. Each check runs inside the page: see combat.mjs.
const wrap = (run) => `(() => { const { hero, fight, THREE } = fun, { forms } = hero, { keep } = forms; let saved = null;
  forms.keep = (all) => { saved = JSON.parse(JSON.stringify(all)); }; forms.fill(null);
  try { return (${run})({ hero, forms, fight, THREE, saved: () => saved }); } finally { forms.keep = keep; forms.fill(null); hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0); } })()`;

export default {
  'whoever had learned something before there were levels still has it': wrap(({ forms }) => {
    const had = [[0, 1], [120, 2], [300, 3], [560, 4], [1000, 5], [1450, 6], [2600, 7], [4200, 8], [6000, 9]];
    for (const [earned, level] of had) { forms.fill({ earned }); if (forms.level < level) return `${earned} experience gave level ${level} and now gives ${forms.level}`; }
  }),
  'levels end at 30, and by then every ability can have a form': wrap(({ forms }) => {
    forms.fill({ earned: 1e9 });
    if (forms.level !== 30 || forms.experience) return `It ended at level ${forms.level}`;
    if (forms.spare !== 6) return `It gave ${forms.spare} forms`;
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
  'choices from a newer version wait in the save': wrap(({ forms, saved }) => {
    forms.fill({ version: 1, earned: 6000, picked: { wave: 'fan', shield: 'wide' } });
    forms.learn(1);
    if (saved().picked.shield !== 'wide' || saved().picked.wave !== 'fan') return `Saved as ${JSON.stringify(saved())}`;
  }),
};
