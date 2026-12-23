// Rules of the Ruinbound and the Lampwright. See combat.mjs for how a check works. They stand on the Amber Cliffs.
const HELP = `const { hero, fight, enemies, warnings, THREE, U } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, X = -34, Z = 2, made = [];
  let t = 900;
  const put = (kind, x, z) => { const e = enemies.spawn(kind, x, z, { level: 1, elite: false }, true); e.rouse(); made.push(e); return e; };
  const run = (seconds, each) => { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); if (each?.()) return true; } return false; };
  const cost = (e, power = 1) => { const was = e.health.current; fight.strike(e, { from: hero, damage: 10, kind: 'test', power }); const lost = was - e.health.current; e.health.current = e.health.max; return lost; };
  const end = () => { for (const e of made) if (!e.health.dead) { e.health.current = 1; fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); } run(3); hero.place(spawn.x, spawn.z, spawn.heading); run(1); };
  const others = enemies.fights; enemies.fights = []; // the plaza's own fight sleeps on meanwhile
  try { const wrong = (() => {`;
const DONE = `})(); end(); return wrong; } finally { enemies.fights = others; }`;
const scene = (body) => new Function('return ' + `() => { if (places.world.map.id !== 'autumn') return; ${HELP} ${body} ${DONE} }`)();

export default {
  'a Ruinbound takes little while its chest is closed, and much more once it has slammed': scene(`
    hero.place(X, Z, 0);
    const foe = put('ruinbound', X + 2.6, Z);
    if (!run(6, () => foe.state === 'stalk')) return 'It never got up';
    const shut = cost(foe);
    if (!run(12, () => foe.state === 'open')) return 'It stood beside the hero for 12 seconds without a slam';
    const open = cost(foe);
    if (open < shut * 2) return 'A blow on its open chest took ' + open.toFixed(1) + ', against ' + shut.toFixed(1) + ' when closed';`),
  'four heavy blows break a Ruinbound\'s balance, and one does not': scene(`
    hero.place(X, Z, 0);
    const foe = put('ruinbound', X + 5, Z);
    run(6, () => foe.state === 'stalk');
    run(0.1);
    cost(foe, 1.7);
    if (foe.state === 'stagger') return 'One heavy blow was enough';
    for (let i = 0; i < 3; i++) cost(foe, 1.7);
    if (foe.state !== 'stagger') return 'It was still in ' + foe.state;`),
  'a Lampwright shelters the others until it is struck or beaten': scene(`
    hero.place(X, Z, 0);
    const lamp = put('lampwright', X + 7, Z), jaw = put('scrapjaw', X + 5, Z + 2);
    const bare = cost(jaw);
    if (!run(5, () => jaw.sheltered === 1)) return 'Its light never reached the Scrapjaw beside it';
    const lit = cost(jaw);
    if (lit > bare * 0.6) return 'A sheltered Scrapjaw lost ' + lit.toFixed(1) + ', without shelter ' + bare.toFixed(1);
    if (lamp.sheltered) return 'It shelters itself';
    cost(lamp);
    if (!run(1, () => jaw.sheltered === 0)) return 'A blow did not put its light out';
    if (!run(8, () => jaw.sheltered === 1)) return 'Its light never came back';
    fight.strike(lamp, { from: hero, damage: 1e6, kind: 'test' });
    run(0.5);
    if (jaw.sheltered) return 'Its light outlived it';`),
  'a fight is won only when everyone in it has fallen, also those of earlier waves': scene(`
    const one = (x, z) => ({ kind: 'rustling', x: X + x, z: Z + z, noLoot: true }), plan = { at: [X, Z], wake: 5, waves: [[one(2, 0), one(-2, 0), one(0, 3)], [one(3, -2)]] };
    enemies.fights = [enemies.fill(plan, 1)];
    const [f] = enemies.fights, kill = (e) => fight.strike(e, { from: null, damage: 1e6, kind: 'test' });
    made.push(...f.waves.flat());
    hero.place(X, Z, 0);
    run(1);
    kill(f.waves[0][0]); kill(f.waves[0][1]);
    run(1);
    kill(f.waves[1][0]);
    run(0.5);
    if (f.wave !== 1) return 'It counted as won with one still standing';
    kill(f.waves[0][2]);
    run(0.5);
    if (f.wave !== 2) return 'It did not end with the last one';`),
};
