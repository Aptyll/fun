// The adventurers the game plays: when they come, how they live, and that they never play the game for the player. See combat.mjs for the rules a check has to keep.
const folk = (run) => `(async () => {
  const { adventurers: A, hero, enemies, fight, social, party, THREE } = fun, { map } = places.world, was = { lit: A.p.lit, since: A.kept.since, told: A.kept.told, keep: A.p.keep }, said = [];
  let clock = 900, lit = false;
  const listen = ({ from, text }) => said.push(from.id + ': ' + text);
  social.on('say', listen);
  A.p.lit = () => lit; A.p.keep = false;
  enemies.clear();
  const wait = (s, each) => { for (let i = 0; i < s * 30; i++) { clock += 1 / 30; A.update(1 / 30, clock); social.update(1 / 30, false); each?.(); } };
  const begin = async (on, since, told) => { lit = on; A.kept.since = since; A.kept.told = told; hero.place(-1, 1, 0); await A.enter(map); };
  const put = (id, x, z) => { const a = A.find(id); if (!A.here.includes(a)) A.come(a, { x, z }, 0); a.appear(x, z, 0); return a; };
  const empty = () => { for (const a of [...A.here]) A.go(a); };
  const far = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  try { return await (${run})({ A, hero, enemies, fight, social, party, wait, begin, put, empty, far, said, THREE, light: () => { lit = true; } }); }
  finally { for (const m of [...party.members]) party.dismiss(m); enemies.clear(); A.p.lit = was.lit; A.kept.since = was.since; A.kept.told = was.told; hero.health.heal(1e6); await A.enter(map); A.p.keep = was.keep; said.length = 0; }
})()`;

export default {
  'one waits by the dark road, and nobody else': folk(async ({ A, begin, wait }) => {
    await begin(false, 0, 0);
    wait(60);
    const ids = A.here.map((a) => a.id).join();
    if (ids !== 'tobin') return `On the road before the lamp: ${ids || 'nobody'}`;
    const [t] = A.here, x = t.pos.x, z = t.pos.z;
    if (!t.nameless) return 'His name shows before he was spoken to';
    wait(60);
    if (Math.hypot(t.pos.x - x, t.pos.z - z) > 0.3) return 'He wandered off';
  }),
  'he tells his story once, and gets up after the lamp is lit': folk(async ({ A, begin, wait, hero, social, said, light }) => {
    await begin(false, 0, 0);
    const [t] = A.here;
    hero.place(t.pos.x + 1.6, t.pos.z + 1, 0);
    wait(2);
    if (said.length) return `He called out: ${said}`;
    if (fun.fight.fighters.has(t)) return 'Enemies can go for him while he sits';
    social.greet(t); wait(8);
    if (said.length !== 2 || t.nameless) return `Spoken to, he said ${said.length} lines: ${said}`;
    social.greet(t); wait(5);
    if (said.length !== 3) return `Spoken to again: ${said.slice(2)}`;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    light(); wait(8);
    if (said.length !== 4 || !said[3].includes('still lit')) return `After the lamp: ${said.slice(3)}`;
    let fights = false;
    social.actions(t); t.attend(false); wait(50, () => { fights ||= fun.fight.fighters.has(t); }); // by the end he may have walked out of the map
    if (t.bound || t.holds) return 'He still sits there';
    if (!fights) return 'On his feet he has no part in fights';
  }),
  'the others come one by one, ten quiet minutes after the lamp': folk(async ({ A, begin, wait }) => {
    await begin(true, 590, 3);
    if (A.here.some((a) => a.id !== 'tobin')) return 'Somebody was there at once';
    const before = A.kept.since; wait(9);
    if (A.here.some((a) => a.id !== 'tobin')) return 'Somebody came too early';
    wait(230);
    for (const id of ['wren', 'bram', 'pip']) if (!A.here.includes(A.find(id)) && !A.away.has(id)) return `${id} never came`;
    if (A.here.length > 4) return `${A.here.length} at once`;
  }),
  'they walk the roads without getting stuck, and never into the boss yard': folk(async ({ A, begin, wait, hero, far }) => {
    await begin(true, 9999, 3);
    const went = {}, last = {};
    let bad = '';
    wait(150, () => { for (const a of A.here) {
      if (!Number.isFinite(a.pos.x + a.pos.y + a.pos.z)) bad = `${a.id} is nowhere`;
      if (places.layout.edgeDist(a.pos.x, a.pos.z) < 0.3) bad = `${a.id} stands over the edge at ${a.pos.x.toFixed(1)}, ${a.pos.z.toFixed(1)}`;
      if (Math.hypot(a.pos.x + 51.4, a.pos.z - 8.6) < 7) bad = `${a.id} walked into the Gatewarden's yard`;
      if (last[a.id]) went[a.id] = (went[a.id] ?? 0) + Math.min(1, Math.hypot(a.pos.x - last[a.id][0], a.pos.z - last[a.id][1]));
      last[a.id] = [a.pos.x, a.pos.z];
    } });
    if (bad) return bad;
    const moved = Object.values(went).filter((m) => m > 8).length;
    if (moved < 2) return `In two and a half minutes hardly anybody went anywhere: ${JSON.stringify(went)}`;
  }),
  'nobody follows the player': folk(async ({ A, begin, wait, put, hero, far }) => {
    await begin(true, 0, 3);
    const w = put('wren', -20, 5);
    let close = 0, n = 0;
    hero.place(-22, 5, 0); wait(5);
    for (const x of [-12, -4, 4]) { hero.place(x, 1.5 - x * 0.1, 0); wait(12, () => { n++; if (far(w, hero) < 5) close++; }); }
    if (close > n * 0.5) return `Wren was within five metres for ${Math.round((close / n) * 100)} % of the way`;
  }),
  'their blows are a quarter as strong as the first sword of the hero': folk(async ({ enemies, fight, put, empty, begin, wait }) => {
    await begin(true, 0, 3); empty();
    hero.place(-14, 4.8, 0);
    hero.place(-14, 4.8, 0); const b = put('bram', -21, 5), e = enemies.spawn('scrapjaw', -19.5, 5), hits = [];
    b.grow(1);
    fight.on('hit', (h) => { if (h.from === b) hits.push(h); });
    e.rouse(0, true); for (let i = 0; i < 40; i++) enemies.update(1 / 30, 950 + i / 30);
    e.health.max = e.health.current = 1e5;
    let at = 960; for (let i = 0; i < 6 && hits.length < 6; i++) wait(40, () => enemies.update(1 / 30, (at += 1 / 30))); // how often he dares differs from fight to fight
    if (hits.length < 4) return `Bram struck ${hits.length} times in four minutes`;
    const most = Math.max(...hits.map((h) => h.damage));
    if (most > 12 * 0.25 * 3) return `One blow dealt ${most.toFixed(1)}`;
  }),
  'who falls gets up again once it is safe': folk(async ({ put, empty, begin, wait, fight, enemies }) => {
    await begin(true, 0, 3); empty();
    const p = put('pip', -20, 5);
    fight.strike(p, { from: null, kind: 'test', damage: 1e5 });
    if (!p.down) return 'He did not fall';
    wait(5); if (!p.down) return 'He got up at once';
    wait(8); if (p.down || p.health.ratio < 0.5) return 'He stayed down';
  }),
  'as a companion they follow, and go their own way afterwards': folk(async ({ A, put, empty, begin, wait, hero, party, far }) => {
    await begin(true, 0, 3); empty();
    const b = put('bram', -14, 5);
    b.grow(hero.forms.level); hero.place(-12, 4.5, 0);
    party.take(b.member);
    if (!party.has('bram') || !b.company) return 'Bram did not join';
    hero.place(-2, 0.4, 0); wait(8);
    if (far(b, hero) > 5) return `Bram stayed ${far(b, hero).toFixed(1)} m behind`;
    if (!Number.isFinite(b.member.health + b.member.maxHealth)) return 'The frame has no health to show';
    party.dismiss(b.member); wait(1);
    if (b.leader) return 'Bram still follows';
  }),
};
