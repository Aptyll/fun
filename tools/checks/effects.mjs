// Combat effects: warnings stay on top, a crowd of hits does not blind, and the calm setting has no flashes. Same conditions as combat.mjs.
export default {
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
};
