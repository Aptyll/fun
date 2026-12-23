// Finding, wearing and keeping gear. Same rules as combat.mjs: self-contained, and everything is put back afterwards.
export default {
  'walking over a find wears it, and better gear makes a stronger hero': () => {
    const { hero, loot, THREE } = fun, { gear } = loot, still = new THREE.Vector3(), { spawn } = places.world.map;
    gear.reset();
    hero.place(spawn.x, spawn.z, 0);
    const before = hero.stats.now.damage, item = loot.loot.drop({ x: spawn.x, z: spawn.z }, { rarity: 'magic', slot: 'blade', exact: true });
    for (let i = 0; i < 90; i++) { hero.update(1 / 60, 100 + i / 60, still); loot.update(1 / 60, 100 + i / 60); }
    const worn = gear.worn.blade, after = hero.stats.now.damage;
    gear.reset();
    if (worn !== item) return 'The blade was not picked up and worn';
    if (after <= before) return `Damage went from ${before} to ${after}`;
    if (hero.stats.now.damage !== before) return 'Starting over kept the bonus of the blade';
  },
  'a full bag melts plain finds and leaves good ones lying': () => {
    const { hero, loot, THREE } = fun, { gear } = loot, still = new THREE.Vector3(), { x, z } = hero.pos;
    gear.reset();
    const get = (rarity) => { const i = loot.loot.drop({ x, z }, { rarity, slot: 'cloak', exact: true }); return i; };
    while (gear.take(get('common')) !== 'full');
    loot.leave();
    const size = gear.bag.length;
    get('common'); const good = get('rare');
    for (let i = 0; i < 90; i++) { hero.update(1 / 60, 110 + i / 60, still); loot.update(1 / 60, 110 + i / 60); }
    const { embers } = gear, left = loot.loot.lying.map((l) => l.item);
    loot.leave(); gear.reset();
    if (gear.bag.length || size < 6) return `The bag held ${size}`;
    if (embers <= 0) return 'The plain find gave no embers';
    if (left.length !== 1 || left[0] !== good) return `${left.length} finds were left lying instead of the rare one`;
  },
  'strengthening stays with the place, so a new find never starts behind': () => {
    const { loot, hero } = fun, { gear } = loot;
    const item = (id, temper) => ({ id, kind: 'cloak', rarity: 'magic', level: 2, roll: 0.5, extra: [['health', 0.4]], temper });
    try {
      gear.reset(); gear.take(item('a', 0)); gear.take(item('b', 0)); gear.gain(12);
      gear.temper(gear.worn.cloak); gear.temper(gear.worn.cloak);
      if (gear.embers !== 0 || gear.bag[0].temper !== 2) return `After two steps ${gear.embers} embers were left and the find in the bag counted ${gear.bag[0].temper}`;
      const health = hero.stats.now.health;
      gear.wear(gear.bag[0]);
      if (Math.abs(hero.stats.now.health - health) > 0.01) return 'An equal cloak was weaker than the strengthened one';
      gear.melt(gear.bag[0]);
      if (gear.embers !== 3) return `Melting it gave ${gear.embers} embers instead of 3`;
    } finally { gear.reset(); }
  },
  'saved gear comes back, and damaged entries are dropped': () => {
    const { loot, hero } = fun, KEY = 'fun.save.gear', old = localStorage.getItem(KEY), Gear = loot.gear.constructor, stats = { set() {} };
    try {
      localStorage.removeItem(KEY);
      const a = new Gear(stats), made = (rarity, slot) => { const i = loot.loot.drop({ x: hero.pos.x, z: hero.pos.z }, { rarity, slot }); return i; };
      a.take(made('legendary', 'blade')); a.take(made('rare', 'mail')); a.take(made('magic', 'mail')); a.gain(9);
      const b = new Gear(stats);
      if (JSON.stringify([a.worn, a.bag, a.embers]) !== JSON.stringify([b.worn, b.bag, b.embers])) return 'What was read back differs from what was saved';
      const o = JSON.parse(localStorage.getItem(KEY));
      o.bag.push({ id: 'z', kind: 'constructor', rarity: 'rare', roll: 0.2, extra: [] }, 5, null); o.worn.cloak = o.worn.blade; o.embers = 'x';
      localStorage.setItem(KEY, JSON.stringify(o));
      const c = new Gear(stats);
      if (c.bag.length !== 1 || c.worn.cloak || !c.worn.blade || c.embers !== 0) return 'A damaged entry got through, or took good ones with it';
    } finally {
      if (old === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, old);
      loot.leave(); loot.gear.reset();
    }
  },
  'each rank of find lands in its own time, and can be picked up only once it lies there': () => {
    const { hero, loot, combat, THREE } = fun, still = new THREE.Vector3(), { x, z } = hero.pos, landed = {}, taken = {}; let t = 130;
    loot.leave(); loot.gear.reset();
    for (const rarity of ['common', 'magic', 'rare', 'legendary']) {
      combat.update(1 / 60, t); loot.update(1 / 60, t);
      const item = loot.loot.drop({ x, z }, { rarity, slot: 'cloak', exact: true }), of = loot.loot.lying.find((l) => l.item === item);
      for (let i = 1; i < 150 && taken[rarity] === undefined; i++) {
        t += 1 / 60; combat.update(1 / 60, t); hero.update(1 / 60, t, still); loot.update(1 / 60, t);
        const there = loot.loot.lying.includes(of);
        if (landed[rarity] === undefined && of.beam.landed()) landed[rarity] = i;
        if (!there) taken[rarity] = i;
      }
      loot.leave();
    }
    loot.gear.reset();
    const order = Object.values(landed);
    if (order.length < 4 || order.some((v, i) => i && v < order[i - 1])) return `Landed after ${JSON.stringify(landed)} frames`;
    for (const r in landed) if (!(taken[r] >= landed[r])) return `The ${r} find landed after ${landed[r]} frames and was taken after ${taken[r]}`;
    if (taken.common > 60 || taken.legendary > 75) return `Picking up took too long: ${JSON.stringify(taken)}`;
  },
};
