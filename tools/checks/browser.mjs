// Manners towards the browser around the game: its shortcuts keep working, and no key sticks.
export default {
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
