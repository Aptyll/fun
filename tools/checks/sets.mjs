// Item sets and reworking gear with embers. Same rules as combat.mjs, except that the first check leaves `withSet` on the page for the others.
export default {
  'pieces turn up on the map of their set, missing ones first': () => {
    /** Wears `n` pieces of a set (bonuses that cannot interfere), runs `run`, and puts everything back. */
    window.withSet = async (set, n, run) => {
      const { hero, loot } = fun, { gear } = loot, { spawn } = places.world.map, home = loot.loot.here, MAP = { round: 'autumn', watch: 'bellfrost', share: 'moonwater', crossing: 'reach', craft: 'glasswood' };
      loot.leave(); gear.reset(); hero.place(spawn.x, spawn.z, 0); hero.health.heal(1e6);
      try {
        loot.loot.here = MAP[set];
        const got = Array.from({ length: n }, () => loot.loot.drop(hero.pos, { piece: true }));
        loot.leave(); gear.reset();
        for (const i of got) { i.extra = [['reach', 0]]; gear.take(i); }
        return await run({ gear, got });
      } finally { loot.loot.here = home; loot.leave(); gear.reset(); hero.health.heal(1e6); hero.place(spawn.x, spawn.z, spawn.heading); }
    };
    const { loot, hero } = fun, bad = [];
    return (async () => {
      for (const set of ['round', 'watch', 'share', 'crossing', 'craft']) await withSet(set, 3, ({ gear, got }) => {
        if (got.some((i) => i.set !== set || i.power || i.rarity !== 'rare')) bad.push(`${set}: ${JSON.stringify(got)}`);
        if (Object.keys(gear.worn).length !== 3) bad.push(`${set}: three pieces filled ${Object.keys(gear.worn)}`);
        if (loot.sets.on !== set) bad.push(`${set}: the whole set does nothing`);
      });
      loot.leave(); loot.gear.reset();
      const first = loot.loot.drop(hero.pos);
      loot.leave(); loot.gear.reset();
      if (first.set || !first.power) bad.push('The very first find should still be a blade with a power');
      return bad[0];
    })();
  },
  'two pieces add their bonus, and taking one off removes it': () => withSet('share', 2, ({ gear }) => {
    const { stats } = fun.hero, share = () => stats.now.health / stats.with({ 'gear.sets': undefined }).health;
    if (share() < 1.09) return `Two pieces gave ${share()} times the health`;
    const [slot, one] = Object.entries(gear.worn)[0]; gear.worn = { [slot]: one }; gear.changed(); // which two pieces turned up is chance
    if (share() !== 1) return 'One piece kept the bonus';
  }),
  'each whole set does what its card says': async () => {
    const { hero, fight, loot, THREE } = fun, still = new THREE.Vector3(), Health = hero.health.constructor, wrong = [];
    let t = 400, crowd = [], blows = [], live = true;
    fight.on('hit', (h) => { if (live) blows.push(h); });
    const step = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) { t += 1 / 60; hero.update(1 / 60, t, still); loot.update(1 / 60, t, fun.camera); } };
    const dummy = (x, z) => { const f = { side: 'enemy', kind: 'dummy', noLoot: true, pos: new THREE.Vector3(hero.pos.x + x, hero.pos.y, hero.pos.z + z), radius: 0.4, height: 1.6, health: new Health(1e5), surface: 'metal', weight: Infinity }; crowd.push(f); fight.add(f); return f; };
    const hurt = (n = 20) => fight.strike(hero, { from: null, dir: new THREE.Vector3(1, 0, 0), damage: n, kind: 'test' });
    const scene = (set, crit, run) => withSet(set, 3, () => {
      blows = []; hero.stats.set('test', { add: { critChance: crit } });
      const bad = run();
      hero.stats.set('test'); crowd.forEach((f) => fight.remove(f)); crowd = [];
      if (bad) wrong.push(`${set}: ${bad}`);
    });
    await scene('round', -1, () => {
      const f = dummy(0, 1.4), share = (move) => Math.max(...blows.filter((h) => h.kind === move && h.target === f && !h.echo).map((h) => h.damage), 0);
      hero.act('whirl'); step(1.3); const plain = share('whirl');
      blows = []; hero.place(hero.pos.x, hero.pos.z, 0); step(10.5); hero.act('leap', 0, 1.4); step(1.6); hero.act('wave', 0); step(1.6); blows = []; hero.act('whirl'); step(1.3);
      const third = share('whirl');
      if (!(third / plain > 1.6)) return `the third ability struck ${third.toFixed(1)}, a plain one ${plain.toFixed(1)}`;
      step(5); blows = []; hero.act('whirl'); step(1.3);
      if (share('whirl') / plain > 1.4) return 'the next one was still stronger';
    });
    await scene('watch', -1, () => {
      const now = () => hero.stats.now.damage, before = now(), full = hero.health.current; hurt(); const alone = full - hero.health.current;
      dummy(1, 0); dummy(-1, 0); step(0.1); if (now() !== before) return 'two foes were enough';
      dummy(0, 2); step(0.1); if (!(now() > before * 1.25)) return `damage went from ${before} to ${now()}`;
      const was = hero.health.current; hurt(); if (!(was - hero.health.current < alone * 0.75)) return `a blow of ${alone} still took ${was - hero.health.current}`;
      crowd.forEach((f) => fight.remove(f)); step(1.2); if (now() !== before) return 'it stayed after the crowd was gone';
    });
    await scene('share', -1, () => {
      step(1); const max = hero.health.max; hero.health.heal(max); hero.health.heal(max); hurt(max * 0.6); const low = hero.health.current; step(5);
      const back = (hero.health.current - low) / max; if (back < 0.28 || back > 0.38) return `${(back * 100).toFixed(0)}% came back instead of 33%`;
    });
    await scene('crossing', -1, () => {
      let dodges = 0; const speed = hero.stats.now.attackSpeed; fight.on('act', ({ move }) => { if (live && move === 'roll') dodges++; });
      const wait = hero.stats.now.dodgeWait; hero.stats.set('slow', { add: { dodgeWait: 3 } });
      hero.act('roll', 0); step(0.75); hero.act('roll', Math.PI); step(0.4); const quick = hero.stats.now.attackSpeed; step(0.35); hero.act('roll', 0); step(0.4);
      hero.stats.set('slow');
      if (dodges !== 2) return `${dodges} dodges in a row, with a wait of ${wait}`;
      if (!(quick > speed * 1.2)) return 'the second dodge did not quicken the blows';
      step(4); if (hero.stats.now.attackSpeed !== speed) return 'the hero stayed quick';
    });
    await scene('craft', 1, () => {
      dummy(0, 1.4); const far = dummy(1.8, 2.2);
      hero.act('attack'); step(0.9); if (blows.some((h) => h.kind === 'craft')) return 'it went off without an ability';
      hero.act('whirl'); step(1.4); const set = blows.filter((h) => h.kind === 'craft');
      if (!set.some((h) => h.target === far) || !set.every((h) => h.echo)) return `the light struck ${set.length} foes`;
      if (new Set(set.map((h) => h.target)).size !== set.length) return 'a foe was struck twice at once';
    });
    live = false; loot.update(0, 0, fun.camera);
    return wrong.join('; ');
  },
  'a set piece survives saving, and one from a newer version waits': () => {
    const KEY = 'fun.save.gear', old = localStorage.getItem(KEY), Gear = fun.loot.gear.constructor, stats = { set() {} };
    const item = (id, set, kind = 'cloak') => ({ id, kind, rarity: 'rare', level: 2, roll: 0.5, extra: [['health', 0.4], ['haste', 0.2]], set, temper: 0 });
    try {
      // as written on 2026-12-23, when sets were new. Never edit it.
      localStorage.setItem(KEY, JSON.stringify({ version: 1, worn: { cloak: item('a', 'round') }, bag: [item('b', 'moonlit'), item('c', 'round', 'mail')], embers: 4, reach: 6 }));
      const g = new Gear(stats);
      if (g.worn.cloak?.set !== 'round' || g.reach !== 6) return `Read back as ${JSON.stringify(g.worn)}, highest level ${g.reach}`;
      if (g.bag.some((i) => i.set)) return 'A set this version does not know, or a place it does not name, was accepted';
      g.gain(1);
      const o = JSON.parse(localStorage.getItem(KEY));
      if (o.bag[0].unknown?.set !== 'moonlit') return 'The unknown set was forgotten';
      localStorage.setItem(KEY, JSON.stringify(o).replaceAll('moonlit', 'watch'));
      if (new Gear(stats).bag[0].set !== 'watch') return 'It did not come back with the version that knows it';
    } finally { if (old === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, old); }
  },
  'reworking changes just what was chosen, for the price shown, and never by chance': () => withBag(0, async ({ gear, root, button }) => {
    const later = () => new Promise((r) => setTimeout(r, 450)), item = gear.worn.cloak, slot = root.querySelectorAll('.worn .slot')[1], mail = gear.worn.mail.power;
    const press = () => slot.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), choices = () => [...root.querySelectorAll('.bench button')];
    slot.focus(); press();
    if (!choices().length || !choices().includes(document.activeElement)) return 'Rework did not open';
    const { roll, power, temper } = item, [was, good] = item.extra[0], n = choices().length;
    choices()[0].click();
    if (item.extra[0][0] !== was) return 'It worked without embers';
    gear.gain(12); await later();
    const say = root.querySelector('.card .says').textContent; choices()[0].click();
    const [now, same] = item.extra[0];
    if (now === was || same !== good || item.roll !== roll || item.power !== power || item.temper !== temper || gear.worn.mail.power !== mail) return `More or less changed than chosen: ${JSON.stringify(item)}`;
    if (gear.embers !== 0) return `${gear.embers} embers left of 12`;
    if (choices().length !== n) return `${choices().length} choices after, ${n} before`;
    if (!say.startsWith('Change to ')) return `The card said "${say}"`;
    gear.reach = item.level + 3; gear.gain(30);
    const lift = choices().find((b) => b.textContent.startsWith('Level '));
    if (gear.worn.cloak.extra.some(([s]) => ['health', 'armour'].includes(s)) !== !!lift) return 'Raising the level should be offered only when it helps';
    await later();
    if (lift) { lift.click(); if (item.level !== gear.reach || gear.embers !== 0) return `Raised to ${item.level} with ${gear.embers} embers left of 30`; }
    root.querySelector('[data-back]').click();
    if (root.classList.contains('making') || root.hidden) return 'Back did not return to the bag first';
    if (button('Done')) return 'The bag did not come back';
  }),
};
