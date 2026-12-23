// Mist hides places, never dangers. Same rules as in combat.mjs.
export default {
  'the open lands by day have no mist': () => {
    const { sky } = places.world, { mist } = fun.pipe;
    for (let i = 0; i < 4 && sky.share('golden') < 0.99; i++) { sky.nextHour(); for (let k = 0; k < 100; k++) sky.advance(0.1); }
    for (let i = 0; i < 1200 && sky.share('golden') > 0.99; i++) { sky.advance(0.1); places.world.update(0.1, i / 10, fun.hero.pos); if (mist.on) return `Mist after ${i / 10} s of golden light`; }
  },
  'mist parts around whoever hunts the hero, and closes again': () => {
    const { mist } = fun.pipe, { uVeil } = fun.U, foe = { hunting: true, pos: { x: 11, z: 3 } }, read = () => mist.open[(Math.floor(3 / 0.5) & 63) * 64 + (Math.floor(11 / 0.5) & 63)];
    const steps = (n, duel) => { for (let i = 0; i < n; i++) { uVeil.value = 0.8; mist.update(1 / 30, { x: 0, z: 0 }, [foe], duel); } };
    foe.hunting = false; steps(5);
    if (read() > 0) return 'It gives away an enemy that has not noticed the hero';
    foe.hunting = true; steps(15);
    if (read() < 0.9) return `Half a second after noticing the hero, an enemy is still hidden: ${read().toFixed(2)}`;
    steps(600);
    if (read() < 0.9) return 'An enemy sank back into the mist while hunting';
    foe.hunting = false; steps(300);
    if (read() > 0) return 'The mist never closed';
    steps(60, true);
    if (mist.on) return 'Mist lies over a boss fight';
    steps(120); uVeil.value = 0;
  },
};
