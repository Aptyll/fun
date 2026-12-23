// Combat effects: warnings stay on top, a crowd of hits does not blind, and the calm setting has no flashes. Same conditions as combat.mjs.
export default {
  'the hero shows through a big body that stands in front of him, and only then': () => {
    const { hero, THREE } = fun, s = hero.silhouette, { spawn } = places.world.map;
    hero.place(spawn.x, spawn.z, 0);
    const eye = hero.pos.clone().add(new THREE.Vector3(0, 20, 17)), big = (dz, height = 2.9) => ({ pos: hero.pos.clone().add(new THREE.Vector3(0, 0, dz)), height, radius: 1 });
    const shown = (...b) => { for (let i = 0; i < 60; i++) s.update(1 / 60, hero, eye, b); return s.shown; };
    const front = shown(big(1.4)), behind = shown(big(-1.6)), small = shown(big(1.4, 0.9));
    shown();
    if (front < 1) return 'He stays hidden behind something big';
    if (behind || small || s.shown) return 'He shines through although nothing big hides him';
  },
  'a pale line runs around the hero while somebody hunts him, and enemies never wear a brighter one': () => {
    const { hero, enemies, THREE } = fun, s = hero.silhouette, { spawn } = places.world.map, eye = new THREE.Vector3(0, 20, 17);
    hero.place(spawn.x, spawn.z, 0); eye.add(hero.pos);
    const lined = (hunted) => { for (let i = 0; i < 90; i++) s.update(1 / 60, hero, eye, [], null, hunted); return s.lined; };
    if (lined(true) < 0.9) return 'No line runs around him in a fight';
    if (lined(false) > 0.03) return 'The line stays when the fight is over';
    const light = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b, his = light(s.edge.uniforms.uColor.value);
    if (enemies.all.some((e) => light(e.body.lineIs) > his * 0.5)) return 'An enemy wears a line as bright as his';
  },
  'the road feels a heavy blow, and forgets it when the hero travels': () => {
    const { combat, THREE, U } = fun, felt = () => U.uQuakes.value.filter((q) => q.w > 0).length;
    combat.clear(); combat.update(1 / 60, 8000);
    if (felt()) return 'The road was already shaking';
    combat.quake(new THREE.Vector3(3, 0, 4), 2.4);
    const q = U.uQuakes.value.find((v) => v.w > 0);
    if (!q || q.x !== 3 || q.y !== 4 || q.z !== 2.4 || q.w !== 8000) return 'A heavy blow did not reach the road';
    combat.clear();
    if (felt()) return 'The road still shook after everything was cleared';
  },
  'the outline of a warning is drawn above every combat effect': () => {
    const { combat, warnings } = fun, over = Math.max(...warnings.mesh.children.map((m) => m.renderOrder)), all = [combat.scars.mesh, combat.sprites.mesh, combat.lights.mesh, combat.motes.mesh, ...combat.dropQuads.map((q) => q.mesh)];
    fun.hero.effects.traverse((o) => { if (o.isMesh) all.push(o); });
    const high = all.filter((m) => m.renderOrder >= over);
    if (high.length) return `${high.length} effects are drawn over the warnings`;
  },
  'blows that land together share one glare': () => {
    const { combat, THREE } = fun, at = new THREE.Vector3(0, 1, 0), bright = (n) => {
      combat.clear(); combat.update(1 / 60, 9000 + n);
      const from = combat.nextLight;
      for (let i = 0; i < n; i++) combat.impact(at, { surface: 'metal', power: 2, floor: 0 });
      let sum = 0;
      for (let i = 0; i < n; i++) sum += combat.li.aVel.array[((from + i) % 24) * 4];
      return sum;
    };
    const one = bright(1), six = bright(6);
    combat.clear();
    if (!(one > 0)) return 'A heavy blow gave no light';
    if (six > one * 2.6) return `Six blows at once shine ${(six / one).toFixed(1)} times as bright as one`;
  },
  'every ability shows something, mastered or plain, and leaves nothing burning': () => {
    const { hero, combat, THREE } = fun, { spawn } = places.world.map, still = new THREE.Vector3(), wrong = [];
    const seen = () => { const on = []; for (const g of [hero.play.group, hero.waves.mesh, hero.guard.group, hero.star.fx.group]) g.traverseVisible((o) => { if (o.isMesh) on.push(o); }); return on.length; };
    let t = 12000;
    const run = (seconds) => { let most = 0; for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; combat.update(1 / 60, t); hero.update(1 / 60, t, still); most = Math.max(most, seen()); } return most; };
    for (const a of hero.forms.list) for (const f of a.forms) {
      hero.forms.fill({ earned: 1e9 }); hero.forms.take(a.role, f.id); hero.forms.lit = () => 4;
      hero.place(spawn.x, spawn.z, 0); run(0.1);
      const before = combat.nextSprite;
      hero.act(a.move, 0, 3);
      const most = run(1.2), drew = combat.nextSprite !== before;
      if (!most && !drew) wrong.push(`${f.id} showed nothing`);
      run(6);
      if (seen()) wrong.push(`${f.id} was still burning after 7 s`);
      hero.act(a.move, 0, 3); hero.place(spawn.x, spawn.z, 0);
      if (seen()) wrong.push(`${f.id} stayed when the hero was put somewhere else`);
    }
    delete hero.forms.lit; hero.forms.fill(null); hero.place(spawn.x, spawn.z, spawn.heading); combat.clear();
    if (wrong.length) return wrong.join('; ');
  },
};
