// The map of a land shows where the hero has been, and only that. Same rules as in combat.mjs.
export default {
  'the map remembers where the hero has been, and survives damaged saves': () => {
    const { explored } = fun, Explored = explored.constructor, { map } = places.world, { x, z } = map.spawn;
    const kept = localStorage.getItem('fun.save.explored');
    try {
      localStorage.removeItem('fun.save.explored');
      const a = new Explored(true); a.enter(map);
      if (a.has(x, z)) return 'A new hero already knows the land';
      a.see(x, z, 0); a.enter(map);
      const b = new Explored(true); b.enter(map);
      if (!b.has(x, z)) return 'What was seen is forgotten on the next visit';
      if (b.has(x - 40, z)) return 'It shows land nobody has been to';
      for (const broken of [`{"${map.id}":"9x9:AAAA"}`, `{"${map.id}":7}`, `{"${map.id}":"56x39:%%%"}`, '[]']) {
        localStorage.setItem('fun.save.explored', broken);
        const c = new Explored(true); c.enter(map); c.see(x, z, 0);
        if (!c.has(x, z)) return `Broken by the save ${broken}`;
      }
    } finally { if (kept === null) localStorage.removeItem('fun.save.explored'); else localStorage.setItem('fun.save.explored', kept); }
  },
  'the map opens and closes, and marks nothing in the mist': () => {
    const { chart, explored, hero, pipe } = fun, { map } = places.world;
    hero.place(map.spawn.x, map.spawn.z, 0); explored.see(hero.pos.x, hero.pos.z, 0);
    chart.toggle();
    if (!chart.on) return 'It did not open';
    chart.draw(1000); chart.draw(1016);
    const marks = [...document.querySelectorAll('.chart-mark')].map((m) => m.textContent);
    if (!document.querySelector('.chart-hero')) return 'The hero is not on it';
    if (map.way && !explored.has(map.way.x, map.way.z) && marks.includes('The way on')) return 'It tells where the way on is before it was seen';
    if (pipe.mist.chart) return 'Its mist would stay over the game';
    chart.toggle();
    if (chart.on || document.querySelector('#chart:not([hidden])')?.isConnected) return 'It did not close';
  },
  'the map marks the next step of the quest, and nothing before anybody has explained the road': async () => {
    const { chart, quests, hero } = fun;
    await quests.everyone();
    const { memory } = quests.talk, told = memory.all, { x, y, z } = hero.pos, marks = () => { chart.open(); chart.draw(1000); const n = document.querySelectorAll('.chart-goal').length, aim = document.querySelector('.chart-aim').textContent; chart.close(); return [n, aim]; };
    try {
      hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
      memory.all = new Set([...told, 'barnaby.met']); quests.update(0.03, 1);
      const [on, aim] = marks();
      if (on !== 1 || !aim.includes(quests.goal.aim)) return `Expected one mark for "${quests.goal?.aim}", got ${on} for "${aim}"`;
      memory.all = new Set([...told].filter((m) => m !== 'barnaby.met')); quests.update(0.03, 1.1);
      if (quests.mark) return 'The road is marked before Barnaby has spoken';
      if (marks()[0]) return 'A step nobody has explained is still marked';
    } finally { memory.all = told; hero.pos.set(x, y, z); quests.update(0.03, 1.2); }
  },
};
