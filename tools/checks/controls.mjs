// Changing keys, and the comfort settings. Each check puts everything back the way it was.
export default {
  'a changed key swaps with the one it replaces': () => {
    const { input, keys } = fun, wrong = [];
    const tap = (code, then) => { dispatchEvent(new KeyboardEvent('keydown', { code, key: '', bubbles: true })); then(); dispatchEvent(new KeyboardEvent('keyup', { code, key: '', bubbles: true })); };
    try {
      const moved = keys.give('dodge', 0, 'Digit1');
      if (moved !== 'skill2') wrong.push(`giving 1 to dodge moved ${moved}, not the second ability`);
      tap('Digit1', () => { if (!input.isHeld('dodge') || input.isHeld('skill2')) wrong.push('1 did not dodge'); });
      tap('Space', () => { if (!input.isHeld('skill2') || input.isHeld('dodge')) wrong.push('Space did not take over the second ability'); });
      if (input.isHeld('dodge')) wrong.push('letting go of 1 did not end the dodge');
      keys.reset();
      tap('Space', () => { if (!input.isHeld('dodge')) wrong.push('after a reset Space did not dodge'); });
    } finally { keys.reset(); input.reset(); }
    return wrong.join('; ');
  },
  'every use keeps a key of its own, whatever was saved': () => {
    const { keys, set } = fun, uses = ['walkTo', 'up', 'left', 'down', 'right', 'attack', 'dodge', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'interact', 'welcome', 'decline', 'inventory', 'map', 'book', 'stand', 'mute'];
    try {
      for (const saved of [{}, { 'dodge.0': 'KeyI' }, { 'dodge.0': 'ArrowUp', 'skill1.0': 'ArrowUp' }, { 'dodge.0': 5, 'skill2.0': 'Escape', nonsense: null }, { 'up.0': 'Mouse2', 'mute.0': 'KeyG' }]) {
        set('keys', saved);
        const all = uses.flatMap((u) => { const c = keys.of(u); if (!c.length) throw new Error(`${u} has no key after loading ${JSON.stringify(saved)}`); return c; }), twice = all.find((c, i) => all.indexOf(c) !== i);
        if (twice) return `${twice} does two things after loading ${JSON.stringify(saved)}`;
      }
    } catch (e) { return e.message; } finally { keys.reset(); }
  },
  'press once keeps attacking until the next press': () => {
    const { input, set } = fun, wrong = [], tap = () => { input.press('attack', 'desktop'); input.release('attack'); };
    try {
      set('pressToAttack', true);
      tap(); if (!input.isHeld('attack')) wrong.push('one press did not keep attacking');
      tap(); if (input.isHeld('attack')) wrong.push('a second press did not stop');
      tap(); input.paused = true; input.paused = false; if (input.isHeld('attack')) wrong.push('a menu did not stop it');
      set('pressToAttack', false);
      tap(); if (input.isHeld('attack')) wrong.push('it kept attacking with the setting off');
    } finally { set('pressToAttack', false); input.reset(); }
    return wrong.join('; ');
  },
  'less shake keeps the camera still': () => {
    const { combat, set, settings, THREE } = fun, before = settings.calm, at = new THREE.Vector3(0, 1, 0), wrong = [];
    try {
      for (const calm of [false, true]) {
        set('calm', calm); combat.clear();
        combat.impact(at, { power: 2 }); combat.jolt(new THREE.Vector3(0, -3, 0)); combat.update(1 / 60, 500);
        if (calm !== (combat.kick.length() === 0)) wrong.push(calm ? 'the camera still shook' : 'the camera did not move with the setting off');
      }
    } finally { set('calm', before); combat.clear(); }
    return wrong.join('; ');
  },
  'every use keeps a controller button of its own, whatever was saved': () => {
    const { buttons, set, settings } = fun, before = settings.buttons, uses = ['attack', 'dodge', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'interact', 'inventory', 'forms'];
    try { // some of these were saved when there were three abilities and one button was free
      for (const saved of [{}, { 'dodge.0': 6 }, { 'interact.0': 6, 'skill1.0': 4 }, { 'forms.0': 4, 'map.0': 11 }, { 'attack.1': 6, 'inventory.0': 10 }]) {
        set('buttons', saved);
        const all = uses.map((u) => buttons.at(u, 0));
        if (all.includes(null) || new Set(all).size < all.length) return `${JSON.stringify(saved)} gave ${all}`;
      }
    } finally { set('buttons', before); }
  },
};
