// Small things that break the illusion: walking through stone, bodies stuck at the brink, a head in the ground. See combat.mjs for how a check works.
export default {
  'no one walks through a tall stone': () => {
    const { THREE, hero } = fun, { layout, world } = places, v = new THREE.Vector3(), m = new THREE.Matrix4(), R = hero.radius, inside = [];
    const open = (x, z) => layout.edgeDist(x, z) >= R + 0.6 && layout.BLOCKERS.every((b) => Math.hypot(x - b.x, z - b.z) >= b.r + R);
    let stones = 0;
    world.solid.traverse((g) => {
      if (!/^(rock|block)\d/.test(g.name)) return;
      for (const mesh of g.children) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        stones++;
        const p = mesh.geometry.getAttribute('position'), floor = layout.heightAt(m.elements[12], m.elements[14]);
        let tall = 0, bare = 0;
        for (let k = 0; k < p.count; k++) if (v.fromBufferAttribute(p, k).applyMatrix4(m).y > floor + 0.6) { tall++; if (open(v.x, v.z)) bare++; }
        if (bare > tall * 0.15) inside.push(`${m.elements[12].toFixed(1)}, ${m.elements[14].toFixed(1)}`); // a corner may stick out of the round area
      }
    });
    if (!stones) return 'Found no stones to look at. Were the groups in src/world/dress.ts renamed?';
    if (inside.length) return `${inside.length} of ${stones} stones can be walked into, the first at ${inside[0]}`;
  },
  'whoever lands at the brink can walk back': () => {
    const { hero, THREE } = fun, { layout, world } = places, want = new THREE.Vector3(), { spawn } = world.map;
    // a place at the edge with nothing in the way, found by looking outward from the start in every direction
    const clear = (x, z) => layout.BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + 0.6);
    let spot;
    for (let a = 0; a < 6.28 && !spot; a += 0.1) {
      const dx = Math.sin(a), dz = Math.cos(a);
      let d = 0;
      while (layout.edgeDist(spawn.x + dx * d, spawn.z + dz * d) > 0.3) d += 0.05;
      if ([0, 0.5, 1, 1.5, 2].every((k) => clear(spawn.x + dx * (d - k), spawn.z + dz * (d - k)))) spot = { x: spawn.x + dx * d, z: spawn.z + dz * d, dx, dz };
    }
    let stuck = '';
    if (!spot) return 'Found no free place at the edge to test';
    const from = layout.edgeDist(spot.x, spot.z), after = (way) => {
      hero.place(spot.x, spot.z, 0);
      want.set(spot.dx * way, 0, spot.dz * way);
      for (let i = 0; i < 60; i++) hero.update(1 / 60, 5 + i / 60, want);
      return layout.edgeDist(hero.pos.x, hero.pos.z);
    };
    if (after(-1) < from + 0.5) stuck = 'The hero could not walk inland from the edge';
    else if (after(1) < from - 0.05) stuck = 'The hero walked further out over the edge';
    hero.place(spawn.x, spawn.z, spawn.heading);
    return stuck;
  },
  'a dodge keeps the head out of the ground': () => {
    const { hero, THREE } = fun, { spawn } = places.world.map, still = new THREE.Vector3(), v = new THREE.Vector3();
    const body = hero.root.children.find((o) => o.isSkinnedMesh), n = body.geometry.attributes.position.count;
    hero.place(spawn.x, spawn.z, spawn.heading);
    for (let i = 0; i < 30; i++) hero.update(1 / 60, 5 + i / 60, still);
    hero.act('roll');
    let low = 0;
    for (let i = 0; i < 40; i++) {
      hero.update(1 / 60, 6 + i / 60, still);
      for (let k = 0; k < n; k += 11) low = Math.min(low, body.getVertexPosition(k, v).applyMatrix4(body.matrixWorld).y - hero.pos.y);
    }
    hero.place(spawn.x, spawn.z, spawn.heading);
    if (low < -0.09) return `Part of the hero dips ${(-low * 100).toFixed(0)} cm into the ground`;
  },
  'browser shortcuts stay with the browser, and test keys stay out of the game': () => {
    const { hero } = fun, { sky } = places.world, asked = [], { act } = hero, { nextHour, nextWeather } = sky;
    hero.act = (m) => asked.push(m);
    sky.nextHour = () => asked.push('the next hour');
    sky.nextWeather = () => asked.push('other weather');
    const press = (code, more = {}) => { const e = new KeyboardEvent('keydown', { code, cancelable: true, bubbles: true, ...more }); dispatchEvent(e); dispatchEvent(new KeyboardEvent('keyup', { code })); return e.defaultPrevented; };
    const kept = ['KeyF', 'Digit1', 'Digit2'].filter((c) => press(c, { ctrlKey: true }) || press(c, { metaKey: true }));
    press('KeyU'); press('KeyY');
    const wrong = asked.splice(0);
    press('Digit2');
    delete hero.act; delete sky.nextHour; delete sky.nextWeather;
    if (hero.act !== act || sky.nextHour !== nextHour || sky.nextWeather !== nextWeather) return 'The check did not clean up after itself';
    if (kept.length) return `The game swallows Ctrl or Cmd with ${kept.join(', ')}`;
    if (wrong.length) return `Keys a player may press by accident caused: ${wrong.join(', ')}`;
    if (asked[0] !== 'wave') return '2 alone no longer sends the wave, so this check proves nothing';
  },
  'leaves give way in front of a hunting enemy, and close again': () => {
    const { hero, enemies, fight, U, THREE } = fun, { spawn } = places.world.map, still = new THREE.Vector3(), foes = U.uFoes.value;
    const run = (n) => { for (let i = 0; i < n; i++) { hero.health.heal(1e9); hero.update(1 / 60, 90 + i / 60, still); enemies.update(1 / 60, 90 + i / 60); } };
    enemies.clear(); // one left hunting by an earlier check would rightly keep the leaves thin
    hero.place(spawn.x, spawn.z, spawn.heading);
    const foe = enemies.spawn('rustling', spawn.x - 3, spawn.z, { level: 1, elite: false }, true);
    foe.rouse();
    run(90);
    const open = foes.some((f) => f.w > 0.9 && Math.hypot(foe.pos.x - f.x, foe.pos.z - f.z) < 0.5);
    for (const e of [foe, ...enemies.all.filter((e) => e !== foe && e.hunting)]) fight.strike(e, { from: null, damage: 1e6, kind: 'test' }); // a fight near the entrance may have joined in
    run(240);
    const shut = foes.every((f) => f.w === 0);
    hero.place(spawn.x, spawn.z, spawn.heading);
    if (!open) return 'An enemy hunts the hero, but no leaves thin out in front of it';
    if (!shut) return 'Leaves stay thin although no enemy is left';
  },
};
