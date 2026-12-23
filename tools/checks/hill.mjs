// The Wandering Hill: it goes its way in peace, leaves nothing behind, and can be freed. See combat.mjs for how a check works.
export const setup = () => { window.hillSetup = async () => {
  if (places.world.map.id !== 'autumn') await fun.travel('autumn');
  const { events, hero, warnings, THREE } = fun, hill = events.all.find((e) => e.id === 'hill'), still = new THREE.Vector3();
  await hill.prepare();
  events.leave(); events.wait = 1e9;
  hero.stats.set('check', { add: { health: 5000 } }); hero.health.heal(1e4); hero.place(-31.6, -11.6, 3.1);
  let clock = 900;
  const run = (seconds, until = () => false) => { for (let i = 0; i < seconds * 30 && !until(); i++) { clock += 1 / 30; hero.update(1 / 30, clock, still); fun.combat.update(1 / 30, clock); warnings.update(clock); events.update(1 / 30, true); } return until(); };
  events.begin('hill'); await new Promise((r) => setTimeout(r, 50));
  return { events, hero, hill, run, done() { events.leave(); hero.stats.set('check', {}); hero.health.heal(1e4); events.wait = 1e9; } };
}; };
export default {
  'the giant crosses the land and harms nobody who lets it be': async () => {
    const { hero, hill, events, run, done } = await hillSetup(), before = places.layout.BLOCKERS.length, wrong = [];
    try {
      const { limbs } = hill.body, health = hero.health.current;
      let worst = 0, stuck = 0, last = hill.at.clone();
      const ended = run(400, () => {
        const mid = Object.values(limbs).reduce((v, l) => v.add(l.at), hill.at.clone().set(0, 0, 0)).multiplyScalar(0.25);
        worst = Math.max(worst, Math.hypot(mid.x - hill.at.x, mid.z - hill.at.z));
        if (hill.mood === 'walk' && hill.at.distanceTo(last) < 1e-4) stuck++; last = hill.at.clone();
        return hill.outcome !== null;
      });
      if (!ended) wrong.push(`it never got home: ${hill.at.toArray().map(Math.round)}, ${hill.mood}`);
      if (hill.outcome === 'won') wrong.push('it was freed by nobody');
      if (hero.health.current < health) wrong.push('it hurt a bystander');
      if (worst > 1.6) wrong.push(`its limbs were left ${worst.toFixed(1)} m behind`);
      if (stuck > 60) wrong.push('it got stuck');
      run(80);
      if (hill.body.group.visible) wrong.push('it is still there');
      if (places.layout.BLOCKERS.length !== before - 4) wrong.push('its feet still block the ground');
    } finally { done(); }
    return wrong.join('; ');
  },
  'struck, it warns of every blow; its crystals break and free it': async () => {
    const { hero, hill, events, run, done } = await hillSetup(), wrong = [], heard = new Set(), { fight, warnings, sounds } = fun, play = sounds.play, gift = events.g.gift, gifts = [];
    sounds.play = function (name, o) { heard.add(name); return play.call(this, name, o); }; events.g.gift = (a, b, best) => gifts.push(best);
    try {
      run(60, () => hill.mood === 'stay');
      const hit = (damage) => { const c = hill.crystals.find((o) => fight.fighters.has(o) && !o.health.dead && !o.safe); if (c) fight.strike(c, { from: hero, damage, kind: 'test' }); return c; };
      if (hill.crystals.find((c) => !c.limb && fight.fighters.has(c))) wrong.push('the crystal on its back can be struck from the start');
      hit(10); if (hill.mood !== 'fight') wrong.push('it did not mind being struck');
      for (const name of ['stomp', 'sweep', 'shake']) {
        const l = hill.body.limbs.handL.at; hero.place(l.x, l.z + 1.4, 3.1); hill.move = null; run(0.5);
        const n = warnings.live.length, h = hero.health.current;
        hill.move = name === 'stomp' ? hill.stomp('handL', hero.pos) : name === 'sweep' ? hill.sweep(0.2) : hill.shake(hero.pos);
        run(0.1); if (warnings.live.length <= n) wrong.push(`${name} came without a warning`);
        if (!heard.has(`warn.hill.${name}`)) wrong.push(`${name} was silent`);
        run(6, () => !hill.move); if (hero.health.current >= h) wrong.push(`${name} hit nobody who stood in it`);
      }
      for (let i = 0; i < 5 && !hill.outcome; i++) { hill.move = null; if (!hit(1e5)) wrong.push(`nothing to strike after ${i} crystals`); if (i < 4 && hill.mood !== 'stumble') wrong.push('it did not stumble'); run(7); }
      if (hill.outcome !== 'won') wrong.push(`all broken, and it is ${hill.outcome}`);
      if (gifts.length !== 1 || !['rare', 'legendary'].includes(gifts[0])) wrong.push(`the player got ${gifts.join() || 'nothing'}`);
      run(90); if (hill.body.group.visible) wrong.push('it did not leave');
      for (const s of heard) if (/hill/.test(s) && !sounds.has(s)) wrong.push(`${s} does not exist`);
    } finally { delete sounds.play; events.g.gift = gift; done(); }
    return wrong.join('; ');
  },
};
