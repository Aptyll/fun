// The next step on screen, villages that stay lit, and quests that are asked for and finished.
const LANDS = { bellfrost: ['bell', 4], moonwater: ['water', 3], reach: ['ship', 4], glasswood: ['glass', 3] };

/** Runs a check on an empty quest log, and puts the saved one back. Checks travel to the page as text, so this one joins them there. */
const fresh = (run) => `(async () => {
  const LANDS = ${JSON.stringify(LANDS)}, { log, talk: { memory } } = fun.quests, was = structuredClone(log.all), told = memory.all;
  log.all = {}; memory.all = new Set([...told, 'barnaby.met']); // before that the guide is silent
  try { return await (${run})(fun); } finally { log.all = was; memory.all = told; log.save(); }
})()`;

/** Runs a check that walks into other lands. The hero comes back to where they were. */
const withVillage = (run) => fresh(`async (fun) => {
  const { hero, quests, input } = fun, from = places.world.map.id;
  const go = async (map) => { await fun.travel(map); await quests.everyone(); fun.enemies.clear(); };
  const press = () => { input.press('interact', 'desktop'); input.release('interact'); };
  // talks to someone, giving these answers in order where they are offered, and otherwise the last one; says what was heard
  const speak = (who, ...answers) => {
    const f = quests.folk.find((f) => f.def.name === who), said = [], { talk } = quests;
    if (!f) return who + ' is not here';
    hero.place(f.pos.x + 1, f.pos.z + 1.4, 0); press();
    for (let i = 0; i < 40 && talk.with; i++) {
      said.push(talk.lines[0]);
      if (!talk.chat) { press(); continue; }
      const { choices } = talk.chat;
      (choices.find((c) => c.text === answers[0] && answers.shift()) ?? choices[choices.length - 1]).pick();
      talk.settle();
    }
    return talk.with ? who + ' never stops talking' : said.join(' ');
  };
  let t = 100;
  const wait = (s) => { for (let i = 0; i < s * 30; i++) { places.world.village?.update(1 / 30, t); quests.update(1 / 30, (t += 1 / 30)); } };
  // watches the scene that has just been asked for to its end, as a player would, and then walks a few steps; says what went wrong
  const watch = async () => {
    const { stage, THREE } = fun, none = new THREE.Vector3(), faults = [], hear = (e) => faults.push(e.message);
    addEventListener('error', hear);
    try {
      for (let i = 0; i < 200 && !stage.view(); i++) await new Promise((r) => setTimeout(r, 50));
      if (!stage.view()) return 'The scene never began';
      const names = quests.folk.map((f) => f.def.name);
      if (new Set(names).size !== names.length) return 'Somebody is there twice: ' + names;
      for (let i = 0; i < 90 * 30 && stage.on; i++) { t += 1 / 30; hero.update(1 / 30, t, stage.steer ?? none); quests.update(1 / 30, t); stage.update(1 / 30, t); }
      await new Promise((r) => setTimeout(r));
      if (faults.length) return 'The game reported: ' + faults[0];
      if (stage.on) return 'The scene never ended (' + stage.t.toFixed(1) + ' s)';
      if (input.paused || document.documentElement.dataset.scene !== undefined) return 'The player does not get the hero back';
      const { x, z } = hero.pos;
      for (let i = 0; i < 30; i++) hero.update(1 / 60, (t += 1 / 60), new THREE.Vector3(-1, 0, 0.5).normalize());
      return Math.hypot(hero.pos.x - x, hero.pos.z - z) < 0.5 ? 'The hero cannot walk' : '';
    } finally { removeEventListener('error', hear); }
  };
  const had = quests.talk.memory.all; quests.talk.memory.all = new Set();
  fun.found.fill([]);
  try { return await (${run})({ ...fun, go, speak, press, wait, watch, free: () => fun.found.add('boss/gatewarden'), p: () => quests.log.of('hearthwick') }); }
  finally { quests.talk.memory.all = had; fun.found.fill([]); await fun.travel(from); }
}`);

export default {
  'somebody who calls from beyond the picture does not cover the next step': fresh(({ quests, hero }) => {
    const { talk } = quests, guide = document.querySelector('#tracker'), had = guide.className, lines = [...guide.children], words = lines.map((e) => e.textContent), box = document.querySelector('#talk');
    lines.forEach((e) => { e.textContent = 'Somebody waits by the lamp'; });
    guide.classList.add('on');
    let wrong = '';
    for (const [x, z] of [[40, -40], [60, -20], [20, -60]]) {
      talk.call({ pos: hero.pos.clone().add({ x, y: 0, z }), def: { name: 'Barnaby', height: 1.6 } }, 'Hello there! Wait a moment, will you? The road is dark from here on.');
      talk.update(0);
      const a = box.getBoundingClientRect(), b = guide.getBoundingClientRect();
      if (!box.classList.contains('on')) wrong = 'The call did not show';
      else if (a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top) wrong = `Called from ${x}, ${z}, it lies over the guide`;
    }
    talk.update(99); talk.update(0);
    guide.className = had; lines.forEach((e, i) => { e.textContent = words[i]; });
    return wrong;
  }),
  'every step of every land says what to do and why': fresh(({ quests }) => {
    const was = quests.map, seen = new Set();
    try {
      for (const [map, [id, done]] of Object.entries(LANDS)) for (let step = 0; step <= done; step++) {
        quests.map = map;
        quests.log.of(id).step = step;
        const g = quests.goal;
        if (!g?.aim || !g.why) return `${map} says nothing at step ${step}`;
        if (g.aim.length > 60 || g.why.length > 80) return `${map}, step ${step}: too long to read at a glance`;
        if (seen.has(g.aim)) return `${map}, step ${step} repeats "${g.aim}"`;
        seen.add(g.aim);
      }
      quests.map = 'nowhere';
      if (quests.goal) return 'A land without a quest shows a step';
    } finally { quests.map = was; }
  }),

  'the step on screen follows the quest and steps back in a fight': fresh(({ quests, tracker, set }) => {
    const view = document.querySelector('#tracker'), first = quests.goal, look = (fighting = false) => { tracker.update(1, quests.goal, fighting); return view.className; };
    if (look() !== 'on new' || !view.textContent.includes(first.aim) || !view.textContent.includes(first.why)) return `It shows "${view.textContent}" (${view.className})`;
    if (look(true) !== 'on quiet') return 'It stays bright in a fight';
    for (let i = 0; i < 20; i++) look();
    if (view.className !== 'on known') return 'It never settles';
    quests.log.of('hearthwick').found.push(1); // within sight of the gate
    if (look() !== 'on new' || view.textContent.includes(first.aim)) return 'It did not change with the quest';
    set('tracker', false);
    const off = look();
    set('tracker', true);
    if (off) return 'It cannot be switched off';
  }),

  'a village stays lit, and is told once': fresh(({ quests, villages }) => {
    const heard = [], stop = [villages.onVillageLit((m) => heard.push(m, villages.villageLit(m))), villages.onHome((p) => heard.push(p))];
    try {
      if (villages.villageLit('hearthwick')) return 'It is lit in a new game';
      villages.lightVillage('hearthwick'); villages.lightVillage('hearthwick'); villages.bringHome('oswin');
      if (heard.join() !== 'hearthwick,true,oswin') return `Listeners heard: ${heard.join()}`;
      const saved = new quests.log.constructor();
      if (!saved.reached('village:hearthwick', 1) || !saved.reached('home:oswin', 1)) return 'It was not saved';
      if (villages.villageLit('bellfrost') || villages.isHome('nobody')) return 'Asking about others says yes';
      if (Object.keys(quests.log.all).length !== 2) return 'Asking left something in the save';
    } finally { stop.forEach((f) => f()); }
  }),

  'a favour is given once, also when it was never accepted': fresh(({ quests, quest }) => {
    let gains = 0;
    const plan = { id: 'check:favour', title: '', why: '', aim: '', reward: '' }, make = () => quest(quests.log, plan, () => gains++), q = make();
    if (q.taken || q.done) return 'It starts as taken';
    q.finish(); q.finish(); q.accept();
    if (!q.done || gains !== 1) return `Done: ${q.done}, given ${gains} times`;
    if (!make().done || gains !== 2) return 'The next visit forgets it';
  }),

  'before the gate: a voice counts once, and whoever sits down by the duck is remembered': withVillage(async ({ go, press, wait, free, quests, hero, boss, social }) => {
    await go('autumn');
    const { talk } = quests, { memory } = talk, heard = [], call = talk.call, step = (s) => { for (let i = 0; i < s * 30; i++) { social.move(1 / 30); hero.update(1 / 30, i / 30, hero.vel.clone().set(0, 0, 0)); boss.update?.(1 / 30, i / 30); wait(1 / 30); } };
    memory.add('barnaby.met');
    talk.call = function (who, line, s) { heard.push(line); return call.call(this, who, line, s); };
    try {
      hero.place(-39, 6.5, 0); wait(25);
      if (heard.length !== 3 || !heard[0].includes('eight') || !heard[2].includes('ten')) return `The voice counts: ${heard.join(' ')}`;
      hero.place(-44.1, 7.7, 0); talk.shout = null; wait(0.1);
      if (!talk.taken) return 'There is no place to sit down';
      press(); step(1);
      if (social.showing !== 'sit') return 'The hero does not sit';
      heard.length = 0; step(31);
      if (heard.length !== 2) return `While sitting: ${heard.join(' / ')}`;
      if (boss.now && boss.now.state !== 'asleep') return 'The Gatewarden woke beside somebody who sits';
      if (Math.sin(hero.heading) > -0.9) return 'The hero looks away from the gate';
      social.body.stop(); step(0.5);
      free(); heard.length = 0;
      hero.place(-50, 6, 0); wait(1); wait(8);
      if (heard.length !== 1) return `Freed, the Gatewarden says: ${heard.join(' / ')}`;
      heard.length = 0; await go('autumn'); hero.place(-50, 6, 0); wait(1); hero.place(-41, 7, 0); wait(9);
      return heard.length ? `Said again: ${heard.join(' / ')}` : '';
    } finally { delete talk.call; }
  }),

  'what Linden did: Nell asks once, both answers are remembered, and no guide points to it': withVillage(async ({ go, speak, wait, quests, villages }) => {
    for (const answer of ['He saw the gate shut. He ran.', 'Ask him.']) {
      quests.talk.memory.all = new Set(['nell.met']); villages.lightVillage('hearthwick'); await go('hearthwick'); wait(1);
      const { talk } = quests, asks = () => talk.people.filter((s) => s.news?.()).map((s) => s.who.def.name).join();
      speak('Nell', 'I’ll look for him.');
      if (asks().includes('Nell')) return 'Nell asks before the hero knows anything';
      if (!speak('Linden', 'Why don’t you go in?', 'They’d want to know.').includes('first')) return 'Linden does not tell';
      if (!asks().includes('Nell')) return 'Nell does not ask';
      wait(0.1);
      const nell = quests.folk.find((f) => f.def.name === 'Nell').pos;
      if (quests.mark && Math.hypot(quests.mark.x - nell.x, quests.mark.z - nell.z) < 3) return 'The guide points to it';
      if (!speak('Nell', answer).includes('Did he say why')) return 'Nell asks something else';
      if (asks().includes('Nell') || speak('Nell').includes('Did he say why')) return 'Nell asks twice';
      const first = speak('Linden');
      await go('hearthwick'); wait(1);
      if (speak('Linden') === first) return 'Linden says the same on a later visit';
      const one = speak('Barnaby'), two = speak('Barnaby');
      if (one === two || !two.includes('soup')) return `Barnaby: ${one} / ${two}`;
    }
    return '';
  }),

  'the dark village: thumps that stop at a knock, then silence, then Nell': withVillage(async ({ go, free, press, wait, speak, quests, hero, sounds, social }) => {
    await go('hearthwick');
    const { talk } = quests, nell = quests.folk.find((f) => f.def.name === 'Nell'), heard = [], play = sounds.play, h = places.world.village.def.homes.find((h) => h.id === 'foxes').door;
    sounds.play = (name) => { heard.push(name); };
    const thumps = (n) => { heard.length = 0; for (let i = 0; i < n; i++) nell.onStrike?.(); return heard.filter((s) => s === 'dough.village').length; };
    const step = (s) => { for (let i = 0; i < s * 30; i++) { social.move(1 / 30); hero.update(1 / 30, i / 30, hero.vel.clone().set(0, 0, 0)); wait(1 / 30); } };
    try {
      wait(8);
      if (!thumps(12)) return 'Nothing is heard in the dark';
      if (quests.goal || talk.shout || quests.mark) return 'Something explains the sound';
      hero.place(h.x, h.z, h.heading); wait(0.1); press();
      heard.length = 0; step(1.3);
      if (heard.filter((s) => s === 'knock.village').length !== 3) return `Knocked: ${heard}`;
      const off = Math.cos(hero.heading - h.heading);
      if (off > -0.95) return 'The hero knocks at the air';
      if (thumps(12)) return 'The thumping goes on after the knock';
      if (!talk.memory.has('hearthwick.knocked')) return 'The knock is forgotten';
      step(3);
      if (!thumps(12)) return 'The thumping never comes back';
      free(); hero.place(nell.pos.x, nell.pos.z + 1.6, Math.PI); if (talk.chore()) return `Beside Nell the button says: ${talk.chore().label()}`;
      hero.place(0.5, 14, Math.PI); wait(1);
      if (thumps(12)) return 'She does not hear the hero come';
      if (talk.shout || quests.goal) return 'No silence before she calls';
      wait(2.5);
      if (talk.shout?.who !== nell) return 'Nell does not call';
      if (!quests.goal) return 'The guide stays silent after her call';
      // with the talk key alone, as somebody who only taps through: it comes to its end, and the last press does not begin it again
      hero.place(nell.pos.x + 1, nell.pos.z + 1.4, 0); press();
      const lines = []; let taps = 0;
      for (; taps < 40 && talk.with; taps++) {
        lines.push(talk.chat?.page.text);
        await new Promise((r) => setTimeout(r, 300)); // longer than the window waits before it takes an answer
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT', bubbles: true, cancelable: true }));
      }
      if (talk.with) return `Tapping the talk key never ends the talk with Nell: ${lines.slice(-6).join(' ')}`;
      if (new Set(lines.filter(Boolean)).size !== lines.filter(Boolean).length) return `Tapping the talk key hears something twice: ${lines.join(' ')}`;
      const { lamp } = places.world.village, dx = nell.pos.x - lamp.x, dz = nell.pos.z - lamp.z, d = Math.hypot(dx, dz);
      for (const k of [2.9, d - 0.9, d + 0.9]) { hero.place(lamp.x + dx / d * k, lamp.z + dz / d * k, 0); wait(0.1); if (Math.hypot(hero.pos.x - lamp.x, hero.pos.z - lamp.z) < places.world.map.village.near && !/^Light/.test(talk.chore()?.label() ?? '')) return `Nell has said "You do it", but ${k.toFixed(1)} m from the lamp the button does not light it`; }
      wait(0.1);
      hero.place(h.x, h.z, h.heading);
      return talk.taken ? 'One can still knock after meeting her' : thumps(12) ? 'The thumping goes on after they have met' : '';
    } finally { sounds.play = play; }
  }),

  'Hearthwick, in the order of the road: Barnaby, the Gatewarden, the lamp, Nell': withVillage(async ({ go, speak, press, wait, watch, free, p, quests, hero, villages }) => {
    const aims = [], note = () => aims.push(quests.goal?.aim), health = hero.health.max;
    await go('autumn'); hero.place(3.7, -2.2, 0); wait(0.1);
    if (quests.goal || quests.mark) return 'The guide explains the road before Barnaby does';
    if (places.world.rest !== 0) return 'The teleporter is dim although the hero stands by it';
    hero.place(8, 6.5, 0); wait(0.1);
    if (places.world.rest !== 1) return 'The teleporter outshines the lamp the hero should walk to';
    if (!speak('Barnaby', 'What happened here?', 'How did you get out?', 'I’ll light the lamp.', 'Accept').includes('shut') || p().step !== 1) return 'Barnaby did not give the task';
    wait(0.1); note();
    if (places.world.rest !== 0) return 'The teleporter stays dim after Barnaby';
    if (!quests.mark) return 'No place to mark on a map';
    hero.place(-44, 6, 0); wait(0.1); note();
    if (!speak('Barnaby').includes('West')) return 'Barnaby does not say where to go';
    free(); note();
    if (!speak('Barnaby').includes('gate open')) return 'Barnaby does not notice the open gate';
    await go('hearthwick'); wait(1);
    if (quests.goal || quests.talk.shout) return 'Somebody talks before the player has looked at the dark village';
    hero.place(0.5, 14, Math.PI); wait(3.3); note();
    const v = places.world.village;
    hero.place(v.lamp.x + 1, v.lamp.z + 1, 0); press();
    if (!villages.villageLit('hearthwick')) return 'The lamp did not take the flame';
    if (v.lit) return 'It burned before it caught';
    if (fun.events.g.quiet()) return 'World events still wait although the lamp is lit';
    if (quests.goal) return 'The guide talks over the lighting';
    const fault = await watch();
    if (fault) return `After the scene of the lamp: ${fault}`;
    if (!v.awake) return 'The village did not wake';
    wait(1);
    if (quests.goal) return 'The next task talks over the homecoming';
    if (!['Corin', 'Posy', 'Linden'].every((n) => quests.folk.some((f) => f.def.name === n))) return `On the first evening only these are home: ${quests.folk.map((f) => f.def.name)}`;
    wait(4);
    if (hero.health.max !== health + 20) return `Health went from ${health} to ${hero.health.max}`;
    note();
    const asks = () => quests.talk.people.filter((s) => s.news?.()).map((s) => s.who.def.name).join();
    if (asks() !== 'Nell') return `These ask for attention first: ${asks()}`;
    if (!speak('Nell', 'I’ll look for him.').includes('Oswin')) return 'Nell did not speak of Oswin';
    wait(0.1);
    if (p().step !== 2) return 'Nell did not ask about Oswin';
    note();
    if (new Set(aims).size !== 6 || aims.some((a) => !a)) return `The guide said: ${aims.join(' / ')}`;
    if (!quests.log.restored('hearthwick') || !quests.log.restored('autumn')) return 'The travel map shows it dark';
    await go('hearthwick');
    if (!places.world.village.awake) return 'It is dark again on the next visit';
    if (!quests.folk.some((f) => f.def.name === 'Barnaby')) return 'Barnaby never came home';
    await go('autumn');
    if (quests.folk.length) return 'Barnaby is in two places';
  }),

  'Hearthwick first, by portal: the lamp says what is missing, and nothing is lost': withVillage(async ({ go, speak, press, wait, free, p, quests, hero, villages, stage }) => {
    await go('hearthwick');
    const v = places.world.village, atLamp = () => { hero.place(v.lamp.x + 1, v.lamp.z + 1, 0); press(); };
    atLamp();
    if (villages.villageLit('hearthwick')) return 'It burns without its wick';
    if (!quests.talk.shout?.line.includes('wick')) return 'Nobody says why it does not burn';
    quests.talk.update(0);
    if (!document.querySelector('#talk').textContent.includes('wick, love')) return 'The words about the wick are hidden behind the label of the lamp';
    wait(5);
    if (!speak('Nell', 'What happened here?', 'I’ve come to light the lamp.', 'Accept').includes('Gatewarden') || p().step !== 1) return 'Nell does not say who has the wick';
    wait(6);
    if (!quests.goal.why.includes('Amber Cliffs')) return `The guide says "${quests.goal.aim}"`;
    free();
    atLamp();
    if (!villages.villageLit('hearthwick')) return 'It did not burn with the wick';
    for (let i = 0; i < 200 && !stage.view(); i++) await new Promise((r) => setTimeout(r, 50));
    stage.finish(true); // skipped at its first second
    await go('hearthwick');
    if (!places.world.village.awake) return 'Leaving during the lighting lost it';
    if (!quests.goal.aim.includes('Nell')) return 'After leaving, nobody sends the hero to Nell';
  }),

  'an old save that lit the road and freed the Gatewarden still gets to light Hearthwick': withVillage(async ({ go, speak, free, quests, hero, villages }) => {
    Object.assign(quests.log.of('road'), { step: 2, found: [0, 1, 2, 3] });
    free();
    await go('autumn');
    if (places.world.flame.slice(0, 4).some((f) => f.value < 1)) return 'The lamps they lit went out';
    if (!speak('Barnaby', 'I’ll light the lamp.', 'Accept').includes('gate open')) return 'Barnaby does not know that the gate is open';
    if (villages.villageLit('hearthwick') || !quests.goal.aim.includes('Hearthwick')) return 'It is not sent to the village';
  }),
};
