// The gear screen: comparing, sorting, clearing out, and doing all of it from the keyboard. Same rules as combat.mjs.

/** Runs before the checks of every file, so other files can use `withBag` too. */
export const setup = () => {
  /** A fresh start with something worn everywhere, `n` more finds in the bag, and the screen open. Everything is put back afterwards. */
  window.withBag = async (n, run) => {
    const RARE = ['common', 'magic', 'rare', 'legendary'];
    const { hero, loot } = fun, { gear, screen } = loot, { x, z } = hero.pos;
    const find = (rarity, slot) => { const i = loot.loot.drop({ x, z }, { rarity, slot, exact: true }); gear.take(i); return i; };
    const size = document.head.appendChild(document.createElement('style')); size.textContent = '#gear { inset: 0 auto auto 0 !important; width: 500px !important; height: 900px !important; }'; // the check's window is tiny, and neighbours depend on real sizes
    gear.reset();
    try {
      for (const s of ['blade', 'cloak', 'mail', 'keepsake']) find('rare', s);
      for (let i = 0; i < n; i++) find(RARE[i % 4], ['blade', 'cloak', 'mail', 'keepsake'][i % 3]);
      screen.toggle(true);
      const root = document.querySelector('#gear'), slots = () => [...root.querySelectorAll('.bag .slot.has')];
      const button = (text) => [...root.querySelectorAll('.tools button')].find((b) => !b.hidden && b.textContent.startsWith(text));
      const key = (code) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
      return await run({ gear, screen, root, slots, button, key, find });
    } finally { if (screen.open) screen.toggle(false); loot.leave(); gear.reset(); size.remove(); }
  };
};

export default {
  'the bag opens with the most useful items first': () => {
    return withBag(12, ({ gear, slots }) => {
      const marks = slots().map((b) => b.classList.contains('better')), last = marks.lastIndexOf(true), first = marks.indexOf(false);
      if (gear.bag.length !== 12) return `${gear.bag.length} of 12 items left after sorting`;
      if (first >= 0 && last > first) return `Better items are not together at the front: ${marks}`;
    });
  },
  'the comparison says what wearing the item really does': () => withBag(8, ({ gear, root, slots }) => {
    const { stats } = fun.hero, wrong = [];
    for (const b of slots()) {
      b.focus();
      const said = Object.fromEntries([...root.querySelectorAll('.card tr')].map((r) => [r.cells[0].textContent, parseFloat(r.cells[3].textContent)]));
      const i = gear.bag[slots().indexOf(b)], old = { ...stats.now };
      gear.wear(i);
      if ('Health' in said && Math.abs(stats.now.health - said.Health) > 0.6) wrong.push(`Health was ${stats.now.health}, not ${said.Health}`);
      if ('Damage' in said && Math.abs(stats.now.damage - said.Damage) > 0.6) wrong.push(`Damage was ${stats.now.damage}, not ${said.Damage}`);
      if (!('Damage' in said) && Math.abs(stats.now.damage - old.damage) > 0.101) wrong.push('A change in damage was not mentioned'); // the card shows one decimal, so less can read the same
      gear.wear(gear.bag[slots().indexOf(b)]);
    }
    return wrong[0];
  }),
  'the answer stands above every long description': () => withBag(12, ({ root, slots }) => {
    for (const b of slots()) {
      b.focus();
      const parts = [...root.querySelector('.card').children], says = parts.findIndex((e) => e.matches('.says')), long = parts.findIndex((e) => e.matches('.power, .kit, .down, .lore'));
      if (says < 0 || (long >= 0 && long < says)) return `On "${b.ariaLabel}" the comparison is missing or below a description, which pushes it out of a low window`;
    }
  }),
  'clearing out offers only plain items, and keeps them all until confirmed': () => withBag(12, ({ gear, screen, button, root }) => {
    const before = gear.bag.length;
    button('Clear out').click();
    const items = [...root.querySelectorAll('.bag .slot')], going = items.filter((b) => b.classList.contains('going'));
    if (gear.bag.length !== before) return 'Opening it already melted something';
    if (!going.length) return 'It chose nothing';
    if (going.some((b) => ['rare', 'legendary'].includes(gear.bag[items.indexOf(b)].rarity))) return 'It chose a rare or legendary item';
    root.querySelector('.tools .burn').click();
    if (gear.bag.length !== before) return 'A double click melted at once';
    root.querySelector('[data-back]').click();
    if (!screen.open || root.querySelector('.going')) return 'Back did not cancel first';
  }),
  'confirmed clearing out melts what was chosen, asks twice for good items, and pays': () => withBag(0, async ({ gear, root, slots, button, find }) => {
    const later = () => new Promise((r) => setTimeout(r, 450)), plain = [0, 1, 2].map(() => find('common', 'cloak')), good = find('rare', 'mail');
    button('Clear out').click();
    for (const i of [...gear.bag]) { const b = slots()[gear.bag.indexOf(i)]; if (b.classList.contains('going') !== (plain.includes(i) || i === good)) b.click(); }
    await later(); root.querySelector('.burn').click();
    if (gear.bag.length !== 4) return 'A rare item went without asking twice';
    await later(); root.querySelector('.burn').click();
    if (gear.bag.length) return `${gear.bag.length} items were left`;
    if (gear.embers !== 3 + 8) return `It paid ${gear.embers} embers instead of 11`;
  }),
  'the keyboard reaches every item and button, wears and melts': () => withBag(12, ({ gear, root, slots, key }) => {
    const seen = new Set(), go = (way) => { key(way); seen.add(document.activeElement); }, queue = [slots()[0]];
    for (let e; (e = queue.pop());) for (const way of ['ArrowRight', 'KeyA', 'ArrowDown', 'KeyW']) { e.focus(); const n = seen.size; go(way); if (seen.size > n) queue.push(document.activeElement); }
    const missed = slots().filter((b) => !seen.has(b)).length, tops = [...root.querySelectorAll('.worn .slot')].filter((b) => !seen.has(b)).length;
    if (missed || tops) return `${missed} bag and ${tops} worn items could not be reached`;
    root.querySelector('.worn .slot').focus();
    go('ArrowDown');
    if (!document.activeElement.closest('.tools')) return 'Down from the worn items did not reach the buttons';
    const plain = slots().find((b) => gear.bag[slots().indexOf(b)].rarity === 'common'), n = gear.bag.length;
    plain.focus(); key('KeyX');
    if (gear.bag.length !== n - 1) return 'X did not melt a plain item';
    if (!document.activeElement.classList.contains('slot')) return 'The selection was lost after melting';
  }),
  'a controller wears, melts, clears out and closes': () => withBag(12, async ({ gear, screen, root, slots }) => {
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device, up = () => ({ pressed: false, value: 0 });
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, up) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } }, [A, B, X, UP, RIGHT] = [0, 1, 2, 12, 15];
    try {
      step(); tap(RIGHT);
      if (root.querySelectorAll('.keys svg').length !== 2) return 'The controller buttons for wearing and melting are not shown';
      const plain = gear.bag.find((i) => i.rarity === 'common'), go = (i) => { slots()[gear.bag.indexOf(i)].focus(); step(); };
      go(plain); tap(A);
      if (!Object.values(gear.worn).includes(plain)) return 'A did not wear the item';
      const next = gear.bag.find((i) => i.rarity === 'common'); go(next); tap(X);
      if (gear.bag.includes(next)) return 'X did not melt the item';
      for (let i = 0; i < 4 && !document.activeElement.closest('.tools'); i++) tap(UP);
      if (!document.activeElement.closest('.tools')) return 'Up from the bag did not reach the buttons';
      if (!/^Clear/.test(document.activeElement.textContent)) tap(RIGHT);
      tap(A);
      if (!root.querySelector('.going')) return 'A on "Clear out" chose nothing';
      tap(B);
      if (!screen.open || root.querySelector('.going')) return 'B did not leave clearing out first';
      tap(B);
      if (screen.open) return 'B did not close the screen';
    } finally {
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset(); hero.place(hero.pos.x, hero.pos.z, hero.heading);
    }
  }),
};
