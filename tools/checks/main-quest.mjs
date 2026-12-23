// The next step on screen, villages that stay lit, and quests that are asked for and finished.
const LANDS = { autumn: ['road', 2], bellfrost: ['bell', 4], moonwater: ['water', 3], reach: ['ship', 4], glasswood: ['glass', 3] };

/** Runs a check on an empty quest log, and puts the saved one back. Checks travel to the page as text, so this one joins them there. */
const fresh = (run) => `(async () => {
  const LANDS = ${JSON.stringify(LANDS)}, { log } = fun.quests, was = structuredClone(log.all);
  log.all = {};
  try { return await (${run})(fun); } finally { log.all = was; log.save(); }
})()`;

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
};
