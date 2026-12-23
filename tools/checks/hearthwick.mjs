// The people of Hearthwick: the evening the lamp is lit, their days afterwards, and lending somebody to a scene. Same rules as combat.mjs.

const there = (run) => `(async () => { const from = places.world.map.id; await fun.travel('hearthwick'); try { return await (${run})(places.world, fun.villagers.folkOf(places.world)); } finally { await fun.travel(from); } })()`;

export default {
  'on the evening the lamp is lit everybody comes home, and nobody stands inside somebody else': there((world, folk) => {
    const { quests, hero } = fun, ids = Object.keys(folk.people), far = 1 / 20, seen = (id) => folk.people[id].visible, close = {};
    hero.place(20, 20, 0);
    let t = 0;
    const run = (to, look = () => {}) => { while (t < to) { t += far; world.village.at(t); quests.update(far, t); look(); } };
    if (ids.filter(seen).join() !== 'nell') return 'In the dark village: ' + ids.filter(seen);
    run(54);
    if (ids.filter(seen).join() !== 'nell') return 'Before the scene lets them: ' + ids.filter(seen);
    let why = '';
    run(200, () => {
      if (why) return;
      for (const a of ids) for (const b of ids) if (a < b && seen(a) && seen(b)) {
        const k = a + b, d = Math.hypot(folk.people[a].pos.x - folk.people[b].pos.x, folk.people[a].pos.z - folk.people[b].pos.z);
        close[k] = d < 0.35 ? (close[k] ?? 0) + far : 0; // passing each other is no trouble
        if (close[k] > 2) why = a + ' and ' + b + ' stand in one place at ' + t.toFixed(0) + ' s';
      }
    });
    if (why) return why;
    if (ids.some((id) => !seen(id))) return 'Never came home: ' + ids.filter((id) => !seen(id));
    const idle = ids.filter((id) => !folk.lives[id].chore);
    return idle.length ? 'Nothing to do: ' + idle : '';
  }),
  'a scene borrows somebody, walks them, and gives them back to their day': there(async (world, folk) => {
    const { stage, quests, hero } = fun, { nell } = folk.people, step = 1 / 30;
    await nell.arrive();
    hero.place(0, 12, 0); quests.update(step, 1);
    const from = nell.pos.clone();
    let left = -1;
    void stage.play(({ cast }) => { const a = cast('Nell'); return { length: 5, home: [4, 5], lines: [{ t: 0.5, for: 2, text: 'Hm.', by: a }], shots: [{ t: 0, on: a, size: 'full' }], cues: [[0, () => a.walkTo(from.x + 1.2, from.z + 1.6)], [3.6, () => { left = a.walking ? 1 : 0; a.gesture('nod'); }]] }; });
    for (let t = 0; t < 4.4; t += step) { quests.update(step, t); stage.update(step, t); }
    const went = nell.pos.distanceTo(from);
    stage.finish(true);
    if (went < 1.8) return 'She only went ' + went.toFixed(2) + ' m';
    if (left) return 'She was still walking when she should have been there';
    if (nell.speaking) return 'She goes on talking';
    for (let t = 0; t < 25; t += step) quests.update(step, 10 + t);
    return folk.lives.nell.working ? '' : 'She never went back to her day';
  }),
  'before the lamp Nell kneads until somebody speaks to her, and a knock makes her listen': there(async (world, folk) => {
    const { quests, hero } = fun, { nell } = folk.people, step = 1 / 20;
    await nell.arrive();
    hero.place(0, 24, 0);
    let blows = 0, t = 0;
    nell.onStrike = () => blows++;
    const run = (s) => { const from = blows; for (let i = 0; i < s / step; i++) quests.update(step, (t += step)); return blows - from; };
    run(2);
    const minutes = run(150);
    if (minutes < 100) return `Only ${minutes} blows in 150 s: she left her dough`;
    folk.listen(4);
    run(0.5);
    const hush = run(3), after = run(8);
    return hush ? `${hush} blows while she listens` : after < 3 ? 'She never went on' : '';
  }),
  'Linden stays on the bridge until Nell knows, then sits down at the plate laid for him': there((world, folk) => {
    const { quests, hero } = fun, { linden } = folk.people, step = 1 / 20;
    let t = 0;
    const run = (s, until = () => false) => { for (let i = 0; i < s / step && !until(); i++) { t += step; world.village.at(t); quests.update(step, t); } };
    hero.place(20, 20, 0);
    run(240);
    if (!linden.visible || linden.pos.z < 26) return `Four minutes after the lamp he is at ${linden.pos.x.toFixed(1)}, ${linden.pos.z.toFixed(1)}`;
    folk.letLindenIn();
    run(60, () => linden.being === 'sit');
    return linden.being === 'sit' && Math.hypot(linden.pos.x, linden.pos.z) < 8 ? '' : `He never sat down: ${linden.pos.x.toFixed(1)}, ${linden.pos.z.toFixed(1)}`;
  }),
  'whoever walks onto the bridge stands on its stone and not in it': there((world) => {
    const { hero, scene, THREE } = fun, ray = new THREE.Raycaster(), stone = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (o.isInstancedMesh && o.visible) stone.push(o); });
    for (const [x, z] of [[-1.95, 31.5], [0, 32], [1.5, 34]]) {
      hero.place(x, z, 0);
      ray.set(new THREE.Vector3(x, 1.6, z), new THREE.Vector3(0, -1, 0));
      const top = ray.intersectObjects(stone, false).find((h) => h.point.y > -0.5)?.point.y;
      if (top === undefined || Math.abs(top - hero.pos.y) > 0.09) return `At ${x}, ${z} the stone is at ${top?.toFixed(2)} m and the feet at ${hero.pos.y.toFixed(2)} m`;
    }
    return '';
  }),
};
