// The lamp caravan: its road is free, it gets through alone, it can be stopped and helped up, and it leaves nothing behind. See combat.mjs for how a check works.
export const setup = () => { window.caravanSetup = async () => {
  if (places.world.map.id !== 'autumn') await fun.travel('autumn');
  const { events, hero, warnings, enemies, THREE } = fun, caravan = events.all.find((e) => e.id === 'caravan'), still = new THREE.Vector3(), gifts = [], gift = events.g.gift;
  await caravan.prepare();
  events.leave(); events.wait = 1e9; events.g.gift = (a, b, best) => gifts.push(best);
  hero.stats.set('check', { add: { health: 5000 } }); hero.health.heal(1e4); hero.place(-30, 17, 1);
  let clock = 900;
  const run = (seconds, until = () => false) => { for (let i = 0; i < seconds * 30 && !until(); i++) { clock += 1 / 30; fun.U.uTime.value = clock; hero.update(1 / 30, clock, still); fun.combat.update(1 / 30, clock); warnings.update(clock); events.update(1 / 30, true); enemies.update(1 / 30, clock); } return until(); };
  const beside = (side = 2.9, ahead = 0.4) => { const b = caravan.body, s = Math.sin(b.heading), c = Math.cos(b.heading); hero.place(b.root.x + c * side + s * ahead, b.root.z - s * side + c * ahead, b.heading); };
  const before = { blockers: places.layout.BLOCKERS.length, fighters: fun.fight.fighters.size };
  events.begin('caravan'); await new Promise((r) => setTimeout(r, 50));
  return { events, hero, caravan, run, beside, gifts, before, fell() { for (const e of caravan.fighters()) if (e.hunting) fun.fight.strike(e, { from: hero, damage: 1e6, kind: 'test' }); },
    done() { events.leave(); events.g.gift = gift; hero.stats.set('check', {}); hero.health.heal(1e4); events.wait = 1e9; } };
}; };
export default {
  'the wagon and everyone with it fit through their whole road': async () => {
    const { caravan, run, done } = await caravanSetup(), wrong = new Set();
    try {
      const { BLOCKERS, edgeDist } = places.layout, own = new Set(caravan.solid), fixed = BLOCKERS.filter((b) => !own.has(b));
      caravan.calm();
      const ended = run(120, () => {
        const b = caravan.body, tight = (p, r, who) => { for (const o of fixed) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + r) wrong.add(`${who} went through something at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`); if (edgeDist(p.x, p.z) < r) wrong.add(`${who} went over the edge`); };
        tight(b.root, 1.05, 'the wagon'); tight(b.ox, 0.6, 'the ox');
        if (![b.root.x, b.root.z, ...b.mesh.skeleton.bones[0].matrixWorld.elements].every(Number.isFinite)) wrong.add('it is nowhere');
        return caravan.outcome;
      });
      if (!ended) wrong.add(`it never arrived: ${caravan.mood} at ${caravan.at.x.toFixed(1)}, ${caravan.at.z.toFixed(1)}`);
      if (caravan.outcome !== 'passed') wrong.add(`nobody helped, and it is ${caravan.outcome}`);
    } finally { done(); }
    return [...wrong].join('; ');
  },
  'with nobody near it is left in peace, and packs up unseen': async () => {
    const { hero, caravan, run, gifts, before, done } = await caravanSetup(), wrong = [];
    try {
      hero.place(-30, 17, 1); hero.pos.set(8, 0, 12);
      if (!run(120, () => caravan.outcome)) wrong.push('it never arrived');
      if (caravan.stops) wrong.push('it was stopped with nobody there');
      if (gifts.length) wrong.push('someone who was not there was thanked');
      run(200);
      if (!caravan.over || caravan.body.mesh.visible) wrong.push('it is still there');
      run(1);
      if (places.layout.BLOCKERS.length !== before.blockers) wrong.push('something of it still blocks the ground');
      if (fun.fight.fighters.size > before.fighters) wrong.push('someone still lies in wait');
      if (fun.enemies.lull) wrong.push('the fights along the road still sleep');
    } finally { done(); }
    return wrong.join('; ');
  },
  'attackers stop it, someone beside it lights its lamps, and it comes home': async () => {
    const { hero, caravan, run, beside, gifts, fell, done } = await caravanSetup(), wrong = [], { sounds } = fun, play = sounds.play, heard = new Set();
    sounds.play = function (name, o) { heard.add(name); return play.call(this, name, o); };
    try {
      run(12, () => caravan.s > caravan.traps[0].plan.at * caravan.road.length - 0.3); beside();
      if (!run(5, () => caravan.trap)) return 'nobody attacked';
      const s = caravan.s;
      run(1); caravan.health.current = 1; hero.pos.x += 7;
      if (!run(40, () => caravan.mood === 'dark')) wrong.push('they never brought it down');
      if (caravan.s - s > 0.6) wrong.push('it drove on through the fight');
      if (caravan.burning) wrong.push('its lamps burn although it is down');
      while (caravan.trap) { fell(); run(1); }
      hero.pos.set(8, 0, 12); run(4); if (caravan.mood !== 'dark') wrong.push('it got up by itself at once');
      beside(2.6, 0);
      if (!run(6, () => caravan.mood === 'road')) wrong.push('standing beside it did not help');
      const left = () => { if (caravan.trap) fell(); beside(-2.9, -2.2); return caravan.outcome; };
      if (!run(120, left)) wrong.push('it never came home');
      if (caravan.outcome !== 'won') wrong.push(`it came home ${caravan.outcome}`);
      if (gifts.join() !== 'rare') wrong.push(`the player got ${gifts.join() || 'nothing'}`);
      hero.health.current = 10; run(8);
      const t = caravan.table; hero.place(t.x, t.z + 1, 3); run(0.3);
      if (!caravan.fed || hero.health.current < 100) wrong.push('there was no soup');
      for (const n of heard) if (/caravan/.test(n) && !sounds.has(n)) wrong.push(`${n} does not exist`);
      for (const n of ['hoof', 'roll', 'hit', 'stop', 'lamp', 'rise', 'market']) if (!heard.has(`event.caravan.${n}`)) wrong.push(`${n} was never heard`);
    } finally { delete sounds.play; done(); }
    return wrong.join('; ');
  },
};
