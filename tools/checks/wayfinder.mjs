// The archer: arrows hit whom they are meant for, abilities do what they say, and nothing is left flying after travel.
export const query = 'class=wayfinder';

/** In the page. Things to shoot at, `run` to let time pass, and what was hit. */
const range = () => {
  const { hero, fight, THREE, enemies } = fun, { layout } = places, still = new THREE.Vector3();
  let clock = window.rangeClock ?? 100;
  enemies.clear();
  layout.BLOCKERS.length = 0; // this page is only for the archer, so nothing is missed
  hero.forms.fill({ earned: 1e9 }); hero.health.heal(1e9); hero.energy.fill();
  const spot = places.world.map.spawn, foes = [], hits = [];
  hero.place(spot.x, spot.z, 0);
  const foe = (x, z, o = {}) => { const f = { side: 'enemy', kind: 'dummy', surface: 'metal', weight: Infinity, pos: new THREE.Vector3(spot.x + x, hero.pos.y, spot.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e5, current: 1e5 }), ...o }; fight.add(f); foes.push(f); return f; };
  window.heard = (h) => { if (foes.includes(h.target)) hits.push({ who: foes.indexOf(h.target), kind: h.kind, lost: h.lost }); };
  if (!window.listening) { window.listening = true; fight.on('hit', (h) => window.heard?.(h)); }
  return {
    hero, fight, foe, foes, hits, spot,
    run: (seconds, want = still, each) => { for (let i = 0; i < seconds * 60; i++) { window.rangeClock = clock += 1 / 60; hero.update(1 / 60, clock, want); each?.(i / 60); } },
    of: (who) => hits.filter((h) => h.who === who).length,
    done: () => { for (const f of foes) fight.remove(f); window.heard = null; hero.forms.fill(null); },
  };
};
/** Each check runs in the page by itself, so it carries `range` along. */
const shoot = (test) => `(() => { const range = ${range}, R = range(); try { return (${test})(R); } finally { R.done(); } })()`;

export default {
  'abilities take energy, a second vault does not, and plain arrows bring it back': shoot(({ hero, foe, run }) => {
    const { energy, forms } = hero, free = forms.list.filter((a) => a.role !== 'dodge' && !energy.cost(a.move)).map((a) => a.name);
    if (free.length) return `${free} costs nothing`;
    forms.take('arrive', 'secondwind');
    hero.act('vault', 0, 5); run(0.8);
    const one = energy.max - energy.current;
    energy.current = 1; hero.act('vault', 0, 5); run(0.1);
    if (one < 10) return `A vault took ${one}`;
    if (hero.doing !== 'vault') return 'The second vault wanted energy';
    if (energy.current < 1) return 'The second vault took energy';
    run(1.5);
    const gain = () => { energy.current = 0; hero.act('attack', 0, 8); run(0.8); return energy.current; }, miss = gain();
    foe(hero.pos.x - places.world.map.spawn.x, hero.pos.z - places.world.map.spawn.z + 6);
    const hit = gain();
    if (hit < miss + 1.5) return `An arrow that hit brought ${hit.toFixed(1)}, one that missed ${miss.toFixed(1)}`;
  }),
  'an arrow hits the one aimed at, not a nearer one off the line': shoot(({ hero, foe, run, of }) => {
    foe(0, 8); foe(2.4, 5);
    hero.act('attack', 0, 8); run(0.7);
    if (of(0) !== 1 || of(1)) return `The target was hit ${of(0)} times and the bystander ${of(1)} times`;
  }),
  'arrows fly while walking, also away from the target': shoot(({ hero, foe, run, of, spot }) => {
    foe(0, 6);
    const back = hero.pos.clone().set(0, 0, -1);
    for (let i = 0; i < 3; i++) { hero.act('attack', 0, 6); run(0.45, back); }
    run(0.5);
    if (of(0) < 3) return `Three shots on the retreat hit ${of(0)} times`;
    if (spot.z - hero.pos.z < 1.5) return 'Shooting held the hero in place';
  }),
  'the arrow ring strikes on every side, once each': shoot(({ hero, foe, run, foes, of }) => {
    for (let i = 0; i < 6; i++) foe(Math.sin(i * 1.047) * 2.4, Math.cos(i * 1.047) * 2.4);
    hero.act('fan', 0); run(1.2);
    const wrong = foes.map((_, i) => of(i)).filter((n) => n !== 1).length;
    if (wrong) return `Of six enemies around, ${wrong} were not hit exactly once: ${foes.map((_, i) => of(i))}`;
  }),
  'the piercing arrow goes through a line, and comes back when it should': shoot(({ hero, foe, run, of }) => {
    foe(0, 4); foe(0.2, 7); foe(-0.2, 10);
    hero.act('piercer', 0, 7); run(1.2);
    if (![0, 1, 2].every((i) => of(i) === 1)) return `Hits along the line: ${[0, 1, 2].map(of)}`;
    hero.forms.take('ahead', 'recall'); run(6);
    hero.act('piercer', 0, 7); run(2);
    if (![0, 1, 2].every((i) => of(i) === 3)) return `With the returning arrow: ${[0, 1, 2].map(of)}, expected 3 each`;
  }),
  'the vault goes where he walks, or away from the target when he stands': shoot(({ hero, foe, run, of, spot }) => {
    foe(0, 4);
    hero.act('vault', 0, 4); run(1);
    if (spot.z - hero.pos.z < 3 || of(0) < 1) return `He moved ${(spot.z - hero.pos.z).toFixed(1)} m back and hit ${of(0)} times`;
    const { x } = hero.pos, side = hero.pos.clone().set(1, 0, 0);
    run(6); run(0.3, side); hero.act('vault', 0, 8); run(1, side);
    if (hero.pos.x - x < 4) return `Walking sideways he only got ${(hero.pos.x - x).toFixed(1)} m that way`;
  }),
  'blows pass through the leaf veil and are answered': shoot(({ hero, fight, foe, run, of }) => {
    const f = foe(0, 5), before = hero.health.current;
    hero.act('thicket'); run(0.3);
    fight.strike(hero, { from: f, damage: 20, kind: 'test' });
    if (hero.health.current < before) return 'A blow hurt the hero behind the leaves';
    run(0.6);
    if (of(0) !== 1) return `The attacker was hit ${of(0)} times`;
    run(1);
    fight.strike(hero, { from: f, damage: 20, kind: 'test' });
    if (hero.health.current >= before) return 'The leaves never let go';
  }),
  'arrow rain falls where it was asked for': shoot(({ hero, foe, run, of }) => {
    foe(0, 8); foe(0, 2.5);
    hero.act('rainfall', 0, 8); run(3);
    if (of(0) < 6 || of(1)) return `In the circle ${of(0)} hits, outside ${of(1)}`;
  }),
  'nothing keeps flying after the hero is moved': shoot(({ hero, foe, run, hits }) => {
    foe(0, 9);
    hero.act('rainfall', 0, 9); run(0.6); hero.act('attack', 0, 9); run(0.2);
    hero.place(hero.pos.x, hero.pos.z, 0);
    hits.length = 0; run(2.5);
    if (hits.length) return `${hits.length} blows landed after he had left`;
    if (hero.stats.now.moveSpeed > hero.stats.base.moveSpeed + 1e-6) return 'He kept the speed of the leaves';
  }),
  'he finds bows and no blades, and no bow is far stronger than the others, at level 1 and at level 30': shoot(({ hero, foe, run, hits }) => {
    const { loot } = fun, seen = new Set(), wrong = [];
    for (let i = 0; i < 120; i++) { const item = loot.loot.drop(hero.pos, { rarity: 'common', slot: 'blade' }); seen.add(item.kind); }
    loot.leave();
    if ([...seen].sort().join() !== 'greatbow,longbow,shortbow') return `Found: ${[...seen]}`;
    foe(0, 6);
    for (const [level, damage] of [[1, 0], [30, 0.58]]) { // 2% more damage with each level
      const rate = {};
      for (const kind of seen) {
        let item; do { item = loot.loot.drop(hero.pos, { rarity: 'common', slot: 'blade' }); } while (item.kind !== kind);
        loot.leave(); loot.gear.reset(); loot.gear.take({ ...item, roll: 0.5, level: 1 }); hero.stats.set('steady', { add: { critChance: -1 }, more: { damage } });
        run(1); hits.length = 0;
        run(12, undefined, () => hero.act('attack', 0, 6));
        rate[kind] = Math.round(hits.reduce((n, h) => n + h.lost, 0) / 12);
      }
      const all = Object.values(rate), [lo, hi] = [Math.min(...all), Math.max(...all)];
      if (hi > lo * 1.2) wrong.push(`Damage a second at level ${level}: ${JSON.stringify(rate)}`);
    }
    loot.gear.reset(); hero.stats.set('steady');
    if (wrong.length) return wrong.join('; ');
  }),
  'each legendary bow does what its card says': shoot(({ hero, foe, foes, run, hits, of, spot }) => {
    const { loot } = fun, wrong = [], ahead = hero.pos.clone().set(1, 0, 0);
    const take = (kind) => {
      let item; do { item = loot.loot.drop(hero.pos, { rarity: 'legendary', slot: 'blade' }); } while (item.kind !== kind);
      loot.leave(); loot.gear.reset(); loot.gear.take(item); hero.stats.set('steady', { add: { critChance: -1 } });
      hero.place(spot.x, spot.z, 0); run(0.5); hits.length = 0;
    };
    const near = foe(0, 3);
    take('longbow');
    const mean = () => hits.reduce((n, h) => n + h.lost, 0) / hits.length, volley = () => { hits.length = 0; for (let i = 0; i < 12; i++) { hero.act('attack', 0, 8); run(0.5); loot.update(0.5, i, fun.camera); } return mean(); };
    const close = volley(); near.pos.z += 7; const far = volley();
    if (far < close * 1.35) wrong.push(`longbow: ${close.toFixed(1)} up close, ${far.toFixed(1)} from afar`);
    take('greatbow'); foe(1.6, 10);
    for (let i = 0; i < 3; i++) { hero.act('attack', 0, 10); run(0.8); }
    loot.update(1 / 60, 50, fun.camera);
    if (!hits.some((h) => h.kind === 'plough' && h.who === 1)) wrong.push('greatbow: the last arrow of the chain did not burst');
    take('shortbow'); near.pos.z = spot.z + 6;
    const base = hero.stats.now.attackSpeed, tick = () => loot.update(1 / 60, 60, fun.camera);
    for (let i = 0; i < 4; i++) { hero.act('attack', Math.atan2(near.pos.x - hero.pos.x, near.pos.z - hero.pos.z), 6); run(0.4, ahead.negate(), tick); }
    if (hero.stats.now.attackSpeed <= base) wrong.push('shortbow: blows on the move did not make him faster');
    run(1.5, undefined, tick);
    if (Math.abs(hero.stats.now.attackSpeed - base) > 1e-6) wrong.push('shortbow: standing still did not end it');
    loot.gear.reset(); hero.stats.set('steady');
    return wrong.join('; ');
  }),
};
