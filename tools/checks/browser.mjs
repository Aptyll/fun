// Manners towards the browser around the game: its shortcuts keep working, and no key sticks.
export default {
  'picking up a controller survives every hint on the page': () => {
    const { input, hero } = fun, real = navigator.getGamepads, before = input.device, box = document.createElement('div'), step = () => input.update(hero.pos);
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    box.innerHTML = '<button-hint for="walkTo"></button-hint><button-hint for="attack"></button-hint>'; // walking to the mouse has no button of its own
    document.body.append(box);
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    try {
      step(); pad.axes = [1, 0, 0, 0]; step();
      return box.lastChild.querySelector('svg') ? '' : 'the attack hint kept its key';
    } catch (e) { return `switching to the controller failed: ${e.message}`; } finally {
      box.remove();
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset(); hero.place(hero.pos.x, hero.pos.z, hero.heading);
    }
  },
  'browser shortcuts are left alone': () => {
    const { hero, input } = fun, wrong = [];
    for (const held of ['ctrlKey', 'metaKey']) {
      const press = (code) => { const e = new KeyboardEvent('keydown', { code, [held]: true, cancelable: true }); dispatchEvent(e); return e; };
      if (press('KeyR').defaultPrevented) wrong.push(`${held} and R does not reload the page`);
      press('KeyD'); input.update(hero.pos);
      if (input.move.lengthSq()) wrong.push(`${held} and D walks`);
      input.reset();
    }
    if (hero.doing) wrong.push('a shortcut started an attack');
    return wrong.join('; ');
  },
  'letting go of Cmd lets go of every key': () => {
    const { hero, input } = fun, send = (type, code, key = code) => dispatchEvent(new KeyboardEvent(type, { code, key }));
    send('keydown', 'KeyD'); input.update(hero.pos);
    if (!input.move.x) return 'D did not walk';
    send('keydown', 'MetaLeft', 'Meta'); send('keyup', 'MetaLeft', 'Meta'); input.update(hero.pos);
    return input.move.x ? 'the hero kept walking' : '';
  },
};
