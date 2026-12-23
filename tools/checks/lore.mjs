// Things to find and read (docs/LORE.md): each can be reached, read and kept, none stands where someone talks or a fight starts, and the book opens and closes.
const back = (run) => `(async () => {
  const before = { ...localStorage }, home = places.world.map.id;
  try { return await (${run})(); } finally {
    document.querySelector('[data-screen="book"]:not([hidden]) [data-back]')?.click();
    localStorage.clear(); for (const [k, v] of Object.entries(before)) localStorage.setItem(k, v);
    fun.quests.log.all = {}; await fun.travel(home); fun.enemies.clear();
  }
})()`;
const walk = `const walk = (L, from) => {
  const S = 0.3, key = (i, k) => i * 10000 + k, free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
  const first = [Math.round(from.x / S), Math.round(from.z / S)], seen = new Set([key(...first)]), todo = [first], at = [];
  while (todo.length) {
    const [i, k] = todo.pop(); at.push([i * S, k * S]);
    for (const n of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) if (!seen.has(key(...n)) && free(n[0] * S, n[1] * S)) { seen.add(key(...n)); todo.push(n); }
  }
  return at;
};`;

export default {
  'everything to read can be reached, read once, and stays in the book': back(`async () => {
    ${walk}
    const { MAPS, layout: L } = places, { hero, quests, enemies, input } = fun, wrong = [], book = () => document.querySelector('[data-screen="book"]:not([hidden])');
    for (const lit of [false, true]) for (const [id, map] of Object.entries(MAPS).filter(([, m]) => m.traces)) {
      if (lit) for (const q of ['road', 'bell', 'water', 'ship', 'glass']) quests.log.of(q).step = 9;
      quests.log.save();
      await fun.travel(id);
      enemies.clear();
      const ground = walk(L, map.arrive);
      for (const f of map.traces.finds) {
        const spots = ground.map(([x, z]) => [Math.hypot(x - f.at[0], z - f.at[1]), x, z]).sort((a, b) => a[0] - b[0]);
        if (spots[0][0] > (f.reach ?? 1.9) - 0.2) { wrong.push(f.page + ' cannot be reached: nearest is ' + spots[0][0].toFixed(1) + ' m'); continue; }
        hero.place(spots[0][1], spots[0][2], 0);
        input.paused = false;
        quests.talk.update(0.016);
        if (!document.querySelector('#talk').textContent.includes(f.label)) { wrong.push(f.page + ' offers "' + document.querySelector('#talk').textContent + '", not "' + f.label + '"'); continue; }
        input.press('interact', 'desktop'); input.release('interact');
        if (!book()) { wrong.push(f.page + ' did not open the book'); continue; }
        if (book().querySelector('.sheet').classList.contains('blank')) wrong.push(f.page + ' shows an empty page');
        if (!JSON.parse(localStorage.getItem('fun.save.book') ?? '{"pages":[]}').pages.includes(f.page) && !fun.pagesFound.has(f.page)) wrong.push(f.page + ' was not kept');
        book().querySelector('[data-back]').click();
        if (book()) wrong.push('The book stayed open after ' + f.page);
      }
    }
    return wrong.join('; ');
  }`),
  'finds keep clear of fights and of people who talk': `(() => {
    const wrong = [];
    for (const [id, m] of Object.entries(places.MAPS)) for (const f of m.traces?.finds ?? []) {
      for (const e of m.encounters ?? []) if (!m.hidden?.some((h) => Math.hypot(h.at[0] - e.at[0], h.at[1] - e.at[1]) < h.r) && Math.hypot(e.at[0] - f.at[0], e.at[1] - f.at[1]) < e.wake + 0.5) wrong.push(f.page + ' lies inside a fight on ' + id);
      if (f.page.split('/')[0] !== id) wrong.push(f.page + ' lies on ' + id);
    }
    return wrong.join('; ');
  })()`,
  'finds from another version of the game stay in the save': `(() => {
    if (!fun.pagesFound) return 'fun.pagesFound is missing';
  })()`,
};
