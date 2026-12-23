// A simulated controller plays the built game. Each check plugs one in, and unplugs it and hands control back to the keyboard at the end.
// tools/gamepad.mjs goes into more detail, but needs the dev server.
export default {
  'a controller walks, aims and attacks': () => {
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device, up = () => ({ pressed: false, value: 0 });
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, up) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), wrong = [];
    try {
      step(); pad.axes = [-1, 0, 0, 1]; step();
      if (input.device !== 'gamepad') wrong.push('pushing the stick did not switch to the controller');
      if (input.move.x > -0.99) wrong.push('the left stick did not walk left');
      if (!input.aim || input.aim.z < 0.99) wrong.push('the right stick did not aim down the screen');
      pad.axes = [0, 0, 0, 0]; pad.buttons[2] = { pressed: true, value: 1 }; step();
      if (!input.isHeld('attack')) wrong.push('X did not attack');
      pad.buttons[2] = up(); step();
      if (input.isHeld('attack')) wrong.push('letting go of X did not stop the attack');
    } finally {
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset(); hero.place(hero.pos.x, hero.pos.z, hero.heading);
    }
    return wrong.join('; ');
  },
  'a controller moves through an open screen': () => {
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device, clicked = [], wrong = [];
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const s = document.createElement('section'), step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } };
    s.dataset.screen = 'check'; s.style.cssText = 'position:fixed;inset:0;display:grid';
    s.innerHTML = '<button>one</button><button>two</button><button data-back>back</button>';
    s.onclick = (e) => clicked.push(e.target.textContent);
    try {
      step(); pad.axes = [1, 0, 0, 0]; step(); pad.axes = [0, 0, 0, 0]; step();
      document.body.append(s); step();
      tap(13); tap(0); tap(1);
      if (clicked.join() !== 'two,back') wrong.push(`down, A, B pressed "${clicked}" instead of "two,back"`);
      if (input.isHeld('dodge')) wrong.push('A also dodged');
    } finally {
      s.remove();
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset();
    }
    return wrong.join('; ');
  },
  'a controller wears and melts gear, and closes the gear screen': () => {
    const { input, hero, loot } = fun, { gear, screen } = loot, real = navigator.getGamepads, before = input.device, wrong = [];
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } };
    const [A, B, X, VIEW, UP, DOWN, RIGHT] = [0, 1, 2, 8, 12, 13, 15], at = () => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent;
    const expect = (what, ok) => { if (!ok) wrong.push(`${what} (on "${at()}", bag ${gear.bag.length}, embers ${gear.embers})`); };
    gear.reset();
    const size = document.head.appendChild(document.createElement('style')); size.textContent = '#gear { left: 0 !important; right: auto !important; bottom: auto !important; width: 480px !important; height: 800px !important; }'; // the check's window is tiny, and neighbours depend on real sizes
    const id = (n, rarity = 'common') => ({ id: `pad${n}`, kind: 'greatsword', rarity, roll: 0.1 * n, extra: [], level: 1, temper: 0 });
    try {
      step(); for (let n = 0; n < 9; n++) gear.take(id(n)); // one worn, eight in the bag: a full row and two below
      gear.fresh.clear();
      tap(VIEW); expect('View did not open the gear screen', screen.open);
      expect('nothing was selected on opening', document.activeElement?.matches('#gear .slot.has'));
      tap(DOWN); tap(RIGHT);
      const second = gear.bag[1]; expect('the stick did not reach the second bag slot', document.activeElement === document.querySelectorAll('#gear .bag .slot')[1]);
      tap(A); expect('A did not wear it', gear.worn.blade === second);
      tap(X); expect('X did not melt it', gear.bag.length === 7 && gear.embers > 0);
      const melted = gear.bag[1].id; let presses = 0;
      while (!document.activeElement?.closest('.do') && presses++ < 6) tap(DOWN);
      expect('the buttons on the card were out of reach', document.activeElement?.closest('.do'));
      if (at() === 'Wear') tap(RIGHT);
      expect('the Melt button was not reached', /^Melt/.test(at() ?? ''));
      const here = document.activeElement; tap(RIGHT); expect('Right from the last button jumped away', document.activeElement === here || document.activeElement?.closest('.do'));
      if (at() === 'Wear') tap(RIGHT);
      tap(A); expect('the Melt button did nothing', gear.bag.length === 6);
      expect('the selection was lost after melting', document.activeElement?.closest('#gear'));
      tap(UP); expect('Up did not return to the bag', document.activeElement?.matches('#gear .slot.has'));
      tap(B); expect('B did not close it', !screen.open);
      expect('closing it also used an ability', !input.isHeld('skill2') && !hero.doing);
    } finally {
      screen.toggle(false); loot.leave(); gear.reset(); size.remove();
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset(); hero.place(hero.pos.x, hero.pos.z, hero.heading);
    }
    return wrong.join('; ');
  },
};
