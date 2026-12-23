// The next map can be built in passing while another is played (src/world/land.ts). It must come out exactly as it does behind the loading screen,
// and the land being played must not notice.
export const setup = [() => {
  /** Everything a land consists of as one line per thing, so two can be compared. */
  window.landPrint = (w) => {
    const { U } = fun, L = places.layout, out = [];
    const sum = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return `${h >>> 0}:${b.length}`; };
    for (const root of [w.solid, w.glow]) root.traverse((o) => {
      let s = `${o.type} ${o.name} ${o.layers.mask} ${o.renderOrder} ${sum(new Float64Array(o.matrix.elements))} ${sum(new Float64Array([...o.position, ...o.scale]))}`;
      if (o.isMesh) for (const [k, a] of Object.entries(o.geometry.attributes)) s += ` ${k} ${sum(a.array)}`;
      if (o.isInstancedMesh) s += ` copies ${o.count} ${sum(o.instanceMatrix.array)}`;
      out.push(s);
    });
    for (const k of ['uGroundMap', 'uSunMap', 'uGlowMap', 'uPathMap', 'uLampMap']) out.push(`${k} ${U[k].value ? sum(U[k].value.image.data) : 'none'}`);
    for (const k of ['uGroundRect', 'uSunRect', 'uSunDir', 'uPad', 'uTrackRect', 'uEdgeDir', 'uSoilMean', 'uThrough', 'uLit', 'uFront', 'uAsleepSun', 'uMurk', 'uFirst', 'uShut', 'uLamp', 'uLampRect']) out.push(`${k} ${JSON.stringify(U[k].value)}`);
    out.push(`stops ${JSON.stringify(L.BLOCKERS)}`, `rim ${JSON.stringify(L.OUTLINE)}`, `ledges ${L.LEDGES.length}`, `heights ${[-30, -12, 0, 6].flatMap((x) => [-8, 0, 9].map((z) => L.heightAt(x, z)))}`);
    return out;
  };
}];

export default {
  'a map built in passing is the map built behind the veil, and the one being played does not notice': async () => {
    const World = fun.world.constructor, here = fun.world, wrong = [];
    for (const id of ['bellfrost', 'moonwater', 'reach', 'glasswood', 'hearthwick']) {
      const before = landPrint(here).join('\n'), next = await World.prepare(places.MAPS[id], fun.pipe), a = next.within(() => landPrint(next));
      if (landPrint(here).join('\n') !== before) wrong.push(`Building ${id} changed ${here.map.id}`);
      next.dispose();
      const loaded = await World.load(places.MAPS[id], fun.pipe), b = landPrint(loaded), i = b.findIndex((s, k) => s !== a[k]);
      here.arrive();
      loaded.dispose();
      if (a.length !== b.length) wrong.push(`${id}: ${a.length} things in passing, ${b.length} behind the veil`);
      else if (i >= 0) wrong.push(`${id}: ${a[i].slice(0, 160)} instead of ${b[i].slice(0, 160)}`);
      if (landPrint(here).join('\n') !== before) wrong.push(`${here.map.id} was different after a visit to ${id}`);
    }
    return wrong.join('\n          ');
  },
  'arriving in a map that is ready takes no time to speak of': async () => {
    const here = fun.world, next = await here.constructor.prepare(places.MAPS.reach, fun.pipe), t = performance.now();
    next.arrive();
    const ms = performance.now() - t, there = JSON.stringify(places.layout.TELEPORTER) === JSON.stringify(places.MAPS.reach.layout.teleporter);
    here.arrive(); next.dispose();
    if (!there) return 'The ground still belonged to the old map';
    if (ms > 50) return `It took ${ms.toFixed(0)} ms`;
  },
  'after a rehearsal, arriving builds next to no shaders and sends no shapes': async () => {
    const { scene, renderer: r, pipe } = fun, here = fun.world, next = await here.constructor.prepare(places.MAPS.reach, pipe), glow = here.glow.parent, { spawn } = places.MAPS.reach;
    fun.shot({ x: 0, z: 0 });
    next.solid.updateMatrixWorld(); next.glow.updateMatrixWorld(); // places are worked out before the first drawing in any case
    const as = () => next.within(() => landPrint(next)).join('\n'), was = as(), mine = landPrint(here).join('\n');
    await next.rehearse(r, scene);
    const wrong = [];
    if (as() !== was) wrong.push('The rehearsal changed the new map');
    if (landPrint(here).join('\n') !== mine) wrong.push('The rehearsal changed the land being played');
    const swap = (from, to) => { from.solid.removeFromParent(); from.glow.removeFromParent(); to.arrive(); scene.add(to.solid); glow.add(to.glow); };
    const had = [r.info.programs.length, r.info.memory.geometries];
    swap(here, next);
    fun.shot({ x: spawn.x, z: spawn.z });
    const shaders = r.info.programs.length - had[0], shapes = r.info.memory.geometries - had[1];
    swap(next, here); next.dispose();
    fun.shot({ x: 0, z: 0 });
    if (shaders > 6) wrong.push(`${shaders} shaders were built on arrival`); // about 38 without
    if (shapes > 4) wrong.push(`${shapes} shapes were sent on arrival`); // about 90 without
    return wrong.join('\n          ');
  },
  'a map can be called off half way': async () => {
    const here = fun.world, before = landPrint(here).join('\n'), stop = new AbortController(), work = here.constructor.prepare(places.MAPS.reach, fun.pipe, stop.signal);
    setTimeout(() => stop.abort(), 150);
    const end = await work.then(() => 'It was finished all the same', (e) => (e.name === 'AbortError' ? '' : `${e}`));
    return end || (landPrint(here).join('\n') !== before ? 'The land being played changed' : '');
  },
};
