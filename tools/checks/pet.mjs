// The lantern owlet: when it joins, what it fetches, how food changes it. Same rules as combat.mjs: self-contained, and everything is put back afterwards.
const alone = (run) => `(async () => {
  const { pet, hero, loot, quests, THREE } = fun, { larder, glim } = pet, still = new THREE.Vector3(), Larder = larder.constructor, road = quests.log.of('road'), step = road.step;
  const { keep, met, fed, pouch, taste } = larder, { x, z } = hero.pos, { spawn } = places.world.map, stored = localStorage.getItem('shared:fun.save.pet'), { time } = loot.loot;
  let t = 1000 + performance.now() / 10; // later than anything the checks before this one put down
  const live = (seconds, calm = true, walk = still) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; hero.update(1 / 60, t, walk); loot.update(1 / 60, t); pet.update(1 / 60, t, calm, 0); } };
  const be = (o) => { Object.assign(larder, { keep: false, met: false, fed: 0, pouch: { apple: 0, berry: 0, lily: 0, date: 0, honey: 0 }, taste: { apple: 0, berry: 0, lily: 0, date: 0, honey: 0 } }, o); pet.enter('autumn'); };
  loot.gear.reset(); loot.leave(); hero.place(spawn.x, spawn.z, 0);
  loot.update(0, t);
  try { return await (${run})({ pet, hero, loot, larder, Larder, glim, road, live, be, THREE, spawn }); } finally {
    pet.leave(); loot.leave(); loot.gear.reset(); loot.update(0, time); road.step = step;
    Object.assign(larder, { keep, met, fed, pouch, taste }); pet.enter(places.world.map.id); hero.place(x, z, 0);
    if (stored === null) localStorage.removeItem('shared:fun.save.pet'); else localStorage.setItem('shared:fun.save.pet', stored);
  }
})()`;

export default {
  'it keeps away until the lamp of the first village is lit, then makes friends on a walk': alone(({ glim, larder, road, live, be, THREE }) => {
    be(); road.step = 0;
    live(60);
    if (glim.figure.root.visible) return 'It was there on the lonely road';
    road.step = 2;
    live(3);
    if (glim.figure.root.visible) return 'It cut into the moment of the lamp';
    live(44);
    if (!glim.figure.root.visible || larder.met) return 'It should be a stranger by now';
    for (let i = 0; i < 40 && !larder.met; i++) live(0.5, true, new THREE.Vector3(i % 8 < 4 ? 1 : -1, 0, 0));
    if (!larder.met || larder.pouch.apple !== 2) return `Friends: ${larder.met}, with ${larder.pouch.apple} apples`;
  }),
  'it brings what lies out of reach, but not in a fight and not into a full bag': alone(({ glim, hero, loot, live, be, spawn }) => {
    be({ met: true });
    const drop = () => loot.loot.drop({ x: spawn.x + 5, z: spawn.z }, { rarity: 'rare', slot: 'cloak', exact: true });
    const item = drop();
    live(6, false);
    if (glim.mood !== 'along' || loot.gear.worn.cloak) return `In a fight it was busy with ${glim.mood}`;
    live(9);
    if (loot.gear.worn.cloak !== item) return `The find never came, the owlet is at ${glim.mood}`;
    for (let i = 0; i < 99 && loot.gear.take(loot.loot.drop({ x: spawn.x + 40, z: spawn.z }, { rarity: 'rare', slot: 'mail', exact: true })) !== 'full'; i++);
    loot.leave();
    const more = drop();
    live(8);
    if (!loot.loot.lying.some((l) => l.item === more && !l.held)) return 'It took up something there was no room for';
  }),
  'it brings treats, and a chest holds one once': alone(({ pet, larder, live, be, spawn, THREE }) => {
    be({ met: true });
    const at = new THREE.Vector3(spawn.x + 4, 0, spawn.z), id = `check/${Math.random()}`;
    pet.chest(id, at); pet.chest(id, at);
    live(10);
    if (larder.pouch.apple !== 1) return `${larder.pouch.apple} apples arrived`;
  }),
  'food decides its shape, and it grows after 20 treats': alone(({ Larder }) => {
    const l = new Larder(false);
    if (l.feed('berry')) return 'It ate from an empty bag';
    l.gain('berry', 20); l.gain('honey', 40);
    for (let i = 0; i < 19; i++) l.feed('berry');
    if (l.look.stage !== 0) return 'It grew too early';
    l.feed('berry');
    if (l.look.stage !== 1 || l.look.shape !== 'berry') return `After 20 berries: ${JSON.stringify(l.look)}`;
    for (let i = 0; i < 40; i++) l.feed('honey');
    if (l.look.shape !== 'honey' || l.look.stage !== 1) return `Honey did not win: ${JSON.stringify(l.look)}`;
  }),
  'feeding makes nobody stronger': alone(({ hero, larder, be }) => {
    be({ met: true });
    const before = JSON.stringify(hero.stats.now);
    larder.gain('apple', 30); for (let i = 0; i < 30; i++) larder.feed('apple');
    if (JSON.stringify(hero.stats.now) !== before) return 'The hero changed';
  }),
  'all heroes share it, and a damaged save costs only what is damaged': alone(({ Larder }) => {
    localStorage.removeItem('shared:fun.save.pet');
    const l = new Larder();
    l.meet(); l.gain('date', 3); l.feed('date');
    if (!localStorage.getItem('shared:fun.save.pet')) return 'It was not stored in the shared place';
    if (new Larder().pouch.date !== 2 || !new Larder().met) return 'It did not come back';
    localStorage.setItem('shared:fun.save.pet', '{"version":1,"met":true,"fed":"x","pouch":{"apple":-4,"berry":2.7,"honey":null},"taste":7,"given":[3,"a"]}');
    const d = new Larder();
    if (!d.met || d.fed || d.pouch.apple || d.pouch.berry !== 2 || d.look.stage) return `Damaged: ${JSON.stringify([d.met, d.fed, d.pouch, d.look])}`;
  }),
  'the feeding screen feeds, and stays shut for whoever has no owlet': alone(({ pet, larder, live, be }) => {
    be();
    pet.screen.toggle(true);
    if (pet.screen.open) { pet.screen.toggle(false); return 'It opened without an owlet'; }
    be({ met: true }); larder.gain('apple', 1);
    pet.screen.toggle(true);
    try {
      const b = document.querySelector('#pet [data-treat=apple]');
      b.click(); b.click(); live(2);
      if (larder.fed !== 1 || larder.pouch.apple) return `One apple, two clicks: ${larder.fed} eaten, ${larder.pouch.apple} left`;
    } finally { pet.screen.toggle(false); }
  }),
};
