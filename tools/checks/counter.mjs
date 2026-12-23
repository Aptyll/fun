// Storage and trading: nothing is lost or doubled, and the screen says why something cannot be done. Same rules as combat.mjs.

/** A fresh start with `n` finds in the bag. Everything is put back afterwards. */
const shop = (n, run) => `(async () => {
  const { hero, loot } = fun, { gear, counter } = loot, { x, z } = hero.pos, SLOTS = ['blade', 'cloak', 'mail', 'keepsake'];
  const find = (rarity, slot) => { const i = loot.loot.drop({ x, z }, { rarity, slot, exact: true }); gear.take(i); return i; };
  const root = counter.root, shelf = () => [...root.querySelectorAll('.grid')][0].querySelectorAll('.has'), bag = () => [...root.querySelectorAll('.grid')][1].querySelectorAll('.has');
  const before = { ...localStorage }, kept = gear.keep;
  gear.keep = true; // practice stores nothing by itself
  gear.reset();
  try { for (const s of SLOTS) find('rare', s); for (let i = 0; i < ${n}; i++) find(['common', 'magic', 'rare'][i % 3], SLOTS[i % 4]); return await (${run})({ gear, counter, root, shelf, bag, find }); }
  finally { root.querySelector('.shut').click(); loot.leave(); gear.reset(); gear.keep = kept; localStorage.clear(); for (const [k, v] of Object.entries(before)) localStorage.setItem(k, v); }
})()`;

export default {
  'what is left with the storekeeper is still there after a reload': shop(7, ({ gear, counter, bag, shelf }) => {
    const all = gear.bag.map((i) => i.id).sort().join();
    counter.store();
    for (let i = 0; i < 4; i++) bag()[0].click();
    if (gear.stored.length !== 4 || shelf().length !== 4) return gear.stored.length + ' kept, ' + shelf().length + ' shown';
    const again = new gear.constructor({ set() {} });
    if (again.stored.length !== 4 || again.bag.length !== 3) return 'After a reload ' + again.stored.length + ' are kept and ' + again.bag.length + ' carried';
    if ([...again.stored, ...again.bag].map((i) => i.id).sort().join() !== all) return 'Items were lost or doubled';
    shelf()[0].click();
    if (gear.stored.length !== 3 || gear.bag.length !== 4) return 'Taking one back did not work';
  }),
  'a full bag takes nothing from the shelves, and says so': shop(18, ({ gear, counter, root, bag, shelf, find }) => {
    counter.store(); bag()[0].click(); find('magic', 'cloak');
    shelf()[0].focus(); shelf()[0].click();
    if (gear.bag.length !== 18 || gear.stored.length !== 1) return 'bag ' + gear.bag.length + ', kept ' + gear.stored.length;
    if (!root.textContent.includes('Your bag is full')) return 'It does not say why';
  }),
  'the trader is paid once, and goods stay until the hero has been busy': shop(0, ({ gear, counter, root, shelf }) => {
    counter.market();
    const n = shelf().length, first = gear.stock.items.map((i) => i.id).join();
    if (n !== 6) return n + ' things for sale';
    shelf()[0].click();
    if (gear.bag.length) return 'Sold without embers';
    if (!/Needs \d+ more ember/.test(root.textContent)) return 'It does not say what is missing';
    gear.gain(41); shelf()[0].click();
    if (gear.bag.length !== 1 || gear.embers !== 1 || shelf().length !== 5) return 'bag ' + gear.bag.length + ', embers ' + gear.embers + ', for sale ' + shelf().length;
    root.querySelector('.shut').click(); counter.market();
    if (gear.stock.items.map((i) => i.id).join() !== first.split(',').slice(1).join()) return 'Coming back changed the goods';
    const again = new gear.constructor({ set() {} });
    if (again.stock.items.length !== 5 || again.bag.length !== 1) return 'A reload changed the goods or the bag';
    root.querySelector('.shut').click(); gear.stock.beaten = 40; counter.market();
    if (shelf().length !== 6) return 'No new goods after forty foes';
  }),
  'buying to melt never pays': shop(0, ({ gear, counter }) => {
    counter.market();
    for (const i of [...gear.stock.items]) { gear.gain(100); const had = gear.embers; gear.buy(i, { magic: 15, rare: 40 }[i.rarity], gear.stock.items); gear.melt(i); if (gear.embers >= had) return i.rarity + ' pays'; }
  }),
  'the smith and the trader come home with the light, and the camera sees them wherever they are': async () => {
    const home = places.world.map.id, { quests, THREE, villagers: { folkOf } } = fun, names = () => quests.folk.map((f) => f.def.name);
    await fun.travel('hearthwick');
    try {
      const { world } = places, step = () => quests.update(1 / 30, 1);
      step();
      if (names().join() !== 'Nell') return `In the dark village are: ${names()}`;
      world.village.settle(); step();
      quests.leave(); quests.enter(world); step(); // as on a later visit, when everybody is at work
      const { people, lives } = folkOf(world);
      if (names().length !== 12) return `Home are: ${names()}`;
      if (!['Orla', 'Pim'].every((n) => quests.talk.people.filter((s) => s.who.def.name === n).length === 1)) return 'The shops are not open';
      const { memory } = quests.talk, asks = () => quests.talk.people.filter((s) => ['Orla', 'Pim'].includes(s.who.def.name) && s.news()).map((s) => s.who.def.name).join();
      if (!memory.has('nell.oswin')) { if (asks()) return `${asks()} asks for attention before Nell has spoken`; memory.add('nell.oswin'); }
      if (asks() !== 'Orla,Pim') return `Once Nell has spoken, these ask for attention: ${asks()}`;
      await Promise.all([people.orla.arrive(), people.pim.arrive()]);
      world.solid.updateMatrixWorld(true);
      // from a head up along the camera's line of sight nothing solid may be in the way
      const ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1.07, 1).normalize();
      for (const id of ['orla', 'pim']) for (let i = 0; i < lives[id].day.length; i++) {
        const f = people[id];
        lives[id].settle(i); step(); world.solid.updateMatrixWorld(true);
        ray.set(new THREE.Vector3(f.pos.x, f.pos.y + f.def.height * 0.85 - f.sunk, f.pos.z), up); ray.near = 0.9; ray.far = 12;
        const others = []; world.solid.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh && !f.root.getObjectById(o.id)) others.push(o); });
        if (ray.intersectObjects(others, false).length) return `${f.def.name} is hidden from the camera at chore ${i}`;
      }
    } finally { await fun.travel(home); }
  },
};
