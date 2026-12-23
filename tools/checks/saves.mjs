// Progress must survive whatever happens to it. Same rules as combat.mjs: self-contained, and storage is put back afterwards.
// tools/visits.mjs covers what needs real visits: closing the page and two tabs.
// Texts below are saves as earlier versions wrote them. Never edit one: add a new one when the format changes, so old progress stays readable.
const keep = (run) => `(async () => {
  const before = { ...localStorage }, stats = { set() {} }, Gear = fun.loot.gear.constructor, Log = fun.quests.log.constructor;
  const put = (section, o) => localStorage.setItem('fun.save.' + section, typeof o === 'string' ? o : JSON.stringify(o)), get = (section) => JSON.parse(localStorage.getItem('fun.save.' + section));
  const item = (id, more) => ({ id, kind: 'cloak', rarity: 'magic', level: 2, roll: 0.5, extra: [['health', 0.4]], temper: 1, ...more });
  localStorage.clear();
  try { return await (${run})({ stats, Gear, Log, put, get, item }); } finally { localStorage.clear(); for (const [k, v] of Object.entries(before)) localStorage.setItem(k, v); }
})()`;

export default {
  'gear saved on 2026-12-23 still loads in full': keep(({ Gear, stats, put }) => {
    put('gear', '{"version":1,"worn":{"blade":{"id":"a1","kind":"cleaver","rarity":"rare","level":1,"roll":0.61,"extra":[["critChance",0.3]],"power":"wave","temper":2}},"bag":[{"id":"b2","kind":"mail","rarity":"legendary","level":3,"roll":0.9,"extra":[["health",0.8],["haste",0.1]],"power":"measure","temper":0},{"id":"c3","kind":"leaf","rarity":"common","level":1,"roll":0.2,"extra":[],"temper":0}],"embers":17,"sinceDrop":2,"sinceRare":4,"known":true}');
    const g = new Gear(stats), { blade } = g.worn;
    if (blade?.id !== 'a1' || blade.temper !== 2 || blade.power !== 'wave') return `The worn blade came back as ${JSON.stringify(blade)}`;
    if (g.bag.map((i) => i.id).join() !== 'b2,c3' || g.embers !== 17 || !g.known || g.sinceRare !== 4) return `The bag held ${g.bag.map((i) => i.id)} with ${g.embers} embers`;
  }),
  'strengthening saved with each item passes to its place, and the rest is paid back once': keep(({ Gear, stats, put }) => {
    put('gear', '{"version":1,"worn":{"cloak":{"id":"c","kind":"cloak","rarity":"magic","level":2,"roll":0.5,"extra":[["health",0.4]],"temper":3}},"bag":[{"id":"d","kind":"cloak","rarity":"rare","level":2,"roll":0.4,"extra":[["haste",0.4]],"power":"wake","temper":2},{"id":"e","kind":"mail","rarity":"magic","level":1,"roll":0.5,"extra":[["health",0.4]],"temper":0}],"embers":1,"sinceDrop":0,"sinceRare":0,"known":true}');
    const g = new Gear(stats);
    if (g.steps.cloak !== 3 || g.bag[0].temper !== 3 || g.bag[1].temper || g.embers !== 13) return `It came back with ${JSON.stringify(g.steps)} and ${g.embers} embers`;
    g.gain(1);
    if (new Gear(stats).embers !== 14) return 'Embers were paid back a second time';
  }),
  'the owlet saved on 2026-12-23 still loads, whoever plays': keep(() => {
    localStorage.setItem('shared:fun.save.pet', '{"version":1,"met":true,"fed":23,"pouch":{"apple":2,"berry":1,"lily":0,"date":0,"honey":0},"taste":{"apple":3.2,"berry":9.4,"lily":0,"date":0,"honey":0},"given":["autumn/3,4@1"]}');
    const l = new fun.pet.larder.constructor();
    if (!l.met || l.fed !== 23 || l.pouch.apple !== 2 || l.look.shape !== 'berry' || l.look.stage !== 1 || l.once('autumn/3,4@1')) return `It came back as ${JSON.stringify([l.met, l.fed, l.pouch, l.look])}`;
  }),
  'quests from their first, separate entry carry over': keep(({ Log, get }) => {
    localStorage.setItem('fun.quests', '{"road":{"step":2,"found":[0,1,2,3]}}');
    const log = new Log();
    if (log.of('road').step !== 2 || log.of('road').found.length !== 4) return 'The finished quest was forgotten';
    log.save();
    localStorage.removeItem('fun.quests');
    if (new Log().of('road').step !== 2 || get('quests').version !== 1) return 'It did not move into the shared save';
  }),
  'pages found on 2026-12-23 are still in the book, also those this version does not know': keep(({ put, get }) => {
    put('book', '{"version":0,"pages":["autumn/letter","somewhere/new"]}');
    const book = new fun.pagesFound.constructor();
    if (!book.has('autumn/letter') || book.last() !== 'autumn/letter') return 'The letter was forgotten';
    book.add('autumn/stone');
    if (get('book').pages.join() !== 'autumn/letter,somewhere/new,autumn/stone') return `Saving left ${JSON.stringify(get('book'))}`;
  }),
  'things from a newer version wait, and come back with it': keep(({ Gear, stats, put, get, item }) => {
    put('gear', { version: 1, worn: { blade: item('sun', { kind: 'sunblade' }), cloak: item('ok', { extra: [['health', 0.4], ['luck', 0.7]], power: 'comet' }) }, bag: [], embers: 3, stars: 5 });
    const g = new Gear(stats);
    if (g.worn.cloak?.id !== 'ok' || g.worn.blade) return 'A cloak with something new on it should still be worn, a new kind of blade should not';
    g.gain(1);
    const o = get('gear'), text = JSON.stringify(o);
    if (o.stars !== 5 || !/sunblade/.test(text) || !/comet/.test(text) || !/luck/.test(text)) return `Saving dropped what it did not know: ${text}`;
    put('gear', text.replaceAll('sunblade', 'longblade').replaceAll('luck', 'haste')); // the version that knows them
    const h = new Gear(stats);
    if (h.bag[0]?.id !== 'sun' || h.worn.cloak.extra.length !== 2 || h.worn.cloak.unknown?.extra) return `They did not come back: ${JSON.stringify([h.worn, h.bag])}`;
  }),
  'leaving stores nothing before a game has begun, and everything after': keep(({ Gear, stats, put, get }) => {
    const g = new Gear(stats), leave = () => dispatchEvent(new Event('pagehide')), kept = () => Object.keys(localStorage).filter((k) => /fun\.save\./.test(k)).join();
    leave();
    if (kept()) return `A look at the title stored ${kept()}, so the next visit offers to continue and skips the opening`;
    put('clock', { version: 0, seconds: 60, levels: {} });
    leave();
    if (kept() !== 'fun.save.clock') return `Time on the title counted as a game: ${kept()}`;
    put('scenes', ['opening']);
    g.sinceDrop = 3; // changes without being stored at once
    leave();
    if (get('gear')?.sinceDrop !== 3) return 'What changed quietly was lost on leaving';
  }),
  'a damaged save falls back to the one before it': keep(({ Gear, stats, put, item }) => {
    const g = new Gear(stats);
    g.take(item('one')); g.take(item('two')); g.gain(5);
    for (const wreck of ['{"version":1,"worn":{"cl', 'null', '7', '\u0000\u0000']) {
      put('gear', wreck);
      const h = new Gear(stats);
      if (h.worn.cloak?.id !== 'one' || h.bag[0]?.id !== 'two') return `After ${JSON.stringify(wreck)} the gear was gone`;
      if (localStorage.getItem('fun.broken.gear') !== wreck) return 'The damaged text was not set aside';
      h.gain(1);
    }
    localStorage.setItem('fun.back.gear', '{'); put('gear', '{');
    const h = new Gear(stats);
    if (h.worn.cloak || h.bag.length) return 'Two damaged copies should start empty';
  }),
  'every item exists once, wherever it is listed': keep(({ Gear, stats, put, item }) => {
    const i = item('same');
    put('gear', { version: 1, worn: { cloak: i, mail: i }, bag: [i, i, item('other')], ground: [i, item('other')], aside: [i], embers: 0 });
    const g = new Gear(stats), all = [...Object.values(g.worn), ...g.bag, ...g.ground, ...g.aside].map((x) => x.id);
    if (all.sort().join() !== 'other,same') return `Found ${all}`;
  }),
  'a find on the ground is stored until it is picked up, and then only once': keep(({ Gear, stats, get, item }) => {
    const g = new Gear(stats), i = item('find');
    g.lay(i);
    if (new Gear(stats).ground[0]?.id !== 'find') return 'Closing the game would lose it';
    g.take(i);
    if (get('gear').ground.length || new Gear(stats).worn.cloak?.id !== 'find') return 'Picking it up did not move it';
  }),
  'more than the bag holds is set aside, not thrown away': keep(({ Gear, stats, put, item }) => {
    put('gear', { version: 1, worn: {}, bag: Array.from({ length: 30 }, (_, n) => item(`n${n}`)), embers: 0 });
    const g = new Gear(stats), size = g.bag.length;
    while (g.bag.length) g.melt(g.bag[0]);
    if (new Gear(stats).bag.length !== 30 - size) return `Of 30 items ${size} fit, and ${new Gear(stats).bag.length} came later`;
  }),
  'a browser that stores nothing does not stop the game': keep(({ Gear, Log, stats, item }) => {
    const { setItem, getItem } = Storage.prototype, no = () => { throw new DOMException('full', 'QuotaExceededError'); };
    try {
      Storage.prototype.setItem = no;
      const g = new Gear(stats);
      g.take(item('x')); g.lay(item('y')); new Log().save();
      Storage.prototype.getItem = no;
      const h = new Gear(stats);
      h.take(item('z')); new Log().save();
      if (g.worn.cloak?.id !== 'x' || h.worn.cloak?.id !== 'z') return 'Gear stopped working';
    } finally { Object.assign(Storage.prototype, { setItem, getItem }); }
  }),
  'a chest gives everything at once to the save, even before it lands': () => {
    const { loot, hero } = fun, throws = loot.loot.owe([{ best: 'rare' }, {}, {}]), kept = loot.gear.ground.length;
    throws[0](hero.pos.clone(), hero.pos.clone());
    const lying = loot.loot.lying.length, still = loot.gear.ground.length;
    loot.leave();
    throws[1](hero.pos.clone(), hero.pos.clone()); // travel came first: it is in the bag already
    const late = loot.loot.lying.length, left = loot.gear.ground.length;
    loot.leave(); loot.gear.reset();
    if (kept !== 3 || lying !== 1 || still !== 3) return `${kept} stored, ${lying} thrown, ${still} still stored`;
    if (late || left) return 'After leaving the map a promised item appeared a second time';
  },
};
