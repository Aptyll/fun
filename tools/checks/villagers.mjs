// The people of the villages: every one loads, walks without sliding, gets where they are sent, can do every gesture, and can hold another in their arms.
/** Runs in every page before its checks: `await people()` stands them all where the hero is. */
export const setup = () => { window.people = async () => {
  const { THREE, scene, hero, villagers: { Villager, PEOPLE } } = fun, cast = {};
  await Promise.all(Object.entries(PEOPLE).map(async ([id, look]) => { const v = (cast[id] = new Villager(look, hero.pos.x, hero.pos.z, 0)); scene.add(v.root); await v.arrive(); }));
  return { THREE, Villager, cast, at: (v, joint) => v.at(joint, new THREE.Vector3()), run: (v, s, each) => { for (let i = 0; i < s * 60; i++) { v.update(1 / 60); each?.(); } }, end: () => Object.values(cast).forEach((v) => v.dispose()) };
}; };

export default {
  'villagers walk where they are sent without sliding': async () => {
    const { cast, at, run, end } = await people(), wrong = [];
    for (const [id, v] of Object.entries(cast)) for (const fast of [false, true]) {
      const { x, z } = v.pos, foot = v.body.joints.footL.rest.y;
      v.walkTo(x, z + 6, { run: fast, heading: 1 });
      let slid = 0, steps = 0, last = null;
      run(v, 0.8);
      run(v, 1.5, () => { const p = at(v, 'footL'), low = p.y - v.pos.y < foot * 1.05; if (low && last) { slid = Math.max(slid, Math.abs(p.z - last)); steps++; } last = low ? p.z : null; });
      if (!steps) wrong.push(`${id} never puts a foot down`);
      if (slid > 0.012) wrong.push(`${id} slides ${(slid * 100).toFixed(1)} cm a frame ${fast ? 'running' : 'walking'}`);
      run(v, 7);
      if (!v.arrived || Math.hypot(v.pos.x - x, v.pos.z - z - 6) > 0.06) wrong.push(`${id} did not arrive`);
      if (Math.abs(v.heading - 1) > 0.05) wrong.push(`${id} looks the wrong way at the end`);
      v.place(x, z, 0);
    }
    end();
    return wrong.join('; ');
  },
  'villagers can do every gesture, and their models stay small': async () => {
    const { THREE, cast, at, run, end } = await people(), wrong = [], { GESTURES } = fun.villagers, LIMIT = 40000; // triangles in one villager
    for (const [id, v] of Object.entries(cast)) {
      const tris = v.body.mesh.geometry.index.count / 3, shade = v.body.mesh.geometry.userData.shade.count / 3, m = new THREE.Vector3();
      if (tris > LIMIT) wrong.push(`${id} has ${tris} triangles, over ${LIMIT}`);
      if (shade > tris / 2 || shade < 800) wrong.push(`${id} casts a shadow of ${shade} triangles`);
      for (const name of Object.keys(GESTURES)) {
        const act = v.gesture(name);
        run(v, act.length * 0.5);
        for (const j of ['handL', 'handR', 'head']) if (!(m.copy(at(v, j)).sub(v.pos).length() < 3)) wrong.push(`${id} loses a ${j} in ${name}`);
        run(v, act.length * 0.6);
        if (!act.over) wrong.push(`${name} never ends`);
      }
    }
    end();
    return wrong.join('; ');
  },
  'villagers walk upright, kneel on the ground instead of in it, and their elbows never snap round': async () => {
    const { THREE, cast, at, run, end } = await people(), wrong = [];
    for (const [id, v] of Object.entries(cast)) {
      const { x, z } = v.pos, L = v.body.leg, bent = () => at(v, 'thighL').distanceTo(at(v, 'footL')) / L;
      v.walkTo(x, z + 6);
      run(v, 1);
      let straight = 0;
      run(v, 1.6, () => { if (v.feet.footL.down) straight = Math.max(straight, bent()); });
      if (straight < 0.965) wrong.push(`${id} walks with knees bent: ${straight.toFixed(3)} of a straight leg`);
      v.place(x, z, 0); v.be('kneel');
      run(v, 1.2);
      const toes = new THREE.Vector3(0, -v.body.joints.footR.rest.y, v.body.toe), low = v.body.point('footR', new THREE.Vector3(), 0, toes.y, toes.z).y - v.pos.y, knee = at(v, 'shinR').y - v.pos.y;
      if (low < -0.03 || low > 0.05) wrong.push(`${id} kneels with the toes ${(low * 100).toFixed(0)} cm from the ground`);
      if (knee < 0.02) wrong.push(`${id} kneels with a knee in the ground`);
      v.be('stand'); run(v, 1);
      v.gesture('cheer');
      let turned = 0, last = at(v, 'foreR');
      run(v, 0.6, () => { const now = at(v, 'foreR'); turned = Math.max(turned, now.distanceTo(last)); last = now; });
      if (turned > v.body.arm * 0.25) wrong.push(`${id}'s elbow jumps ${(turned * 100).toFixed(0)} cm in one frame`);
      v.place(x, z, 0);
    }
    end();
    return wrong.join('; ');
  },
  'a father and his daughter can hold each other': async () => {
    const { Villager, cast: { corin, posy }, at, run, end } = await people(), wrong = [], { x, z } = corin.pos;
    corin.place(x, z, 1.2); posy.place(x, z + 2, Math.PI); // she comes the last steps alone, and he turns to her
    corin.embrace(posy);
    run({ update: (dt) => { corin.update(dt); posy.update(dt); } }, 5);
    const apart = Math.hypot(posy.pos.x - corin.pos.x, posy.pos.z - corin.pos.z), close = Villager.closeness(corin, posy);
    if (Math.abs(apart - close) > 0.1) wrong.push(`Posy stops ${apart.toFixed(2)} m from her father instead of ${close.toFixed(2)}`);
    for (const [a, b] of [[corin, posy], [posy, corin]]) for (const h of ['handL', 'handR']) {
      const d = at(a, h).distanceTo(at(b, 'chest'));
      if (d > 0.4) wrong.push(`${a.def.name}'s ${h} is ${d.toFixed(2)} m from ${b.def.name}`);
    }
    corin.release();
    run({ update: (dt) => { corin.update(dt); posy.update(dt); } }, 2);
    if (corin.being !== 'stand') wrong.push('Corin stays on his knee');
    end();
    return wrong.join('; ');
  },
};
