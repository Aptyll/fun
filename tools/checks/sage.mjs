// Rules of the Lantern Sage, played on a page of its own. See combat.mjs for how checks work.
export const query = 'class=sage';

const stage = `(${(() => {
  const { hero, fight, enemies, combat, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, blows = [], dummies = [];
  hero.forms.fill({ earned: 1e9 });
  hero.place(spawn.x, spawn.z, 0); // facing +z
  hero.health.heal(1e9); hero.energy.fill();
  fight.on('hit', (h) => { if (dummies.includes(h.target)) blows.push(h); });
  let t = (window.sageTime ??= 500);
  return {
    hero, fight, enemies, blows, spawn, THREE,
    dummy(x, z) {
      const d = { side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e5, current: 1e5 }), surface: 'metal', weight: Infinity };
      fight.add(d); dummies.push(d);
      return d;
    },
    foe(x, z) { const e = enemies.spawn('rustling', spawn.x + x, spawn.z + z); e.health.max = e.health.current = 1e5; e.rouse(); return e; },
    run(seconds, each) { for (let i = 0; i < seconds * 60; i++) { window.sageTime = t += 1 / 60; combat.update(1 / 60, t); hero.update(1 / 60, t, still); enemies.update(1 / 60, t); fun.loot.update(1 / 60, t); each?.(); } },
    end() { dummies.forEach((d) => fight.remove(d)); enemies.clear(); hero.forms.fill(null); hero.place(spawn.x, spawn.z, spawn.heading); hero.health.heal(1e9); },
  };
})})()`;
const rule = (body) => new Function(`const T = ${stage}; try { return (${body})(T); } finally { T.end(); }`);

export default {
  'a light flies out and strikes what it was aimed at, once': rule(({ hero, dummy, run, blows }) => {
    dummy(0, 7);
    hero.act('attack', 0); run(0.2);
    if (blows.length) return 'It struck before it could have arrived';
    run(1);
    if (blows.length !== 1) return `One attack struck ${blows.length} times`;
  }),
  'lights that land pay for abilities': rule(({ hero, dummy, run }) => {
    const { energy } = hero;
    dummy(0, 5);
    energy.fill(); hero.act('flare', 0); run(0.05);
    if (energy.current > 90) return 'An ability cost nothing';
    run(2.5); energy.current = 20;
    hero.act('attack', 0); run(1);
    const own = energy.current;
    energy.current = 20; run(1);
    if (own - energy.current < 1) return 'A light that landed brought no energy';
  }),
  'the third light bursts among a group': rule(({ hero, dummy, run, blows }) => {
    dummy(0, 6); dummy(1.4, 6.4); dummy(-1.4, 6.4);
    for (let i = 0; i < 3; i++) { hero.act('attack', 0); run(0.42); }
    run(1.5);
    const burst = new Set(blows.filter((b) => b.kind === 'gleam').map((b) => b.target)).size;
    if (burst !== 3) return `The burst reached ${burst} of 3`;
  }),
  'every ability does what it is for, in every form': rule(({ hero, dummy, run, blows }) => {
    const { x, z } = hero.pos;
    for (const [role, id] of [[], ...hero.forms.list.flatMap((a) => a.forms.map((f) => [a.role, f.id]))]) {
      if (id) hero.forms.take(role, id);
      for (const [move, far, side] of [['flare', 2, 0], ['beam', 5, 0], ['beacon', 5, 0]]) {
        const d = dummy(-far, side), west = -Math.PI / 2; blows.length = 0; // that way no rock stands in the light
        hero.place(x, z, west); run(0.1); hero.act(move, west, far); run(1.2);
        d.health.current = 0;
        if (!blows.some((b) => b.kind === move)) return `${move} with ${id ?? 'no form'} struck nothing`;
      }
    }
  }),
  'dazzled enemies crawl and start no attack': rule(({ hero, foe, run }) => {
    const e = foe(0, 3);
    run(1.5);
    hero.pos.set(e.pos.x, hero.pos.y, e.pos.z - 2.5);
    e.reel(0.05); e.dazzle(2); run(0.2);
    let attacks = 0;
    run(1.6, () => { attacks += +e.attacking; });
    if (attacks) return 'It attacked with light in its eyes';
    run(8, () => { attacks += +e.attacking; });
    if (!attacks) return 'It never attacked again afterwards';
  }),
  'light step: gone for a moment, safe meanwhile, and whole again on solid ground': rule(({ hero, fight, run, spawn }) => {
    const health = hero.health.current;
    let hidden = 0, hurt = false;
    hero.act('lightstep', 0, 5);
    run(1.2, () => { if (!hero.root.visible) { hidden++; fight.strike(hero, { from: null, damage: 9, kind: 'test' }); hurt ||= hero.health.current < health; } });
    const gone = Math.hypot(hero.pos.x - spawn.x, hero.pos.z - spawn.z);
    if (!hidden || hidden > 24) return `He was light for ${hidden} frames`;
    if (hurt) return 'A blow hurt him while he was light';
    if (!hero.root.visible) return 'He never came back';
    if (gone < 1.5 || gone > 7) return `A step of 5 m went ${gone.toFixed(1)} m`;
    if (places.layout.edgeDist(hero.pos.x, hero.pos.z) < 0.3) return 'He ended up over the edge';
  }),
  'a lamp left behind draws enemies away': rule(({ hero, foe, run, THREE }) => {
    hero.forms.take('arrive', 'decoy');
    const e = foe(-3, -2.5), from = hero.pos.clone();
    run(1.2);
    e.reel(0.05); run(0.3); // so that it is not in the middle of a leap
    hero.act('lightstep', 0, 7); run(2);
    const lamp = e.pos.distanceTo(from), him = e.pos.distanceTo(hero.pos);
    if (e.prey === hero) return 'It did not care about the lamp';
    if (lamp > him) return `It stood ${lamp.toFixed(1)} m from the lamp and ${him.toFixed(1)} m from him`;
    run(3);
    if (e.prey !== hero) return 'It never lost interest in the lamp';
  }),
  'the shelter catches a blow and dazzles who dealt it': rule(({ hero, fight, foe, run }) => {
    const e = foe(0, 2.2), health = hero.health.current;
    hero.act('haven'); run(0.3);
    fight.strike(hero, { from: e, damage: 30, kind: 'test' });
    if (hero.health.current < health) return 'The blow went through';
    run(0.1);
    if (!e.dazzled) return 'The attacker sees as well as before';
  }),
  'nothing is left behind when he travels': rule(({ hero, run, spawn }) => {
    const count = () => { let n = 0; hero.root.parent.traverseVisible((o) => { if (o.isMesh && o.geometry === hero.craft.lamp.mesh.geometry) n++; }); return n; }, before = count();
    hero.act('beacon', 0, 4); run(1);
    if (count() !== before + 1) return `The beacon hung ${count() - before} lamps`;
    hero.act('lightstep', 0, 4); run(0.18);
    hero.place(spawn.x, spawn.z, 0);
    if (count() !== before) return 'A lamp stayed in the air';
    if (!hero.root.visible) return 'He stayed invisible';
  }),
  'he finds staves and nothing else to fight with, and none is far stronger than the others': rule(({ hero, dummy, run, blows }) => {
    const { loot } = fun, seen = new Set(), rate = {};
    for (let i = 0; i < 120; i++) seen.add(loot.loot.drop(hero.pos, { rarity: 'common', slot: 'blade' }).kind);
    loot.leave();
    if ([...seen].sort().join() !== 'crook,hoopstaff,lamppost') return `Found: ${[...seen]}`;
    dummy(0, 6);
    for (const kind of seen) {
      let item; do { item = loot.loot.drop(hero.pos, { rarity: 'common', slot: 'blade' }); } while (item.kind !== kind);
      loot.leave(); loot.gear.reset(); loot.gear.take({ ...item, roll: 0.5, level: 1 }); hero.stats.set('steady', { add: { critChance: -1 } });
      run(1); blows.length = 0;
      run(12, () => hero.act('attack', 0));
      rate[kind] = Math.round(blows.reduce((n, h) => n + h.lost, 0) / 12);
    }
    loot.gear.reset(); hero.stats.set('steady');
    const all = Object.values(rate);
    if (Math.max(...all) > Math.min(...all) * 1.2) return `Damage a second: ${JSON.stringify(rate)}`;
  }),
  'each legendary staff does what its card says': rule(({ hero, foe, enemies, run, blows, spawn }) => {
    const { loot } = fun, wrong = [];
    const found = {}; // the same staff each time, so that two measurements differ only in what is measured
    const take = (kind) => {
      let item = found[kind]; while (item?.kind !== kind) item = loot.loot.drop(hero.pos, { rarity: 'legendary', slot: 'blade' });
      found[kind] = item;
      loot.leave(); loot.gear.reset(); loot.gear.take(item); hero.stats.set('steady', { add: { critChance: -1 } });
      enemies.clear(); hero.place(spawn.x, spawn.z, 0); hero.health.heal(1e9); run(0.3); blows.length = 0;
    };
    const lost = (e, seconds) => { const was = e.health.current; run(seconds); return was - e.health.current; };
    take('crook');
    const one = foe(0, 6); one.dazzle(9); hero.act('attack', 0); const alone = lost(one, 1);
    take('crook');
    const two = foe(0, 6); foe(1.5, 7); two.dazzle(9); hero.act('attack', 0); const among = lost(two, 1);
    if (!(alone > among * 1.2)) wrong.push(`crook: ${alone.toFixed(1)} alone, ${among.toFixed(1)} among others`);
    take('hoopstaff');
    hero.energy.fill(); hero.act('flare', 0); run(1.2);
    foe(0, 5); const before = hero.waits('flare'); hero.act('attack', 0); run(1);
    if (before - hero.waits('flare') < 1.2) wrong.push('hoopstaff: a light that landed brought nothing back');
    take('lamppost');
    const plain = hero.stats.now.damage; run(1.2);
    if (!(hero.stats.now.damage > plain * 1.12)) wrong.push('lamppost: standing still gave nothing');
    hero.act('roll', 0); run(0.2);
    if (hero.stats.now.damage > plain * 1.01) wrong.push('lamppost: its light went along');
    loot.gear.reset(); hero.stats.set('steady');
    return wrong.join('; ');
  }),
};
