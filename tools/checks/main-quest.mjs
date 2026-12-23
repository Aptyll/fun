// The next step on screen, villages that stay lit, and quests that are asked for and finished.
const LANDS = { autumn: ['road', 2], bellfrost: ['bell', 4], moonwater: ['water', 3], reach: ['ship', 4], glasswood: ['glass', 3] };

/** Runs a check on an empty quest log, and puts the saved one back. Checks travel to the page as text, so this one joins them there. */
const fresh = (run) => `(async () => {
  const LANDS = ${JSON.stringify(LANDS)}, { log } = fun.quests, was = structuredClone(log.all);
  log.all = {};
  try { return await (${run})(fun); } finally { log.all = was; log.save(); }
})()`;

/** Runs a check with Hearthwick on the road, as it is with `?hearthwick`. The hero comes back to where they were. */
const withVillage = (run) => fresh(`async (fun) => {
  const { MAPS, ROUTE } = places, { hero, quests, input } = fun, from = places.world.map.id, was = [...ROUTE];
  if (!ROUTE.includes(MAPS.hearthwick)) ROUTE.splice(1, 0, MAPS.hearthwick);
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
  finally { quests.talk.memory.all = had; fun.found.fill([]); ROUTE.splice(0, ROUTE.length, ...was); await fun.travel(from); }
}`);

export default {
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
    quests.log.of('road').step = 1;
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
    await go('hearthwick'); note();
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
    wait(0.1);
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

  'without the village the Amber Cliffs keep their first quest': fresh(({ quests }) => (quests.goal.aim.includes('Barnaby') && !places.ROUTE.includes(places.MAPS.hearthwick) ? undefined : 'It changed already')),
};
