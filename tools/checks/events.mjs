// World events: when they begin, who is thanked, and that nothing of them stays behind. Uses a made-up event, so it does not depend on the real ones.
export default {
  'an event begins, counts who helped, thanks them and lingers': () => {
    const { events, hero, fight, THREE } = fun, wrong = [], { spawn } = places.world.map, all = [...events.all], told = [], see = (ok, why) => { if (!ok) wrong.push(why); };
    hero.place(spawn.x, spawn.z, 0);
    const foe = { side: 'enemy', kind: 'dummy', noLoot: true, pos: hero.pos.clone().add(new THREE.Vector3(0, 0, 2)), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1000, current: 1000 }), surface: 'metal', weight: Infinity };
    const log = { began: 0, ended: 0, updates: 0 };
    const e = { id: 'test', title: 'Test', line: 'It begins', ending: { won: 'It is won' }, length: 50, linger: 5, outcome: null, at: hero.pos.clone(), radius: 5, progress: 0.5,
      place: () => hero.pos.clone(), begin() { log.began++; this.outcome = null; }, update() { log.updates++; }, goals: () => [], fighters: () => [foe], worth: (n) => (log.worth = n, 'rare'), end() { log.ended++; } };
    const kept = events.g.gift, { quiet } = events.g; let hush = true; events.g.quiet = () => hush; const gifts = [], run = (s) => { for (let i = 0; i < s * 20; i++) events.update(0.05, true); };
    events.g.gift = (at, from, best) => gifts.push(best);
    for (const n of ['announced', 'began', 'ended']) events.on(n, (d) => told.push([n, d]));
    fight.add(foe);
    try {
      events.all.splice(0, all.length, e);
      see(events.begin('test'), 'It did not begin');
      see(!events.begin('test'), 'A second one began at the same time');
      fight.strike(foe, { from: hero, damage: 40, kind: 'test' });
      const friend = {}; events.helped(friend, 7);
      run(1); see(events.now?.id === 'test', 'Nobody could see that it was going on');
      e.outcome = 'won'; run(1);
      see(!events.now, 'It went on after it was won');
      see(Math.round(log.worth) === 40, `A blow for 40 counted as ${log.worth}`);
      see(gifts.join() === 'rare', `The player got ${gifts.join() || 'nothing'}`);
      see(!log.ended, 'It left before its time to linger was over');
      see(told.map((t) => t[0]).join() === 'announced,began,ended', `Others heard ${told.map((t) => t[0])}`);
      see(told.at(-1)?.[1].helpers?.find((h) => h.who === friend)?.amount === 7, 'The other helper was forgotten');
      run(6); see(log.ended === 1, `It was cleared away ${log.ended} times`);
      e.outcome = null; events.begin('test'); run(52); see(!events.now && gifts.length === 1, 'It outlasted its length, or thanked a player who did nothing');
      run(6); events.begin('test'); events.update(0.05, true, true); see(!events.now && log.ended === 3, 'A scene did not send it away');
      events.wait = 1; for (let i = 0; i < 100; i++) events.update(0.05, false); see(!events.now, 'It began while the player had no control');
      run(5); see(!events.now, 'It began during the first hour, which is kept quiet');
      hush = false; run(2); see(events.now, 'It never began by itself');
    } finally { events.leave(); events.all.splice(0, events.all.length, ...all); events.g.gift = kept; events.g.quiet = quiet; fight.remove(foe); events.wait = 1e9; }
    return wrong.join('; ');
  },
  'places near portals, bosses and the edge are kept free': () => {
    const { events } = fun, { map } = places.world, [x, z] = places.layout.TELEPORTER, open = (p, r = 1) => events.ctx.allowed(p, r);
    if (open({ x, z })) return 'An event may happen on the teleporter';
    if (map.way && open(map.way)) return 'An event may happen on the far portal';
    if (open({ x: 900, z: 900 })) return 'An event may happen off the map';
    let free = 0;
    for (let i = 0; i < 400; i++) if (open({ x: map.bounds[0] + Math.random() * map.bounds[2], z: map.bounds[1] + Math.random() * map.bounds[3] })) free++;
    if (free < 20) return `Only ${free} of 400 places are free, so events would hardly ever happen`;
  },
  'the first hour is quiet, and it ends': () => {
    const { events, found, villages } = fun, { keep } = found; let all = [];
    if (places.ROUTE.some((m) => m.id === 'hearthwick')) return events.g.quiet() === villages.villageLit('hearthwick') ? 'Events do not go by the lamp of Hearthwick' : '';
    found.keep = (ids) => { all = ids; }; found.add('check'); // tells what was found so far, to put it back
    try {
      found.fill([]); if (!events.g.quiet()) return 'Something may begin in a new game';
      found.fill(['boss/gatewarden']); if (events.g.quiet()) return 'Hearthwick is not on the road yet, the Gatewarden is free, and still nothing ever begins';
    } finally { found.fill(all.filter((id) => !id.startsWith('check'))); found.keep = keep; }
  },
};
