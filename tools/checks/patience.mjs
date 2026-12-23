// Help for someone stuck at a boss: when it begins, what it changes, and when it ends. See combat.mjs for how checks work.
export default {
  'help at a boss begins with the third fall, grows, and ends when it is beaten': () => {
    const { patience } = fun, steps = [], stored = [], keep = patience.keep;
    patience.keep = (all) => stored.push({ ...all });
    patience.fill(null);
    for (let i = 0; i < 9; i++) { steps.push(patience.steps('gatewarden')); patience.fell('gatewarden'); }
    const other = patience.steps('snuffer'), last = stored.at(-1);
    patience.fill(JSON.parse(JSON.stringify(last)));
    const back = patience.steps('gatewarden');
    patience.beaten('gatewarden');
    const after = patience.steps('gatewarden'), end = stored.at(-1);
    patience.fill({ gatewarden: 'many', snuffer: -3 }); // a damaged saved game
    const odd = patience.steps('gatewarden') + patience.steps('snuffer');
    patience.keep = keep; patience.fill(null);
    if (steps.join() !== '0,0,0,1,2,3,4,4,4') return `Steps of help by falls: ${steps}`;
    if (other) return 'Falls at one boss brought help at another';
    if (back !== 4) return `After coming back to the game it was ${back} instead of 4`;
    if (after || end.gatewarden !== 0) return 'It went on after the boss was beaten';
    if (odd) return 'A damaged saved game gave help';
  },
  'the Gatewarden warns longer and hits softer for someone who is stuck, and not before': async () => {
    const { boss, hero, fight, patience, warnings, THREE } = fun, still = new THREE.Vector3(), start = places.world.map.id;
    if (start !== 'autumn') await fun.travel('autumn');
    boss.enter('autumn'); await boss.load();
    const b = boss.now;
    if (!b) return 'The model did not load';
    let clock = 5000, lost = 0;
    fight.on('hit', (h) => { if (h.target === hero && h.kind === 'slam') lost = h.damage; });
    const slam = (falls) => {
      patience.fill({ gatewarden: falls });
      hero.health.heal(1e6); hero.place(b.pos.x + Math.sin(b.heading) * 3.5, b.pos.z + Math.cos(b.heading) * 3.5, 0);
      b.state = 'ready'; b.act = null; lost = 0;
      b.begin('slam');
      const w = b.live.at(-1), seconds = w.end - w.start;
      for (let i = 0; i < 240 && !lost; i++) { clock += 1 / 60; warnings.update(clock); hero.update(1 / 60, clock, still); boss.update(1 / 60, clock); }
      return { seconds, lost };
    };
    b.time = clock; warnings.update(clock);
    const first = slam(0), second = slam(2), stuck = slam(6);
    patience.fill(null); b.calmDown(); hero.health.heal(1e6);
    boss.enter(places.world.map.id); await boss.load();
    if (start !== 'autumn') await fun.travel(start);
    if (!first.lost || !stuck.lost) return `A slam missed a hero who stood still: ${JSON.stringify([first, stuck])}`;
    if (Math.abs(first.seconds - second.seconds) > 0.001 || Math.abs(first.lost - second.lost) > 0.01) return `It changed after two falls: ${JSON.stringify([first, second])}`;
    if (stuck.seconds < first.seconds * 1.4) return `The warning went from ${first.seconds.toFixed(2)} s only to ${stuck.seconds.toFixed(2)} s`;
    if (stuck.lost > first.lost * 0.6) return `The blow went from ${first.lost.toFixed(0)} only to ${stuck.lost.toFixed(0)}`;
  },
};
