// Rules of the ability forms. Same shape as combat.mjs: each check runs inside the page and leaves the hero plain again.
const form = (id) => `(${(id) => {
  const { hero, fight, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, blows = [];
  hero.forms.fill({ earned: 1e9 });
  if (id) hero.forms.take(hero.forms.list.find((a) => a.forms.some((f) => f.id === id)).role, id);
  hero.place(spawn.x, spawn.z, 0);
  const dummies = [];
  const dummy = (x, z, weight = 1) => {
    const d = { side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e5, current: 1e5 }), surface: 'metal', weight };
    fight.add(d); dummies.push(d);
    return d;
  };
  fight.on('hit', (h) => { if (dummies.includes(h.target)) blows.push(h); });
  let t = 200;
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) hero.update(1 / 60, (t += 1 / 60), still); };
  const end = () => { dummies.forEach((d) => fight.remove(d)); dummies.length = 0; hero.forms.fill(null); hero.place(spawn.x, spawn.z, spawn.heading); };
  return { hero, fight, dummy, run, end, blows };
}})(${JSON.stringify(id)})`;
/** Builds a check around the helper above, since a check may not reach outside itself. */
const rule = (id, body) => new Function(`const T = ${form(id)}; try { return (${body})(T); } finally { T.end(); }`);

export default {
  'a sweeping spin reaches further than a plain one': rule('sweep', ({ hero, dummy, run, blows }) => {
    const { x, z } = hero.pos; // a spin carries the hero forward, so the target stands to the side
    dummy(4.4, 0, Infinity);
    hero.act('whirl'); run(1.2);
    const wide = blows.length;
    hero.forms.back('around'); hero.place(x, z, 0); blows.length = 0;
    hero.act('whirl'); run(1.2);
    if (!wide || blows.length) return `At 4.4 m it struck ${wide} times, and a plain spin ${blows.length}`;
  }),
  'an unbroken spin strikes more often than a plain one, and ends': rule('unbroken', ({ hero, dummy, run, blows }) => {
    dummy(0, 1.5, Infinity);
    hero.act('whirl'); run(2.6);
    const long = blows.length;
    if (hero.doing) return `The hero was still busy after 2.6 s (${hero.doing})`;
    hero.forms.back('around'); hero.place(hero.pos.x, hero.pos.z, 0); blows.length = 0;
    hero.act('whirl'); run(2.6);
    if (blows.length !== 2 || long !== 6) return `A plain spin struck ${blows.length} times and an unbroken one ${long}, instead of 2 and 6`;
  }),
  'a second leap may follow the first, but not a third': rule('twice', ({ hero, fight, run }) => {
    let leaps = 0;
    fight.on('act', (a) => { if (a.move === 'leap') leaps++; });
    for (let i = 0; i < 4; i++) { hero.act('leap', 0, 2); run(1.2); }
    if (leaps !== 2) return `Four presses in five seconds gave ${leaps} leaps`;
    run(3);
    if (hero.ready('leap') === 1) return 'Two leaps left no wait behind them';
  }),
  'burning ground hurts for a while, then goes out': rule('hearth', ({ hero, dummy, run, blows }) => {
    dummy(0, 3, Infinity);
    hero.act('leap', 0, 3); run(2);
    const early = blows.length;
    run(3.5);
    const late = blows.length;
    run(2);
    if (early < 2 || late <= early) return `${early} blows after 2 s and ${late} after 5.5 s`;
    if (blows.length !== late) return 'The ground was still burning after 7.5 s';
  }),
  'three waves reach to the sides, and close up strike once': rule('fan', ({ hero, dummy, run, blows }) => {
    const side = dummy(Math.sin(0.38) * 7, Math.cos(0.38) * 7, Infinity), near = dummy(0, 1.6, Infinity);
    hero.act('wave', 0, 5); run(1.6);
    const n = blows.filter((b) => b.target === near).length;
    if (n !== 1) return `The one in front was struck ${n} times`;
    if (!blows.some((b) => b.target === side)) return 'The one to the side was missed';
  }),
  'a returning wave strikes twice and comes to an end': rule('homing', ({ hero, dummy, run, blows }) => {
    dummy(0, 5, Infinity);
    hero.act('wave', 0, 5); run(3);
    if (blows.length !== 2) return `It struck ${blows.length} times`;
  }),
  'a rolling charge strikes what it passes, once': rule('charge', ({ hero, dummy, run, blows }) => {
    dummy(0, 1.5);
    hero.act('roll', 0); run(1);
    if (blows.length !== 1) return `It struck ${blows.length} times`;
  }),
  'dodging a blow brings abilities back sooner, once a dodge': rule('escape', ({ hero, fight, run }) => {
    hero.act('leap', 0, 2); run(1.3);
    const before = hero.ready('leap');
    hero.act('roll', 0); run(0.1);
    for (let i = 0; i < 3; i++) fight.strike(hero, { from: null, damage: 5, kind: 'test' });
    const gained = (hero.ready('leap') - before) * 7;
    if (gained < 2.9 || gained > 3.3) return `Three blows dodged at once gave back ${gained.toFixed(1)} s`;
  }),
  'an ember guard catches a blow and answers it, then lets go': rule('', ({ hero, fight, dummy, run, blows }) => {
    const near = dummy(0, 2, Infinity), hit = () => fight.strike(hero, { from: near, damage: 5, kind: 'test' });
    hero.act('guard'); run(0.3);
    if (hit()) return 'The blow went through';
    run(0.1);
    if (blows.length !== 1 || blows[0].kind !== 'guard') return `Catching a blow struck back ${blows.length} times`;
    run(1);
    if (hero.doing) return 'The guard never ended';
    if (!hit()) return 'The hero stayed safe after the guard';
  }),
  'a guard that catches nothing strikes nobody': rule('', ({ hero, dummy, run, blows }) => {
    dummy(0, 2, Infinity);
    hero.act('guard'); run(1.5);
    if (blows.length) return `It struck ${blows.length} times`;
  }),
  'a warming guard mends, twice at most': rule('mend', ({ hero, fight, dummy, run }) => {
    const near = dummy(0, 2, Infinity), { health } = hero, before = health.current;
    health.current = health.max * 0.3;
    hero.act('guard'); run(0.1);
    for (let i = 0; i < 3; i++) { fight.strike(hero, { from: near, damage: 5, kind: 'test' }); run(0.2); }
    const gained = health.current / health.max - 0.3;
    health.current = before;
    if (gained < 0.23 || gained > 0.3) return `Three caught blows gave back ${(gained * 100).toFixed(0)}%`;
  }),
  'a walking guard lasts longer, and ends': rule('carry', ({ hero, run }) => {
    hero.act('guard'); run(1.8);
    if (!hero.safe) return 'It was over after 1.8 s';
    run(1.2);
    if (hero.safe || hero.doing) return 'It was not over after 3 s';
  }),
  'a falling star lands where it was called, once, after a moment': rule('', ({ hero, dummy, run, blows }) => {
    const there = dummy(0, 6, Infinity), here = dummy(1, 1, Infinity);
    hero.act('star', 0, 6); run(0.8);
    if (blows.length) return 'It struck before it landed';
    run(1.5);
    if (blows.filter((b) => b.target === there).length !== 1) return `The one it was called to was struck ${blows.length} times`;
    if (blows.some((b) => b.target === here)) return 'It also struck someone beside the hero';
  }),
  'a star shower strikes more than once and ends': rule('shower', ({ hero, dummy, run, blows }) => {
    for (let x = -2; x <= 2; x += 2) for (let z = 3; z <= 7; z += 2) dummy(x, z, Infinity);
    hero.act('star', 0, 5); run(3);
    const n = blows.length;
    run(2);
    if (n < 6 || blows.length !== n) return `${n} blows after 3 s and ${blows.length} after 5`;
  }),
  'a drawing star pulls toward its middle': rule('draw', ({ hero, dummy, run, blows }) => {
    dummy(2, 5); // stands still, as nothing moves it, but the push it was given can be read
    hero.act('star', 0, 5); run(1);
    if (!blows.length || blows.some((b) => b.shove.x >= 0)) return `${blows.length} tugs, sideways by ${blows.map((b) => b.shove.x.toFixed(1))}`;
  }),
  'the guard and the star are learned on the way, and shown until used once': () => {
    const { hero } = fun, { forms } = hero, { keep } = forms;
    try {
      forms.fill(null);
      if (forms.knows('guard') || forms.take('guard', 'mend') || hero.ready('star') !== 0) return 'A new hero already has them';
      hero.act('guard'); hero.update(1 / 60, 900, new fun.THREE.Vector3());
      if (hero.doing) return 'A new hero could use the guard';
      let saved;
      forms.keep = (all) => { saved = JSON.stringify(all); };
      forms.learn(600);
      if (forms.fresh !== 'guard' || forms.knows('star')) return 'The guard did not come first';
      forms.tried('guard'); forms.learn(600);
      if (forms.fresh !== 'star') return 'The star did not follow';
      forms.fill(JSON.parse(saved));
      if (forms.fresh !== 'star') return 'Loading forgot which was used';
    } finally { forms.keep = keep; forms.fill(null); hero.place(hero.pos.x, hero.pos.z, 0); }
  },
  'the key for ability forms opens the screen and closes it': () => {
    const { input, abilities } = fun, open = () => !!document.querySelector('[data-screen=abilities]:not([hidden])');
    input.press('forms', 'desktop');
    const shown = open();
    if (shown) input.press('forms', 'desktop');
    if (!shown) return 'Nothing opened';
    if (open()) { abilities.toggle(); return 'It stayed open'; }
  },
  'choices are earned, cannot be overspent, and survive a damaged save': () => {
    const { forms } = fun.hero;
    try {
      forms.fill(null);
      if (forms.take('ahead', 'fan')) return 'A form could be picked before any was earned';
      forms.learn(130);
      if (forms.sparks !== 1 || !forms.take('ahead', 'fan') || forms.take('dodge', 'charge')) return 'One choice did not give exactly one form';
      if (!forms.take('ahead', 'homing') || !forms.has('homing') || forms.has('fan')) return 'Changing between the two forms of one ability failed';
      let saved;
      forms.keep = (all) => { saved = JSON.stringify(all); };
      forms.learn(1);
      forms.fill(JSON.parse(saved));
      if (!forms.has('homing')) return 'The form was lost by saving and loading';
      for (const bad of ['x', 3, [], { earned: 'many', picked: 7 }, { earned: 130, picked: { wave: 'sword', roll: 'fan' } }]) forms.fill(bad);
      if (forms.sparks !== 1) return 'A damaged save gave the wrong number of choices';
    } finally { forms.keep = () => {}; forms.fill(null); }
  },
  'a spark lights the next step, in order and from its level on': () => {
    const F = fun.hero.forms.constructor, f = new F(fun.hero.forms.all), step = (id, p = 'around') => f.path(p).find((s) => s.id === id);
    f.fill({ earned: fun.climb.TOTAL[0] });
    if (f.sparks !== 1 || !f.waits('around') || f.path('guard').some((s) => s.state !== 'later')) return 'Level 2 did not open the first steps of known abilities only';
    if (f.take('around', 'mastery.both')) return 'The last step could be lit first';
    if (!f.take('around', 'sweep') || f.sparks !== 0 || step('shape').taken !== 'sweep') return 'The spark was not placed';
    if (step('shape', 'arrive').state !== 'spark' || f.take('arrive', 'twice')) return 'A choice was possible without a spark';
    if (!f.take('around', 'unbroken') || !f.has('unbroken') || f.has('sweep')) return 'Changing a choice was not free';
    if (!f.back('around') || f.has('unbroken') || f.sparks !== 1 || f.back('around')) return 'The spark did not come back once';
    f.fill({ earned: 1e9 });
    for (const s of f.path('around')) if (!f.take('around', s.options[0].id)) return `At level 30 the step ${s.id} did not light`;
    if (f.lit('around') !== f.path('around').length || f.sparks !== 22 - f.lit('around')) return 'Lighting a whole key counted wrong';
    if (!f.take('around', 'mastery.both') || !f.has('sweep') || !f.has('unbroken')) return 'Mastery did not bring both shapes';
  },
  'two abilities share a key and its sparks, and each keeps its own choices': () => {
    const F = fun.hero.forms.constructor, one = fun.hero.forms.all.filter((a, i, all) => all.findIndex((b) => b.role === a.role) === i), two = { move: 'other', role: 'around', name: 'Other', short: 'other', forms: [{ id: 'x1', name: 'x', does: '' }, { id: 'x2', name: 'y', does: '' }] }, f = new F([one[0], two, ...one.slice(1)]);
    f.fill({ earned: fun.climb.TOTAL[7] });
    if (f.knows('other') || f.put('other') || f.offered || f.list.length !== one.length) return 'The second ability came before level 10';
    f.take('around', 'sweep');
    f.learn(fun.climb.TOTAL[8] - fun.climb.TOTAL[7]);
    if (f.level !== 10 || f.offered?.move !== 'other' || f.known('around').length !== 2) return 'Level 10 did not offer it';
    const left = f.sparks;
    if (!f.put('other') || f.list[0].move !== 'other' || f.has('sweep')) return 'It did not take the key';
    const s = f.path('around')[0];
    if (s.state !== 'open' || !s.free || !f.take('around', 'x2') || f.sparks !== left) return 'Its first step asked for another spark';
    const saved = JSON.parse(JSON.stringify(f.save())), g = new F(f.all);
    g.fill(saved);
    if (g.list[0].move !== 'other' || !g.has('x2') || g.sparks !== left) return 'Loading lost it';
    if (!g.put('whirl') || !g.has('sweep') || g.has('x2')) return 'The first ability forgot its shape';
    const old = new F(one); // a version without the second ability
    old.fill(saved);
    if (old.list[0].move !== 'whirl' || !old.has('sweep') || old.save().keys.around !== 'other' || old.save().picked.other !== 'x2') return 'A version that does not know it lost it';
  },
  'a mastered ability can be used twice, then rests as long as ever': rule('sweep', ({ hero, fight, run }) => {
    let n = 0;
    fight.on('act', (a) => { if (a.move === 'whirl') n++; });
    const count = (seconds) => { n = 0; for (let i = 0; i < seconds * 5; i++) { hero.energy.fill(); hero.act('whirl'); run(0.2); } return n; };
    hero.forms.preview('around', 'mastery.twice');
    run(9);
    if (hero.stock('whirl') !== 2) return `It began with ${hero.stock('whirl')} uses`;
    const soon = count(3);
    if (soon !== 2) return `In three seconds it was used ${soon} times`;
    const long = count(12);
    if (long < 2 || long > 4) return `In the next twelve seconds it was used ${long} times`;
  }),
  'no two classes give the same id to different shapes, since saves and pictures go by it': () => {
    const names = {};
    for (const { name, abilities } of Object.values(fun.classes)) for (const { id, name: shape } of abilities.flatMap((a) => a.forms)) {
      names[id] ??= shape;
      if (names[id] !== shape) return `"${id}" is ${names[id]}, and for the ${name} it is ${shape}`;
    }
    return names.homefire && names.recall ? undefined : 'The list of shapes is empty or incomplete';
  },
  // Texts below are saves as earlier versions wrote them. Never edit one: add a new one when the format changes.
  'ability choices saved by earlier versions still load in full': () => {
    const { forms } = fun.hero;
    try {
      for (const text of [
        '{"earned":1500,"picked":{"whirl":"sweep","leap":"twice","roll":"escape"}}',
        '{"version":1,"earned":1500,"picked":{"whirl":"sweep","leap":"twice","roll":"escape"}}',
        '{"earned":100,"picked":{"whirl":"sweep","leap":"twice","roll":"escape"}}', // earned when choices opened sooner
        '{"version":1,"earned":1500,"picked":{"whirl":"sweep","leap":"twice","roll":"escape"},"tried":["guard"],"lit":{"around":["shape"],"arrive":["shape"],"dodge":["shape"]},"chosen":{},"keys":{},"heart":{}}',
      ]) {
        forms.fill(JSON.parse(text));
        if (!['sweep', 'twice', 'escape'].every((id) => forms.has(id))) return `${text} came back incomplete`;
      }
    } finally { forms.fill(null); }
  },
  'ability choices from a newer version wait until it is back': () => {
    const { forms } = fun.hero, { keep } = forms;
    try {
      let saved;
      forms.keep = (all) => { saved = all; };
      forms.fill({ version: 2, earned: 5000, picked: { whirl: 'sweep', wave: 'spiral', shield: 'wide' } });
      forms.learn(10);
      if (saved.picked.wave !== 'spiral' || saved.picked.shield !== 'wide' || saved.earned !== 5010) return `Saving dropped them: ${JSON.stringify(saved)}`;
      forms.take('ahead', 'fan');
      if (saved.picked.wave !== 'fan' || saved.picked.shield !== 'wide') return `A new choice did not take its place: ${JSON.stringify(saved)}`;
    } finally { forms.keep = keep; forms.fill(null); }
  },
};
