// The land answers strong moves, and only those.
export default {
  'a whirl sends a draft through the grass, a plain cut does not, and a dodge parts what lies on its way': () => {
    const { hero, combat, U, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map; let t = 200;
    const step = (n) => { for (let i = 0; i < n; i++) { t += 1 / 60; U.uTime.value = t; combat.update(1 / 60, t); hero.update(1 / 60, t, still); } };
    const sent = (move) => { const from = t; hero.act(move, 0); step(90); return U.uDrafts.value.filter((d) => d.w >= from).map((d) => d.clone()); };
    hero.place(spawn.x, spawn.z, 0); step(60);
    const cut = sent('attack'); step(60);
    const whirl = sent('whirl'); step(60);
    const at = hero.pos.clone(), roll = sent('roll');
    step(60); hero.place(spawn.x, spawn.z, 0);
    if (cut.length) return `A plain cut sent ${cut.length}`;
    if (whirl.length !== 1 || whirl[0].z < 3) return `The whirl sent ${JSON.stringify(whirl)}`;
    if (roll.length !== 3 || Math.hypot(roll[2].x - at.x, roll[2].y - at.z) < 1.5) return `The dodge sent ${JSON.stringify(roll)}`;
  },
};
