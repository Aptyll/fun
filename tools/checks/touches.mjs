// What abilities leave on enemies (touches) and what other abilities set off (follow-ups). Same shape as abilities.mjs: each check gets a hero with a choice of its own.
const setup = () => {
  const { hero, fight, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, blows = [], dummies = [], was = hero.touches.chosen;
  hero.forms.fill({ earned: 1e9 });
  hero.stats.set('test', { add: { critChance: -1 } });
  hero.place(spawn.x, spawn.z, 0);
  const dummy = (x, z, weight = 1) => {
    const d = { side: 'enemy', kind: 'dummy', noLoot: true, pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: new hero.health.constructor(1e5), surface: 'metal', weight };
    fight.add(d); dummies.push(d);
    return d;
  };
  fight.on('hit', (h) => { if (dummies.includes(h.target)) blows.push(h); });
  let t = 900;
  const T = {
    hero, fight, dummy, way: (x, z) => new THREE.Vector3(x, 0, z), blows, on: (f) => hero.touches.on(f),
    /** choose({ whirl: ['alight', 'break'], heart: ['rhythm'] }): what the spin leaves, what it sets off, and the Heart. */
    choose: (all) => { hero.touches.chosen = { touch: (m) => all[m]?.[0] && `touch.${all[m][0]}`, follow: (m) => all[m]?.[1] && `follow.${all[m][1]}`, has: (id) => !!all.heart?.includes(id.slice(6)) }; },
    run: (seconds, way = still) => { for (let i = 0; i < Math.round(seconds * 60); i++) hero.update(1 / 60, (t += 1 / 60), way); },
    count: (kind, f) => blows.filter((b) => b.kind === kind && (!f || b.target === f)).length,
    /** Someone strikes the hero. */
    hurt: (damage, power = 1) => fight.strike(hero, { from: null, dir: new THREE.Vector3(0, 0, 1), damage, power, kind: 'test' }),
    strike: (f, kind, more) => fight.strike(f, { from: hero, kind, damage: 1, ...more }),
    end: () => { dummies.forEach((d) => fight.remove(d)); hero.touches.chosen = was; hero.stats.set('test'); hero.forms.fill(null); hero.health.heal(1e6); hero.place(spawn.x, spawn.z, spawn.heading); },
  };
  return T;
};
/** Builds a check around the helper above, since a check may not reach outside itself. */
export const rule = (body) => new Function(`const T = (${setup})(); try { return (${body})(T); } finally { T.end(); }`);

export default {
  'what the player lit is what an ability leaves': () => {
    const { forms, touches } = fun.hero;
    try {
      forms.fill({ earned: 1e9, picked: { whirl: 'sweep' }, lit: { around: ['shape', 'touch'], arrive: ['shape'] }, chosen: { whirl: { touch: 'touch.alight' }, leap: { touch: 'touch.held' } } });
      const got = touches.chosen.touch('whirl'), dark = touches.chosen.touch('leap');
      if (got !== 'touch.alight' || dark) return `The spin leaves ${got}, and a leap without that spark ${dark}`;
    } finally { forms.fill(null); }
  },
  'a passive works while the Heart holds its spark': () => {
    const { forms, touches } = fun.hero;
    try {
      forms.fill({ earned: 1e9, picked: {}, lit: { heart: ['heart1'] }, heart: { heart1: 'heart.rhythm', heart2: 'heart.rooted' } });
      const lit = touches.chosen.has('heart.rhythm'), dark = touches.chosen.has('heart.rooted');
      if (!lit || dark) return `The lit passive works: ${lit}, the one without a spark: ${dark}`;
    } finally { forms.fill(null); }
  },
  'an ability sets its enemies alight, and the fire goes out': rule(({ hero, dummy, choose, run, on, count }) => {
    const f = dummy(1.5, 0, Infinity);
    choose({ whirl: ['alight'] });
    hero.act('whirl'); run(1.2);
    if (on(f) !== 'alight') return `After a spin the enemy was ${on(f)}`;
    run(5);
    const n = count('alight', f);
    if (n < 3 || n > 5) return `It burned ${n} times`;
    if (on(f)) return 'It still burned after six seconds';
    run(2);
    if (count('alight', f) !== n) return 'The fire went on after it had gone out';
  }),
  'a follow-up needs another ability, and uses the touch up': rule(({ hero, dummy, choose, run, on, count }) => {
    const f = dummy(1.5, 0, Infinity), side = dummy(3.9, 0, Infinity); // the spin alone does not reach the second one
    choose({ whirl: ['alight', 'burst'], leap: [undefined, 'burst'] });
    hero.act('whirl'); run(5);
    hero.act('whirl'); run(1);
    if (count('burst')) return 'A spin answered its own touch';
    hero.act('leap', Math.PI / 2, 1.5); run(1.2);
    if (count('burst', f) !== 1 || count('burst', side) !== 1) return `The burst struck ${count('burst', f)} and ${count('burst', side)} times`;
    if (on(f)) return 'The touch was still there';
  }),
  'an answer comes before the new touch, and gives back energy once': rule(({ hero, fight, dummy, choose, run, on, count, strike }) => {
    const three = [dummy(1, 0), dummy(-1, 0), dummy(0, 1.2)];
    choose({ whirl: ['marked'], wave: ['alight', 'quicken'], leap: [] });
    hero.act('leap', Math.PI, 2); run(1.5);
    for (const f of three) strike(f, 'whirl');
    if (three.some((f) => on(f) !== 'marked')) return 'Not everyone was marked';
    hero.act('wave', 0); run(1 / 60);
    const wait = hero.waits('leap'), had = (hero.energy.current = 50);
    for (const f of three) strike(f, 'wave');
    const sooner = wait - hero.waits('leap'), back = hero.energy.current - had, own = hero.energy.cost('wave');
    if (Math.abs(sooner - 1.5) > 0.01) return `Three answers brought the leap back ${sooner.toFixed(2)} s sooner`;
    if (Math.abs(back - own * 0.4) > 0.01) return `${back} energy came back`;
    if (three.some((f) => on(f) !== 'alight')) return 'The new touch did not take the place of the old one';
  }),
  'nobody feels the bursts of one ability twice': rule(({ dummy, choose, run, count, strike, hero }) => {
    const crowd = [0, 1, 2, 3, 4].map((i) => dummy(3 + i * 0.4, 0, Infinity));
    choose({ whirl: ['alight'], leap: [undefined, 'burst'] });
    for (const f of crowd) strike(f, 'whirl');
    for (const f of crowd) strike(f, 'leap');
    run(0.1);
    if (count('burst') !== crowd.length) return `Five enemies felt ${count('burst')} bursts`;
  }),
  'a hold stops, then slows, then lets go, and frost keeps its own': rule(({ dummy, choose, run, strike }) => {
    const small = dummy(3, 0), boss = dummy(-3, 0, Infinity);
    choose({ whirl: ['held'], leap: [undefined, 'break'] });
    for (const f of [small, boss]) strike(f, 'whirl');
    if (small.slowed !== 1) return `A small one was slowed by ${small.slowed}`;
    if (!(boss.slowed > 0 && boss.slowed < 0.5)) return `Something immovable was slowed by ${boss.slowed}`;
    run(2);
    if (!(small.slowed > 0 && small.slowed < 1)) return `After two seconds it was slowed by ${small.slowed}`;
    run(2.5);
    if (small.slowed || boss.slowed) return 'It never came free';
  }),
  'breaking a hold throws back, and sets free': rule(({ dummy, choose, run, count, strike, blows }) => {
    const f = dummy(3, 0);
    choose({ whirl: ['held'], leap: [undefined, 'break'] });
    strike(f, 'whirl'); strike(f, 'leap'); run(0.1);
    const blow = blows.find((b) => b.kind === 'break');
    if (!blow || blow.shove.length() < 8) return `It was thrown at ${blow?.shove.length()} m/s`;
    if (f.slowed) return 'It was still held';
  }),
  'plain attacks on someone marked bring more energy, once a blow': rule(({ hero, fight, dummy, choose, strike }) => {
    const a = dummy(1, 0), b = dummy(-1, 0);
    choose({ whirl: ['marked'] });
    const swing = () => { fight.tell('act', { hero, move: 'slash' }); hero.energy.spend('slash'); hero.energy.current = 20; strike(a, 'slash'); strike(b, 'slash'); return hero.energy.current - 20; };
    const plain = swing();
    strike(a, 'whirl'); strike(b, 'whirl');
    const marked = swing();
    if (Math.abs(marked - plain - 5) > 0.01) return `A plain blow brought ${plain}, one on two marked enemies ${marked}`;
  }),
  'an echo leaves nothing, and only a blow gives a sleeper away': rule(({ hero, dummy, choose, on, strike, run }) => {
    const f = dummy(1, 0), sleeper = Object.assign(dummy(0, 1.2), { asleep: true });
    choose({ leap: ['alight'], roll: ['marked'] });
    strike(f, 'leap', { echo: true });
    if (on(f)) return 'An echo left a touch';
    hero.act('roll', 0); run(0.6);
    if (on(sleeper)) return 'Dodging past gave a sleeper away';
    strike(sleeper, 'leap');
    if (on(sleeper) !== 'alight') return `A blow that woke a sleeper left ${on(sleeper)}`;
  }),
  'the guard touches whoever strikes at it, and the dodge whoever it passes': rule(({ hero, fight, dummy, choose, run, on }) => {
    const far = dummy(0, 9), near = dummy(0, 1.2);
    choose({ guard: ['held'], roll: ['marked'] });
    hero.act('guard'); run(0.3);
    fight.strike(hero, { from: far, damage: 5, kind: 'test' }); run(0.1);
    if (on(far) !== 'held') return `Someone far away struck at the guard and was ${on(far)}`;
    run(1.5);
    hero.act('roll', 0); run(0.6);
    if (on(near) !== 'marked') return `Someone the dodge passed was ${on(near)}`;
  }),
  'travel and death leave no touch behind': rule(({ hero, dummy, choose, on, strike }) => {
    const f = dummy(1, 0), g = dummy(2, 0);
    choose({ whirl: ['held'] });
    strike(f, 'whirl'); strike(g, 'whirl');
    g.health.current = 0.5; strike(g, 'slash');
    if (on(g)) return 'A beaten enemy kept its touch';
    hero.place(hero.pos.x, hero.pos.z, 0);
    if (on(f) || f.slowed) return 'Travel left a touch behind';
  }),
};
