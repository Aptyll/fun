// Things to find and read (docs/LORE.md): each can be reached, read and kept, none lies in a fight, and the book opens, turns and closes.
export default {
  'everything to read can be reached, read, and stays in the book': async () => {
    const { MAPS, layout: L } = places, { hero, quests, enemies, input, pagesFound } = fun, home = places.world.map.id, road = quests.log.of('road'), step = road.step, village = quests.log.of('village:hearthwick'), burns = village.step, SAVED = 'fun.save.quests', saved = localStorage.getItem(SAVED), wrong = [];
    const book = () => document.querySelector('[data-screen="book"]:not([hidden])');
    /** Every spot a hero can walk to from where they arrive. */
    const walk = (from) => {
      const S = 0.3, key = (i, k) => i * 10000 + k, free = (x, z) => L.edgeDist(x, z) > 0.95 && L.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) >= b.r + 0.35);
      const first = [Math.round(from.x / S), Math.round(from.z / S)], seen = new Set([key(...first)]), todo = [first], at = [];
      while (todo.length) {
        const [i, k] = todo.pop();
        at.push([i * S, k * S]);
        for (const n of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) if (!seen.has(key(...n)) && free(n[0] * S, n[1] * S)) { seen.add(key(...n)); todo.push(n); }
      }
      return at;
    };
    try {
      for (const lit of [false, true]) for (const [id, map] of Object.entries(MAPS).filter(([, m]) => m.traces)) {
        road.step = lit ? 2 : 0; village.step = lit ? 1 : 0; // without Hearthwick the road's own quest decides
        localStorage.setItem(SAVED, JSON.stringify({ version: 1, all: { road, 'village:hearthwick': village } })); // the book reads what is saved
        await fun.travel(id);
        await quests.everyone();
        enemies.clear();
        const ground = walk(map.arrive), when = lit ? ' once people are home' : '';
        for (const f of map.traces.finds) {
          const near = ground.map(([x, z]) => [Math.hypot(x - f.at[0], z - f.at[1]), x, z]).sort((a, b) => a[0] - b[0])[0];
          if (near[0] > (f.reach ?? 1.9) - 0.2) { wrong.push(`${f.page} cannot be reached${when}, the nearest spot is ${near[0].toFixed(1)} m away`); continue; }
          hero.place(near[1], near[2], 0);
          const offer = quests.talk.chore()?.label() ?? ''; // the label itself is only drawn where the camera looks
          if (offer !== f.label) { wrong.push(`${f.page} offers "${offer}" instead of "${f.label}"${when}`); continue; }
          input.press('interact', 'desktop'); input.release('interact');
          if (!book()) { wrong.push(`${f.page} did not open the book${when}`); continue; }
          if (book().querySelector('.sheet').classList.contains('blank') || !pagesFound.has(f.page)) wrong.push(`${f.page} was not kept`);
          if (lit !== !!book().querySelector('.later') && f.page !== 'autumn/diary') wrong.push(`${f.page} says ${lit ? 'nothing new' : 'too much'}${when}`);
          book().querySelector('[data-back]').click();
          if (book()) wrong.push(`the book stayed open after ${f.page}`);
        }
      }
    } finally {
      book()?.querySelector('[data-back]').click();
      road.step = step; village.step = burns;
      if (saved === null) localStorage.removeItem(SAVED); else localStorage.setItem(SAVED, saved);
      await fun.travel(home);
    }
    return wrong.join('; ');
  },
  'finds lie outside fights, each on its own map': () => {
    const wrong = [];
    for (const [id, m] of Object.entries(places.MAPS)) for (const f of m.traces?.finds ?? []) {
      if (f.page.split('/')[0] !== id) wrong.push(`${f.page} lies on ${id}`);
      for (const e of m.encounters ?? []) if (Math.hypot(e.at[0] - f.at[0], e.at[1] - f.at[1]) < e.wake) wrong.push(`${f.page} lies in the fight at ${e.at.join(', ')}`);
    }
    return wrong.join('; ');
  },
  'the book opens with its key, and a controller turns the pages and closes it': () => {
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device, wrong = [], book = () => document.querySelector('[data-screen="book"]:not([hidden])');
    const key = (code) => { for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code, key: '', bubbles: true })); };
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    const go = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; go(); } }, shown = () => book()?.querySelector('[data-page][aria-pressed="true"]')?.dataset.page;
    try {
      key('KeyB');
      if (!book()) return 'B did not open the book';
      key('KeyB');
      if (book()) return 'B did not close it again';
      key('KeyB');
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
      go(); pad.axes = [1, 0, 0, 0]; go(); pad.axes = [0, 0, 0, 0]; go();
      const all = [...book().querySelectorAll('[data-page]')].map((b) => b.dataset.page), first = shown();
      tap(first === all.at(-1) ? 12 : 13);
      if (shown() === first) wrong.push('down on the controller did not turn the page');
      tap(1);
      if (book()) wrong.push('B on the controller did not close the book');
      if (input.isHeld('dodge')) wrong.push('closing it also dodged');
    } finally {
      book()?.querySelector('[data-back]').click();
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      go(); input.use(before); input.reset();
    }
    return wrong.join('; ');
  },
};
