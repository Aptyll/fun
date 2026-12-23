// Rules of the watchfire. Same shape as combat.mjs: each check runs inside the page and leaves the hero plain again.
const field = (id) => `(${(id) => {
  const { hero, fight, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, all = [], dummies = [];
  hero.forms.fill({ earned: 1e9 });
  hero.forms.put('watchfire');
  if (id) hero.forms.take('around', id);
  hero.place(spawn.x, spawn.z, 0);
  const dummy = (x, z) => {
    const d = { side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e5, current: 1e5 }), surface: 'metal', weight: Infinity };
    fight.add(d); dummies.push(d);
    return d;
  };
  fight.on('hit', (h) => { if (dummies.includes(h.target) && h.kind === 'watchfire') all.push(h); });
  let t = 200;
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) hero.update(1 / 60, (t += 1 / 60), still); };
  const blow = (d) => fight.strike(d, { from: hero, damage: 5, kind: 'slash' });
  const on = (d) => all.filter((h) => h.target === d).length;
  const end = () => { dummies.forEach((d) => fight.remove(d)); dummies.length = 0; hero.forms.fill(null); hero.place(spawn.x, spawn.z, spawn.heading); };
  return { hero, dummy, run, blow, on, end };
}})(${JSON.stringify(id)})`;
const rule = (id, body) => new Function(`const T = ${field(id)}; try { return (${body})(T); } finally { T.end(); }`);

export default {
  'a watchfire is heard when set down, at each answer, when it ends and when it comes home': new Function(`return (${(make) => {
    const { sounds } = fun, play = sounds.play, wrong = [];
    for (const [id, script, want] of [
      ['', ({ hero, dummy, run, blow }) => { const d = dummy(0, 3); hero.act('watchfire'); run(1); blow(d); run(0.5); blow(d); run(12); }, 'set,flare,flare,out'],
      ['homefire', ({ hero, run }) => { hero.act('watchfire'); run(3); hero.act('watchfire'); run(2); }, 'set,home'],
    ]) {
      const heard = [], T = make(id);
      sounds.play = function (name) { if (name.startsWith('watch.')) heard.push(name.slice(6)); };
      try { script(T); } finally { sounds.play = play; T.end(); }
      if (heard.join() !== want) wrong.push(`${id || 'plain'}: heard ${heard.join()}, not ${want}`);
    }
    return wrong.join('; ');
  } })((id) => id ? ${field('homefire')} : ${field('')});`),
  'a watchfire strikes as it is set down, and again when a blow lands near it': rule('', ({ hero, dummy, run, blow, on }) => {
    const near = dummy(0, 3), side = dummy(-2, 1), far = dummy(0, 9);
    hero.act('watchfire'); run(1);
    if (on(near) !== 1 || on(side) !== 1 || on(far)) return `Setting it down struck ${on(near)}, ${on(side)} and, far away, ${on(far)} times`;
    run(2);
    if (on(near) !== 1) return 'It struck without a blow of the hero';
    blow(far); run(0.2);
    if (on(near) !== 1) return 'A blow far away woke it';
    blow(near); run(0.2);
    if (on(near) !== 2 || on(side) !== 2 || on(far)) return `A blow near it struck ${on(near) - 1}, ${on(side) - 1} and ${on(far)} times`;
  }),
  'a watchfire does not wake itself, rests between strikes and burns out': rule('', ({ hero, dummy, run, blow, on }) => {
    const near = dummy(0, 3);
    hero.act('watchfire'); run(1);
    for (let i = 0; i < 60; i++) { blow(near); run(1 / 60); }
    const n = on(near) - 1;
    if (n < 3 || n > 4) return `Sixty blows in a second woke it ${n} times`;
    run(11);
    const before = on(near);
    blow(near); run(0.3);
    if (on(near) !== before) return 'It was still there after 13 s';
  }),
  'twin fires stand on both sides, and nobody between is struck twice as they are set down': rule('twin', ({ hero, dummy, run, blow, on }) => {
    const left = dummy(4, 0), right = dummy(-4, 0), middle = dummy(0, 1.6);
    hero.act('watchfire'); run(1);
    if (on(left) !== 1 || on(right) !== 1 || on(middle) !== 1) return `Left ${on(left)}, right ${on(right)}, middle ${on(middle)}`;
    blow(left); run(0.2);
    if (on(left) !== 2 || on(right) !== 1) return `A blow on the left was answered ${on(left) - 1} times on the left and ${on(right) - 1} on the right`;
  }),
  'a homeward fire strikes what is between, costs nothing, and comes once': rule('homefire', ({ hero, dummy, run, on }) => {
    hero.act('watchfire'); run(1);
    hero.pos.z -= 6;
    const between = dummy(0, -2.6), energy = (hero.energy.current = 10), waits = 8;
    const had = on(between);
    if (hero.ready('watchfire') !== 1 || !hero.affords('watchfire')) return 'The key does not show that it can be pressed again';
    hero.act('watchfire'); run(1);
    if (on(between) - had !== 1) return `It struck the one between ${on(between) - had} times`;
    if (hero.energy.current < energy) return 'Calling it back cost energy';
    if (hero.ready('watchfire') === 1 || hero.waits('watchfire') > waits - 1.5) return `Afterwards ${hero.waits('watchfire').toFixed(1)} s were left to wait`;
    hero.act('watchfire'); run(0.5);
    if (on(between) - had !== 1) return 'It came a second time';
  }),
};
