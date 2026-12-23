// Conversations: answers, memory, tasks, and what leaving early does. docs/DIALOGUE.md has the rules.
export const setup = () => { window.tryTalk = () => {
  const { quests: { talk }, input, hero } = fun, who = { pos: hero.pos.clone(), root: new fun.THREE.Group(), def: { name: 'Nell', height: 1.6 }, here: true };
  who.pos.x += 1.5;
  talk.task({ id: 'try', title: 'A try', why: 'Why.', aim: 'Aim.', reward: 'Nothing', taken: false, done: false, accept() {}, finish() {} });
  const did = [], key = (code) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  const task = (taken = false) => ({ id: 'try', title: 'A try', why: 'Why.', aim: 'Aim.', reward: 'Nothing', taken, done: false, accept: () => did.push(`accept${talk.close ? ' too early' : ''}`), finish: () => did.push(`finish${talk.close ? ' too early' : ''}`) });
  const story = {
    start: (m) => (m.has('nell.try') ? 'again' : 'hello'),
    parts: {
      hello: { say: ['One.', { text: 'Two.', face: 'sad' }], replies: [{ text: 'Why?', to: 'why' }, { text: 'Yes.', to: 'ask', remember: 'nell.try' }, { text: 'Hidden', when: () => false }, { text: 'Bye.', run: () => did.push('bye') }] },
      why: { say: ['Because.'], to: 'hello' },
      ask: { say: ['Will you?'], quest: 'try', no: 'fine' },
      fine: { say: ['Fine.'], run: () => did.push('fine') },
      again: { say: ['Back again.'], finish: 'try' },
    },
  };
  return { talk, input, who, did, key, task, story, texts: () => [...document.querySelectorAll('#converse .reply span')].map((e) => e.textContent).join('|'), words: () => document.querySelector('#converse .words').textContent, wait: (ms) => new Promise((r) => setTimeout(r, ms)) };
}; };

export default {
  'a conversation follows its answers and remembers them': async () => {
    const { talk, input, who, did, key, task, story, texts, words, wait } = window.tryTalk();
    const wrong = [], same = (what, got, want) => { if (got !== want) wrong.push(`${what}: "${got}" instead of "${want}"`); };
    const tell = () => talk.converse(who, story);
    talk.task(task());
    tell();
    same('first page', words() + texts(), 'One.Continue');
    if (!document.activeElement?.matches('#converse .reply')) wrong.push('the first answer is not selected when it opens');
    if (!input.paused) wrong.push('the hero can walk away in the middle of it');
    key('KeyT');
    same('answers', `${words()}${texts()}`, 'Two.Why?|Yes.|Bye.');
    key('KeyT'); same('a key pressed too soon', words(), 'Two.');
    await wait(320);
    key('Digit1'); same('first answer', words(), 'Because.');
    key('Space'); document.activeElement.click(); same('back at the question', words(), 'Two.');
    if (!document.querySelector('#converse .asked')) wrong.push('an answer already given looks new');
    await wait(320);
    same('what is selected after one answer', document.activeElement.querySelector('span').textContent, 'Yes.');
    key('KeyW'); key('KeyS'); key('KeyT'); same('walking key, then talk key', `${words()}${texts()}`, 'Will you?Accept|Not now');
    await wait(320);
    key('Digit2'); same('not now', words(), 'Fine.');
    key('Escape'); same('after leaving the last page', `${did}`, 'fine');
    if (talk.with || talk.close || input.paused) wrong.push('it does not end');
    if (!talk.memory.has('nell.try')) wrong.push('the answer was forgotten');
    did.length = 0;
    tell(); same('remembered', `${words()}${texts()}`, 'Back again.Thank you');
    key('KeyT'); same('thanks', `${did}`, 'finish');
    did.length = 0;
    talk.converse(who, { ...story, start: 'ask' }); key('Escape'); same('leaving an offer', `${did}`, '');
    talk.converse(who, { ...story, start: 'ask' }); await wait(320); key('Digit1'); same('accepting', `${did}`, 'accept');
    talk.task(task(true));
    talk.converse(who, { ...story, start: 'ask' }); same('a task done unasked', texts(), 'Goodbye'); key('Escape');
    talk.clear();
    return wrong.join('; ');
  },
  'remarks stay in a bubble, and nobody tells stories in a fight': async () => {
    const { talk, input, who, wait } = window.tryTalk();
    const press = () => { input.press('interact', 'desktop'); input.release('interact'); }, wrong = [], { danger } = talk;
    let lines = ['A remark.'], heard = 0;
    talk.clear();
    talk.add({ who, news: () => false, begin: () => ({ lines, then: lines.length > 1 ? () => heard++ : undefined }) });
    press(); if (!talk.with || talk.close || input.paused) wrong.push('one line opened the window');
    press(); if (talk.with) wrong.push('the bubble stays');
    lines = ['One.', 'Two.'];
    talk.danger = () => true; press(); if (talk.with) wrong.push('a conversation began in a fight');
    talk.danger = danger;
    press(); if (!talk.close) wrong.push('two lines did not open the window');
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); if (heard) wrong.push('leaving halfway counted as heard');
    press(); press(); press(); if (heard !== 1 || talk.with) wrong.push(`the last line was heard ${heard} times`);
    talk.clear();
    await wait(0);
    return wrong.join('; ');
  },
  'a pause moves on by itself, and a call from afar comes once': async () => {
    const { talk, input, who, key, words, wait } = window.tryTalk(), wrong = [], { danger } = talk, bubble = () => document.querySelector('#talk.on.call')?.textContent ?? '';
    const story = { start: 'a', parts: { a: { say: ['One.', { pause: 0.4, face: 'sad' }, 'Two.', 'Three.'] } } };
    talk.converse(who, story); key('KeyT'); if (words() !== '') wrong.push(`words in the pause: "${words()}"`);
    await wait(480); if (words() !== 'Two.') wrong.push(`after the pause: "${words()}"`);
    key('KeyT'); if (words() !== 'Two.') wrong.push('a key meant for the pause turned the next page');
    await wait(300); key('KeyT'); if (words() !== 'Three.') wrong.push(`then: "${words()}"`);
    key('Escape');
    talk.converse(who, story); key('KeyT'); key('KeyT'); if (words() !== 'Two.') wrong.push('a key does not skip the pause');
    key('Escape'); await wait(450); if (talk.with) wrong.push('the pause outlives the talk');
    talk.clear();
    const remember = `try.called${Math.random()}`;
    talk.add({ who, news: () => false, begin: () => ({ lines: ['Hm.'] }), calls: { line: 'You there!', remember } });
    talk.danger = () => true; talk.update(0); if (bubble()) wrong.push('called into a fight');
    talk.danger = () => false; talk.update(0); if (!bubble().includes('You there!')) wrong.push('no call');
    let used = 0; const tasks = talk.tasks; talk.tasks = [{ at: fun.hero.pos, height: 1, label: () => 'Turn', run: () => used++ }];
    talk.update(0); if (!bubble().includes('You there!')) wrong.push('a label hides what is called out');
    talk.press(); if (used !== 1) wrong.push('the key does nothing during a call');
    talk.tasks = tasks;
    talk.update(60); talk.update(0); if (bubble()) wrong.push('called twice');
    if (input.paused) wrong.push('the call stops the hero');
    talk.danger = danger; talk.clear();
    return wrong.join('; ');
  },
  'a controller answers and leaves': async () => {
    const { talk, input, who, story, words, wait, did } = window.tryTalk(), { hero } = fun, wrong = [], real = navigator.getGamepads, before = input.device;
    const pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    const step = () => input.update(hero.pos), tap = (b) => { for (const v of [1, 0]) { pad.buttons[b] = { pressed: !!v, value: v }; step(); } };
    try {
      talk.converse(who, { ...story, start: 'hello' }); step();
      tap(0); if (words() !== 'Two.') wrong.push(`A did not turn the page: "${words()}"`);
      await wait(320);
      tap(13); tap(0); if (words() !== 'Will you?' && words() !== 'Two.') wrong.push(`down and A answered "${words()}"`);
      if (words() === 'Two.') wrong.push('down and A did nothing');
      if (!talk.close) wrong.push('the talk ended by itself');
      tap(1); if (talk.with || input.paused) wrong.push('B did not leave');
      if (did.length) wrong.push(`leaving set off ${did}`);
    } finally {
      talk.clear();
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: real });
      step(); input.use(before); input.reset();
    }
    return wrong.join('; ');
  },
};
