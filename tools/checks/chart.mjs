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
};
