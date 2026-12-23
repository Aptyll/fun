// What elites, learned abilities and legendary items sound like. See combat.mjs for how a check works.
export default {
  'every elite power is heard before it hurts, for as long as its warning lasts': async () => {
    if (places.world.map.id !== 'autumn') return;
    const { hero, fight, enemies, warnings, sounds, U, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, wrong = [], play = sounds.play, x = -12, z = 3.4;
    // what hurts, its warning, and the seconds between the two (a ring needs a moment to reach the hero)
    const POWERS = { ringing: ['ring', 'warn.ringing.ring', 0.55, 1.7], brimming: ['burst', 'warn.brimming.', 1, 1.3], tethered: ['tether', 'warn.tethered.line', 0.8, 25], drawing: ['crush', 'warn.drawing.pull', 1.5, 1.65], smouldering: ['scorch', 'enemy.smouldering.trail', 0.4, 6] };
    let t = 1500, heard = [], hurt = {};
    enemies.clear();
    sounds.play = function (name, o) { heard.push([name, t]); return play.call(this, name, o); };
    fight.on('hit', (h) => { if (h.target === hero) hurt[h.kind] ??= t; });
    const step = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); hero.update(1 / 60, t, still); hero.health.current = hero.health.max; enemies.update(1 / 60, t); };
    try {
      for (const [power, [blow, warning, least, most]] of Object.entries(POWERS)) {
        heard = []; hurt = {};
        hero.place(x, z, 0);
        const foe = enemies.spawn('rustling', x - 3, z, { level: 1, elite: true, power }, true), other = enemies.spawn('rustling', x + 3, z, { level: 1, elite: false }, true);
        foe.rouse(0, true); other.rouse();
        for (let i = 0; i < 1500 && !hurt[blow]; i++) {
          if (blow === 'burst') { hero.place(foe.pos.x + 1, foe.pos.z + 1, 0); if (i > 60 && i % 90 === 0 && foe.health.ratio > 0.3) fight.strike(foe, { from: null, damage: foe.health.max * 0.12, kind: 'test' }); }
          if (blow === 'scorch' && foe.pos.distanceTo(hero.pos) > 1.5) { const s = enemies.light.scorches.at(-1); if (s) hero.place(s.b.x, s.b.z, 0); }
          if (blow === 'tether' && i % 30 === 0) hero.place((foe.pos.x + other.pos.x) / 2, (foe.pos.z + other.pos.z) / 2, 0);
          step();
        }
        const lead = hurt[blow] - (heard.filter(([n, at]) => n.startsWith(warning) && at < hurt[blow] - least + 0.05).at(-1)?.[1] ?? NaN);
        if (!hurt[blow]) wrong.push(`${power}: it never hurt the hero in 25 seconds`);
        else if (!(lead <= most)) wrong.push(`${power}: no ${warning} between ${least} and ${most} seconds before it hurt`);
        for (const e of [foe, other]) { if (e.hidden) step(); fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); }
        for (let i = 0; i < 480; i++) step();
        if (power === 'brimming' && !heard.some(([n]) => n === 'warn.brimming.last')) wrong.push('brimming: its last burst came without a sound');
      }
    } finally { sounds.play = play; }
    hero.place(spawn.x, spawn.z, spawn.heading);
    await enemies.enter(places.world.map.encounters);
    return wrong.join('\n          ');
  },
  'ember guard and falling star are heard': () => {
    const { hero, fight, sounds, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, play = sounds.play, heard = [];
    let t = 1800;
    const run = (s) => { for (let i = 0; i < s * 60; i++) hero.update(1 / 60, (t += 1 / 60), still); };
    sounds.play = function (name) { heard.push(name); };
    try {
      hero.forms.fill({ earned: 1e9 });
      hero.place(spawn.x, spawn.z, 0);
      hero.act('guard'); run(0.3); fight.strike(hero, { from: null, damage: 5, kind: 'test' }); run(1);
      hero.act('star', 0, 4); run(1.6);
    } finally { sounds.play = play; hero.forms.fill(null); hero.place(spawn.x, spawn.z, spawn.heading); }
    const silent = ['guard.raise', 'guard.catch', 'star.call', 'star.fall', 'star.land'].filter((n) => !heard.includes(n));
    if (silent.length) return `Not heard: ${silent.join(', ')}`;
  },
};
