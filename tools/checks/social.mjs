// Names, speech, chat, emotes and the menu that opens on someone. Same rules as combat.mjs: self-contained, and everything is put back afterwards.
const meet = (run) => `(async () => {
  const { social, hero, THREE } = fun, people = [];
  let clock = 500;
  const person = (id, x = 2, z = 0, more) => { const p = { id, name: id[0].toUpperCase() + id.slice(1), pos: new THREE.Vector3(hero.pos.x + x, hero.pos.y, hero.pos.z + z), level: 3, adventurer: true, ...more }; people.push(p); social.meet(p); return p; };
  const run = (s, x = 0) => { for (let i = 0; i < s * 30; i++) { social.move(1 / 30); hero.update(1 / 30, (clock += 1 / 30), new THREE.Vector3(x, 0, 0)); fun.quests.talk.update(1 / 30); social.update(1 / 30, false); } }; // nothing is drawn
  const lines = () => [...document.querySelectorAll('#chat li')].map((e) => e.textContent);
  const type = (text) => { fun.input.press('chat', 'desktop'); const i = document.querySelector('#chat input'); i.value = text; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); };
  hero.place(-4, 1.2, 0.35);
  fun.enemies.clear();
  try { return await (${run})({ social, hero, person, run, lines, type }); } finally { people.forEach((p) => social.part(p)); document.querySelector('.pick')?.remove(); social.body.stop(); run(0.5); }
})()`;

export default {
  'an adventurer is marked as played by the game, and a real person is not': meet(({ person, run }) => {
    person('wren', 4); person('dana', -4, 1, { adventurer: false });
    run(0.3);
    const [w, d] = ['Wren', 'Dana'].map((n) => [...document.querySelectorAll('#people .plate')].find((e) => e.textContent.includes(n)));
    if (!w?.querySelector('svg[aria-label="played by the game"]')) return 'Wren has no lantern by the name';
    if (!d || d.querySelector('svg')) return 'Dana should have a name without a lantern';
  }),
  'asked whether they are real, adventurers say what they are': meet(({ person, run, lines, type }) => {
    for (const id of ['wren', 'marlow', 'pip']) {
      const p = person(id);
      type('Are you a real person?');
      run(3);
      if (!/lantern|game/i.test(lines().at(-1))) return `${id} answered: ${lines().at(-1)}`;
      fun.social.part(p);
    }
  }),
  'typed text is never read as markup': meet(({ run, type, lines }) => {
    type('<img src=x onerror="window.hacked = 1"><b>hi</b>');
    run(0.2);
    if (document.querySelector('#chat img, #people img') || window.hacked) return 'Markup from the chat reached the page';
    if (!lines().at(-1).includes('<img')) return `The line was changed: ${lines().at(-1)}`;
  }),
  'letters typed in the chat are not orders': meet(({ hero, run, type }) => {
    fun.input.press('chat', 'desktop');
    const i = document.querySelector('#chat input'), at = hero.pos.clone();
    if (document.activeElement !== i) return 'Opening the chat does not put the cursor in it';
    let acted = 0; const off = fun.input.on('attack', () => { acted++; });
    for (const c of ['KeyD', 'KeyF', 'KeyI', 'Digit1']) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', code: c, bubbles: true }));
    run(0.5);
    off();
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    if (acted || hero.pos.distanceTo(at) > 0.05 || document.querySelector('.ui-screen:not([hidden])')) return 'The hero or a screen reacted to typing';
    if (document.querySelector('#chat.open')) return 'Escape left the chat open';
  }),
  'talking to an adventurer opens a menu, and offers from elsewhere are in it': meet(({ social, person, run }) => {
    const p = person('bram', 1.5), seen = [];
    social.on('attend', (e) => { if (e.person === p) seen.push(e.on); });
    let invited = null;
    social.offer({ id: 'test', label: 'Test offer', when: (q) => q.id === 'bram', run: (q) => { invited = q; } });
    run(0.2);
    fun.input.press('interact', 'desktop');
    const b = [...document.querySelectorAll('[data-screen="person"] button')].find((e) => e.textContent.includes('Test offer'));
    if (!b) return 'No menu with the offer opened';
    b.click();
    social.offer({ id: 'test', label: 'Test offer', when: () => false, run() {} });
    if (invited !== p || seen.join() !== 'true,false') return `Offer ran for ${invited?.id}, attention went ${seen}`;
    if (fun.input.paused) return 'The hero still takes no orders after the menu closed';
  }),
  'a wave is answered, and walking ends a gesture': meet(({ social, hero, person, run }) => {
    const shown = [], p = person('clover', 3, 0, { perform: (e) => shown.push(e) });
    social.emote(social.you, 'wave');
    if (!hero.staged) return 'The hero does not wave';
    run(2.5);
    if (shown[0] !== 'wave') return `Clover did not wave back: ${shown}`;
    if (hero.staged) return 'The wave never ended';
    social.emote(social.you, 'sit');
    run(2);
    if (!hero.staged) return 'Sitting ended by itself';
    run(0.8, 1);
    if (hero.staged) return 'The hero slides along sitting down';
  }),
  'every topic has something to say, nothing repeats soon, and no line has a gap in it': meet(({ social }) => {
    const { writer } = social, facts = { level: 4, item: 'a warm cloak', boss: 'the Gatewarden', count: 9, chests: 7, next: 'Bellfrost' }, last = [];
    for (const id of ['wren', 'tobin', 'hazel', 'bram', 'juniper', 'alder', 'pip', 'marlow', 'clover', 'rook', 'linnet', 'fen', 'somebody'])
      for (const topic of ['greet', 'bye', 'idle', 'fight', 'won', 'elite', 'boss', 'loot', 'hurt', 'fell', 'helped', 'level', 'town', 'trade', 'weather', 'join', 'yes', 'no', 'leave', 'thanked', 'askedHow', 'askedWay', 'askedReal', 'unsure', 'waved']) {
        const line = writer.line(id, topic, facts);
        if (!line || /[{}]|undefined|\u2014/.test(line)) return `${id} on ${topic}: ${line}`;
        if (writer.line(id, topic, {})?.includes('{')) return `${id} on ${topic} leaves a gap without facts`;
      }
    for (let i = 0; i < 9; i++) last.push(writer.line('somebody', 'idle'));
    if (new Set(last).size < 9) return `Small talk repeats within nine lines: ${last}`;
    for (const reason of ['busy', 'level', 'tired', 'mood', 'full']) if (!writer.line('fen', 'no', { reason })) return `No answer for "${reason}"`;
  }),
  'nobody shares a seat': `(async () => {
    const { Haunts } = await import('/src/social/haunts.ts').catch(() => ({}));
    if (!Haunts) return; // the built game has no separate files
    const h = new Haunts([{ x: 0, z: 0, heading: 0, kind: 'bench' }, { x: 1, z: 0, heading: 0, kind: 'bench' }]);
    const a = h.take('a', 'bench', { x: 0, z: 0 }), b = h.take('b', 'bench', { x: 0, z: 0 });
    if (!a || !b || a === b || h.take('c', 'bench', { x: 0, z: 0 })) return 'Two people hold one seat';
    h.free('a');
    if (h.take('c', null, { x: 0, z: 0 }) !== a) return 'A free seat stays taken';
  })()`,
};
