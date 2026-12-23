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
};
