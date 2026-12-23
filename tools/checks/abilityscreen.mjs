// The ability screen: what a player who has never seen it wants to do, done with mouse, keys and controller, counting the presses. And the yard behind it.

/** Runs before the checks of every file. */
export const setup = () => {
  /** The screen on a hero with this much experience. Everything is put back afterwards. */
  window.withAbilities = async (earned, run) => {
    const { hero, abilities, practice } = fun, { forms } = hero;
    let root;
    const size = document.head.appendChild(document.createElement('style')); size.textContent = '[data-screen=abilities] { inset: 0 auto auto 0 !important; width: 1400px !important; height: 900px !important; }'; // the check's window is tiny
    forms.fill({ earned });
    let presses = 0;
    const at = () => document.activeElement, find = (q) => root.querySelector(q);
    try {
      abilities.toggle();
      root = document.querySelector('[data-screen=abilities]'); // in the page once it has been opened
      return await run({
        hero, forms, practice, root, find, at, presses: () => presses,
        mouse: (q) => { presses++; const e = find(q); e.dispatchEvent(new PointerEvent('pointerenter')); e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); },
        key: (code) => { presses++; if (at().dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })) && code === 'Enter') at().click(); },
      });
    } finally { if (root && !root.hidden) abilities.toggle(); size.remove(); forms.fill(null); }
  };
};

export default {
  'make your spin bigger, then undo it: one press each with the mouse': () => withAbilities(60, ({ forms, find, mouse, root }) => {
    if (find('.path h3').textContent !== 'Spin') return `It opened on ${find('.path h3').textContent}`;
    if (find('.card[aria-pressed=true], .card.shown')) return 'Something looks chosen before the player chose';
    mouse('[data-choice=sweep]');
    if (!forms.has('sweep')) return 'The click did not take it';
    if (root.querySelectorAll('.tile:not([hidden]) .spark:not([hidden])').length) return 'A spark still asks for a choice there is nothing left for';
    mouse('[data-undo]');
    if (forms.has('sweep') || forms.sparks !== 1) return 'Undo did not give the choice back';
    if (!find('[data-undo]').hidden) return 'Undo is still offered with nothing to undo';
  }),
  'the same with keys, and with an ability found by its own key': () => withAbilities(60, ({ forms, find, key, presses, at }) => {
    key('ArrowUp'); key('Enter');
    if (!forms.has('sweep')) return `Two presses did not take the first choice (on "${at().textContent}")`;
    key('ArrowRight');
    if (at().dataset.choice !== 'unbroken') return `Right went to "${at().textContent}"`;
    key('Enter');
    if (!forms.has('unbroken') || forms.has('sweep')) return 'The other choice was not swapped in';
    key('Digit2');
    if (find('.path h3').textContent !== 'Ember wave') return `Its key showed ${find('.path h3').textContent}`;
    key('ArrowLeft');
    if (find('.path h3').textContent !== 'Leap') return 'Left did not go to the ability beside it';
    if (presses() !== 6) return `It took ${presses()} presses`;
  }),
  'a controller chooses, swaps, undoes and leaves': () => withAbilities(60, ({ forms, root, hero }) => {
    const { input } = fun, real = navigator.getGamepads, before = input.device, wrong = [];
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } }, [A, B, X, UP, LEFT, RIGHT] = [0, 1, 2, 12, 14, 15];
    try {
      step(); tap(RIGHT); // the first press only wakes the controller
      tap(LEFT); tap(LEFT); tap(LEFT);
      if (root.querySelector('.path h3').textContent !== 'Spin') wrong.push(`left ended on ${root.querySelector('.path h3').textContent}`);
      if (!root.querySelector('.tile .key').querySelector('svg')) wrong.push('the bar does not show its buttons');
      tap(A); tap(A); if (!forms.has('sweep')) wrong.push(`A twice did not take the first choice (on "${document.activeElement.textContent}")`);
      tap(RIGHT); tap(A); if (!forms.has('unbroken')) wrong.push('right and A did not swap');
      tap(X); if (!forms.has('sweep')) wrong.push(`X did not bring the first one back (on "${document.activeElement.textContent}")`);
      tap(UP); tap(B); if (!root.hidden) wrong.push('B did not leave');
    } finally { Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real }); step(); input.use(before); input.reset(); }
    return wrong.join('; ');
  }),
  'it says when the next choice comes, and what is not learned yet': () => withAbilities(0, ({ find, root }) => {
    if (find('.step h4').textContent !== 'Level 2') return `The first step says "${find('.step h4').textContent}"`;
    if (!/Level3/.test(find('.tile[data-place=guard]').textContent)) return 'The guard does not say when it comes';
    if (root.querySelector('.head p').textContent) return 'It asks for a choice there is not';
  }),
  'several sparks in a row stay on one key, and the next step opens': () => withAbilities(430000, ({ forms, find, key, mouse, at, root }) => {
    const had = forms.sparks;
    key('ArrowUp'); key('Enter');
    if (find('.path h3').textContent !== 'Spin') return `It went on to ${find('.path h3').textContent}`;
    key('ArrowDown');
    if (!at().closest('.step.open')) return `The next step is not one press away (on "${at().textContent}")`;
    key('Enter');
    if (forms.touch('whirl') !== 'touch.alight' || forms.sparks !== had - 2) return 'Two more presses did not give it a touch';
    if (root.querySelectorAll('.back').length !== 1) return 'Not exactly one spark can be taken back';
    mouse('.back');
    if (forms.lit('around') !== 1 || forms.sparks !== had - 1) return 'Take back did not give one spark back';
    key('Backspace'); key('Backspace');
    if (forms.touch('whirl') || !forms.has('sweep')) return 'Undo did not go back one by one';
  }),
  'a new player who only watches is shown each choice in turn, and none is taken': () => withAbilities(60, ({ forms, practice, root }) => {
    const draw = fun.pipe.render, seen = [];
    fun.pipe.render = () => {};
    try { for (let i = 0; i < 60 * 16; i++) { practice.frame(1 / 60); const id = root.querySelector('.card.shown')?.dataset.choice ?? 'plain'; if (seen.at(-1) !== id) seen.push(id); } } finally { fun.pipe.render = draw; }
    if (!`${seen}`.startsWith('plain,sweep,unbroken,plain')) return `He showed ${seen.join(', ')}`;
    if (forms.lit('around') || forms.sparks !== 1) return 'Watching placed the spark';
  }),
  'a second ability is pointed out where it is chosen, until it is taken': () => withAbilities(7100, ({ forms, mouse, root }) => {
    const put = [...root.querySelectorAll('.two .chip')].find((c) => c.dataset.choice.endsWith('watchfire'));
    if (!put?.querySelector('.spark')) return 'Nothing points at the Watchfire';
    if (forms.offered) return 'It still counts as not seen';
    mouse(`[data-choice="${put.dataset.choice}"]`);
    if (!forms.list.some((a) => a.move === 'watchfire')) return 'One press did not put it on the key';
    if (root.querySelector('.chip .spark')) return 'It is still pointed out after it was taken';
  }),
  'an ability nobody uses does not hide the sparks that come after it': () => {
    const { forms } = fun.hero, note = document.getElementById('newability');
    try {
      forms.fill({ earned: 160 });
      if (note.offsetHeight > 60 || note.offsetWidth < 100) return `The line is ${note.offsetWidth} by ${note.offsetHeight}: another screen's style reaches it`;
      if (!note.textContent.includes('Ember guard')) return `At level 3 it said "${note.textContent}"`;
      forms.fill({ earned: 360 });
      if (!note.textContent.includes('2 sparks')) return `At level 4 it said "${note.textContent}"`;
      forms.fill({ earned: 710 });
      if (!note.textContent.includes('Falling star')) return `At level 5 it said "${note.textContent}"`;
      forms.fill({ earned: 360 }); forms.take('around', 'sweep'); forms.take('ahead', 'fan');
      if (!note.textContent.includes('Ember guard')) return `With every spark placed it said "${note.textContent}"`;
    } finally { forms.fill(null); }
  },
  'a double click makes one choice, not two': () => withAbilities(430000, ({ forms, root }) => {
    for (const detail of [1, 2]) root.querySelector('.card').dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    if (forms.lit('around') !== 1) return `It lit ${forms.lit('around')} steps`;
  }),
  'the bar follows changed keys': () => withAbilities(60, ({ find }) => {
    const { keys } = fun, was = keys.at('skill2', 0);
    try { keys.give('skill2', 0, 'KeyG'); return find('.tile[data-place=arrive] .key').textContent === 'G' ? undefined : `It shows ${find('.tile[data-place=arrive] .key').textContent}`; } finally { keys.give('skill2', 0, was); }
  }),
  'every ability and choice shows itself, over and over, without touching the game': () => withAbilities(1e9, ({ hero, forms, practice }) => {
    const { yard } = practice, wrong = [], blows = [], real = [];
    fun.fight.on('hit', (h) => real.push(h));
    yard.fight.on('hit', (h) => { if (h.target !== yard.hero) blows.push(h); });
    const draw = fun.pipe.render, then = { x: hero.pos.x, z: hero.pos.z, energy: hero.energy.current, health: hero.health.current, foes: yard.hero === hero };
    fun.pipe.render = () => {};
    try {
      for (const a of forms.list) for (const id of [undefined, ...forms.path(a.role).flatMap((s) => s.options.map((o) => o.id))]) {
        practice.show(a.role, a, forms.save(), id);
        let rounds = 0, was = 0;
        blows.length = 0;
        for (let i = 0; i < 60 * 14 && !rounds; i++) { practice.frame(1 / 60); if (yard.t < was) rounds++; was = yard.t; }
        if (rounds < 1) wrong.push(`${a.name} ${id ?? ""} did not start over within 14 s`);
        if (!blows.length && a.role !== 'dodge') wrong.push(`${a.name} ${id ?? ""} struck no target`);
      }
    } finally { fun.pipe.render = draw; }
    if (real.length || then.foes || hero.pos.x !== then.x || hero.pos.z !== then.z || hero.energy.current !== then.energy || hero.health.current !== then.health) wrong.push('the game changed meanwhile');
    return wrong.join('; ');
  }),
  'leaving the screen puts everything back': async () => {
    const time = fun.U.uTime.value;
    await withAbilities(60, ({ practice }) => { const draw = fun.pipe.render; fun.pipe.render = () => {}; practice.frame(1 / 60); fun.pipe.render = draw; });
    const { hero, practice, U } = fun;
    if (practice.on || !hero.root.visible || !hero.effects.visible) return 'The hero stayed hidden';
    if (U.uTime.value !== time) return 'The clock moved on';
    if (practice.yard.hero.root.parent.parent) return 'The other hero is still there';
  },
};
