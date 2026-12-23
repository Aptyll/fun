// Exploration music by map. Same rules as combat.mjs. What it sounds like is measured by tools/music/check.py.
export default {
  'a map theme is downloaded only on its own map': () => {
    const here = fun.map, early = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /music\/first_light/.test(n));
    if (here !== 'bellfrost' && early.length) return `Bellfrost's theme was downloaded on ${here}`;
  },
  'each map greets the hero with its own theme, and going back restores the old one': () => {
    const { music } = fun, before = music.pieces, ctx = music.ctx;
    music.ctx = null; // choose only, without downloading
    try {
      music.visit('bellfrost');
      if (music.pieces[music.next] !== 'first_light') return `Bellfrost begins with ${music.pieces[music.next]}`;
      music.next = 1;
      music.visit('bellfrost');
      if (music.next !== 1) return 'Staying on a map started its music again';
      music.visit('autumn');
      if (music.pieces[music.next] !== 'amber_road') return `The first map begins with ${music.pieces[music.next]}`;
    } finally { music.pieces = before; music.ctx = ctx; }
  },
};
