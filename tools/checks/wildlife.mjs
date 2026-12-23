// Animals keep to safe ground, birds take off and come back. Same rules for checks as in combat.mjs.
export default {
  'birds scatter from the hero and settle again': () => {
    const { wildlife: life } = places.world, at = fun.U.uHero.value, flock = life.flocks[0];
    if (!flock) return;
    let t = 1000;
    const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) life.update((t += 1 / 60)); };
    at.copy(flock.birds[0].at);
    run(1.5);
    const up = flock.birds.filter((b) => b.doing !== 'feed').length;
    at.set(500, 0, 500);
    run(40);
    const down = flock.birds.filter((b) => b.doing === 'feed').length;
    at.copy(fun.hero.pos);
    if (up < flock.birds.length) return `Only ${up} of ${flock.birds.length} birds took off with the hero among them`;
    if (down < flock.birds.length) return `Only ${down} of ${flock.birds.length} birds had landed after 40 seconds`;
  },
  'birds frightened while they come down fly off at their own speed': () => {
    const { wildlife: life } = places.world, at = fun.U.uHero.value, flock = life.flocks[0];
    if (!flock) return;
    let t = 5000, fastest = 0;
    const step = () => { life.update((t += 1 / 60)); for (const b of flock.birds) fastest = Math.max(fastest, b.vel.length()); };
    at.copy(flock.birds[0].at); for (let i = 0; i < 90; i++) step();
    at.set(500, 0, 500);
    for (let i = 0; i < 3600 && !flock.birds.some((b) => b.doing === 'land' && b.wait <= 0 && b.at.y < b.spot.y + 1.5); i++) step();
    at.copy(flock.birds.find((b) => b.doing === 'land')?.spot ?? at);
    for (let i = 0; i < 300; i++) step();
    at.copy(fun.hero.pos);
    if (fastest > 14) return `A ${flock.kind} flew at ${fastest.toFixed(0)} m a second`;
  },
  'animals never leave the ground or stand inside things': () => {
    const { world, layout } = places, life = world.wildlife, at = fun.U.uHero.value;
    let t = 2000, x = world.map.spawn.x, z = world.map.spawn.z, way = 0, wrong = '';
    for (let i = 0; i < 60 * 240 && !wrong; i++) { // four minutes with a hero who wanders everywhere
      if (i % 90 === 0) way = (Math.abs(Math.sin(i * 12.9898) * 43758) % 1) * 6.283;
      const nx = x + Math.sin(way) / 12, nz = z + Math.cos(way) / 12;
      if (layout.edgeDist(nx, nz) > 1) { x = nx; z = nz; } else way += 2;
      at.set(x, 0, z);
      life.update((t += 1 / 60));
      for (const p of life.packs) for (const a of p.all) {
        if (!(layout.edgeDist(a.at.x, a.at.z) > 0.4)) wrong = `A ${p.kind} went over the edge at ${a.at.x.toFixed(1)}, ${a.at.z.toFixed(1)}`;
        if (i > 120 && layout.BLOCKERS.some((b) => Math.hypot(b.x - a.at.x, b.z - a.at.z) < b.r - 0.1)) wrong = `A ${p.kind} stood inside something at ${a.at.x.toFixed(1)}, ${a.at.z.toFixed(1)}`;
      }
    }
    at.copy(fun.hero.pos);
    return wrong;
  },
};
