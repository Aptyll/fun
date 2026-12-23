// The travel map: what can be chosen, and that keys and a controller work on it. Each check runs in the page by itself, so each brings its own helpers.
export default {
  'every map has an island on the travel map': async () => {
    const route = ['autumn', 'hearthwick', 'bellfrost', 'moonwater', 'reach', 'glasswood'].map((id) => ({ id, name: id }));
    const root = () => document.querySelector('[data-screen="atlas"]');
    const show = (here, been) => {
      const said = [];
      fun.atlas({ route, here, been: (id) => been.includes(id), ahead: route.find((p) => !been.includes(p.id))?.id, restored: () => false, go: (id) => said.push(id), stay: () => said.push('stay') });
      return said;
    };
    const later = async (test) => { for (let i = 0; i < 200 && !test(); i++) await new Promise((r) => setTimeout(r, 100)); return test(); };
    show('autumn', ['autumn']);
    const drawn = [...root().querySelectorAll('.atlas-place')].map((b) => b.dataset.place), missing = places.ROUTE.map((m) => m.id).filter((id) => !drawn.includes(id));
    const pictures = [...root().querySelectorAll('img')], loaded = await later(() => pictures.every((i) => i.complete)) && pictures.every((i) => i.naturalWidth > 0);
    const box = (id) => root().querySelector(`[data-place=${id}]`).getBoundingClientRect(), crowded = route.slice(2).some(({ id }, i) => box(id).left < box(route[i].id).right);
    root().querySelector('[data-back]').click();
    if (crowded) return 'Two islands in one row overlap';
    return missing.length ? `No island for ${missing.join(', ')}. See FEET in src/ui/atlas.ts` : loaded ? '' : 'A picture in public/atlas is missing';
  },
  'only seen places and the next one can be chosen': () => {
    const route = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'].map((id) => ({ id, name: id }));
    const root = () => document.querySelector('[data-screen="atlas"]');
    const show = (here, been) => {
      const said = [];
      fun.atlas({ route, here, been: (id) => been.includes(id), ahead: route.find((p) => !been.includes(p.id))?.id, restored: () => false, go: (id) => said.push(id), stay: () => said.push('stay') });
      return said;
    };
    const said = show('bellfrost', ['autumn', 'bellfrost']);
    const open = [...root().querySelectorAll('.atlas-place:not(:disabled)')].map((b) => b.dataset.place).join(), at = document.activeElement?.dataset.place;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    if (open !== 'autumn,bellfrost,moonwater') return `It offers "${open}"`;
    if (at !== 'moonwater') return `It starts on "${at}" instead of the next place`;
    return said.join() === 'stay' && !root() ? '' : 'Escape did not close the map';
  },
  'the place after this one is already picked': () => {
    const route = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'].map((id) => ({ id, name: id })), root = () => document.querySelector('[data-screen="atlas"]');
    fun.atlas({ route, here: 'autumn', been: (id) => ['autumn', 'bellfrost'].includes(id), ahead: 'moonwater', next: 'bellfrost', restored: () => false, go: () => {} });
    const at = document.activeElement?.dataset.place, open = [...root().querySelectorAll('.atlas-place:not(:disabled)')].map((b) => b.dataset.place).join();
    root().querySelector('[data-back]').click();
    return at !== 'bellfrost' ? `It starts on "${at}"` : open !== 'autumn,bellfrost,moonwater' ? `It offers "${open}"` : '';
  },
  'a dodge in a boss fight does not set off the far-end portal, but standing in it does': () => {
    const { x, z } = places.world.map.way, [way] = fun.ways, V = fun.THREE.Vector3, far = new V(x + 9, 0, z), here = new V(x, 0, z);
    const stand = (fight) => { way.update(9, far, true, false); for (let t = 0; t < 6; t += 0.05) if (way.update(0.05, here, true, false, fight)) return t; return 99; };
    const calm = stand(false), fight = stand(true);
    way.update(9, far, true, false);
    return calm < 1.2 && fight > 2 && fight < 3 ? '' : `It takes ${calm.toFixed(1)} s, and ${fight.toFixed(1)} s in a boss fight`;
  },
  'a controller picks a place on the travel map': async () => {
    const route = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'].map((id) => ({ id, name: id }));
    const root = () => document.querySelector('[data-screen="atlas"]');
    const show = (here, been) => {
      const said = [];
      fun.atlas({ route, here, been: (id) => been.includes(id), ahead: route.find((p) => !been.includes(p.id))?.id, restored: () => false, go: (id) => said.push(id), stay: () => said.push('stay') });
      return said;
    };
    const later = async (test) => { for (let i = 0; i < 200 && !test(); i++) await new Promise((r) => setTimeout(r, 100)); return test(); };
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device;
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } };
    try {
      step(); pad.axes = [1, 0, 0, 0]; step(); pad.axes = [0, 0, 0, 0]; step();
      const all = route.map((p) => p.id), said = show('glasswood', all), at = () => document.activeElement.dataset.place, seen = new Set();
      step();
      for (const b of [15, 15, 12, 15, 15, 13, 14, 14, 12, 14]) { seen.add(at()); tap(b); } // right, up, down and left around the map
      seen.add(at());
      if (seen.size < all.length) return `The d-pad only reached ${[...seen].join(', ')}`;
      while (at() === 'glasswood') tap(14);
      const to = at();
      tap(0);
      return (await later(() => said.length && !root())) && said.join() === to ? '' : `A on ${to} led to "${said}"`;
    } finally {
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset(); root()?.remove();
    }
  },
};
