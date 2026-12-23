// The road walked again: tougher enemies, packs in new places, bosses and chests back. Each check runs inside the page: see combat.mjs.
const wrap = (run) => `(() => { try { return (${run})(fun, places); } finally { fun.walk.reset(); } })()`;

export default {
  'a village on the way makes no land harder': () => {
    const fights = places.ROUTE.filter((m) => m.encounters?.length), wrong = fights.filter((m, i) => places.depth(m) !== i).map((m) => m.id);
    if (wrong.length) return `Counted wrongly: ${wrong.join(', ')}`;
    if (places.depth(places.MAPS.hearthwick) !== places.depth(places.MAPS.autumn)) return 'Hearthwick is not as mild as the land before it';
  },
  'enemies grow from map to map and from walk to walk': wrap(({ climb }) => {
    let last = -1;
    for (let w = 1; w <= 20; w++) for (let p = 0; p < 5; p++) { const n = climb.levels(w, p); if (n < last) return `Map ${p + 1} of walk ${w} adds ${n} levels, the one before it ${last}`; last = n; }
  }),
  'the first walk has only its planned fights, later ones have more': wrap((fun) => {
    const plain = fun.fights().length, more = [];
    for (const n of [2, 5, 12, 20]) { fun.walk.start(n); more.push(fun.fights().length - plain); }
    fun.walk.reset();
    if (fun.fights().length !== plain) return 'The first walk is not as it was';
    return Math.min(...more) >= 4 ? '' /* how many find room depends on the map */ : `Later walks add ${more} packs`;
  }),
  'packs stand on open ground, away from portals, arrival and the boss': wrap((fun, places) => {
    const { layout, world: { map } } = places, plain = fun.fights().length, quiet = [[layout.TELEPORTER[0], layout.TELEPORTER[1]], [map.arrive.x, map.arrive.z], map.way && [map.way.x, map.way.z]].filter(Boolean);
    fun.walk.start(12);
    for (let i = 0; i < 6; i++) for (const p of fun.fights().slice(plain)) {
      if (!p.waves.flat().length) return 'A pack is empty';
      const close = quiet.find(([x, z]) => Math.hypot(p.at[0] - x, p.at[1] - z) < 14.9);
      if (close) return `A pack wakes at ${p.at}, next to ${close}`;
      const all = p.waves.flat(), lost = all.find((s) => layout.edgeDist(s.x, s.z) < 0.9 || layout.BLOCKERS.some((b) => Math.hypot(s.x - b.x, s.z - b.z) < b.r + 0.3)), twins = all.some((a, k) => all.slice(k + 1).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 1.5));
      if (lost) return `Someone stands inside a wall or over the edge at ${lost.x}, ${lost.z}`;
      if (twins) return 'Two stand in the same spot';
    }
  }),
  'chests and bosses are back on the next walk, and the first one stays done': wrap(({ found, walk }) => {
    const keep = found.keep; found.keep = undefined;
    try {
      found.add('test/chest');
      walk.start(2);
      if (found.has('test/chest')) return 'What was found on the first walk was missing on the second';
      found.add('test/boss');
      walk.start(1);
      if (!found.has('test/chest') || found.has('test/boss')) return 'The first walk forgot what was found there';
      if (!found.has('test/boss', 2)) return 'Whether a later boss is free cannot be asked from here';
    } finally { found.keep = keep; }
  }),
  'bosses are as they were on the first walk, and grow on every later one': wrap(({ walk }) => {
    for (const place of [0, 4]) {
      let last = walk.times(place);
      if (last.health !== 1 || last.harm !== 1) return 'The first walk changed its bosses';
      for (let n = 2; n <= 20; n++) { walk.start(n); const now = walk.times(place); if (now.health <= last.health || now.harm <= last.harm) return `Walk ${n} is not harder than the one before`; last = now; }
      walk.reset();
    }
  }),
  'a walk outside the road is refused': wrap(({ walk }) => { for (const n of [0, 21, 1.5, NaN, '3']) { walk.start(n); if (walk.now !== 1) return `It started walk ${n}`; } }),
  'the travel map offers the next walk, and an earlier one can be chosen': () => {
    const route = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'].map((id) => ({ id, name: id })), root = () => document.querySelector('[data-screen="atlas"]');
    const show = (walks) => fun.atlas({ route, here: 'glasswood', been: () => true, restored: () => false, go: () => {}, walks });
    show({ now: 2, open: 3, all: 20, level: (n) => n * 10, offer: 3 });
    const text = () => root().querySelector('.atlas-walks span').textContent, [back, on] = root().querySelectorAll('[data-walk]'), offered = text(), at = document.activeElement?.dataset.place, end = on.disabled;
    back.click(); back.click();
    const first = text(), stop = back.disabled;
    root().querySelector('[data-back]').click();
    show(undefined);
    const plain = root().querySelector('.atlas-walks');
    root().querySelector('[data-back]').click();
    if (!/Walk 3 of 20.*30/.test(offered) || at !== 'autumn' || !end) return `It offers "${offered}" from "${at}"`;
    if (!/Walk 1 of 20/.test(first) || !stop) return `Two steps back lead to "${first}"`;
    if (plain) return 'A first journey should not be asked about walks';
  },
};
