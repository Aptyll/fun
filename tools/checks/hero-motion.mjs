// How the hero moves: feet that stay where they are put, blows that land when they always did.
export default {
  'feet hold the ground while he runs in a circle, turns back and stops': () => {
    const { hero, THREE } = fun, { spawn } = places.world.map, want = new THREE.Vector3(), feet = {};
    hero.place(spawn.x, spawn.z, 0);
    let slip = 0, way = 0;
    for (let i = 0; i < 260; i++) {
      const a = i < 130 ? i * 0.05 : 130 * 0.05 + Math.PI + (i - 130) * 0.05;
      i < 220 ? want.set(Math.sin(a), 0, Math.cos(a)) : want.set(0, 0, 0);
      const { x, z } = hero.pos;
      hero.update(1 / 60, 5 + i / 60, want);
      way += Math.hypot(hero.pos.x - x, hero.pos.z - z);
      for (const n of ['L', 'R']) {
        const p = hero.rig.point(`toe${n}`, new THREE.Vector3()), low = p.y - hero.pos.y < 0.05;
        if (low && feet[n]?.low) slip += Math.hypot(p.x - feet[n].p.x, p.z - feet[n].p.z);
        feet[n] = { p, low };
      }
    }
    if (way < 8) return `He only got ${way.toFixed(1)} m; the test needs open ground`;
    if (slip > way * 0.1) return `His feet slid ${(slip * 100).toFixed(0)} cm over ${way.toFixed(1)} m`; // 2% now, 18% before feet were held
  },
  'he turns on the spot by stepping, and ends in his stance': () => {
    const { hero, THREE } = fun, { spawn } = places.world.map, still = new THREE.Vector3();
    hero.place(spawn.x, spawn.z, 0);
    for (let i = 0; i < 30; i++) hero.update(1 / 60, 5 + i / 60, still);
    for (let i = 0; i < 90; i++) { if (i < 30) hero.heading += Math.PI / 30; hero.update(1 / 60, 6 + i / 60, still); }
    const [l, r] = ['L', 'R'].map((n) => hero.rig.point(`foot${n}`, new THREE.Vector3()).sub(hero.pos));
    if (l.x > -0.02 || r.x < 0.02) return `After half a turn his feet stand crossed (left ${l.x.toFixed(2)}, right ${r.x.toFixed(2)})`;
  },
  'blows land when they always did': () => {
    const { hero, fight, THREE } = fun, { spawn } = places.world.map, still = new THREE.Vector3(), wrong = [];
    const due = { slash: 0.21, whirl: 0.24, wave: 0.24, leap: 0.5, slam: 0.28, reap: 0.29 }; // seconds after the move starts; change these only with the threads that balance fights
    let landed = null, now = 0;
    fight.on('swing', () => { landed ??= now; });
    for (const [move, at] of Object.entries(due)) {
      hero.place(spawn.x, spawn.z, 0);
      landed = null;
      hero.wield(move === 'reap' ? 'cleaver' : undefined);
      hero.act(move === 'reap' ? 'attack' : move);
      for (let i = 1; i <= 120; i++) { now = i / 60; hero.update(1 / 60, 5 + now, still); }
      if (landed === null || Math.abs(landed - at) > 0.035) wrong.push(`${move} after ${landed?.toFixed(3)} s, not ${at}`);
    }
    if (wrong.length) return wrong.join('; ');
  },
};
