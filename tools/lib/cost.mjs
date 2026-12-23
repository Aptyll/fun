// What a map asks of the graphics card in its views, and the limits in docs/PERFORMANCE.md. Used by tools/budget.mjs and by the maps part of tools/check.mjs.

/** Per frame, standing still on the high setting. */
export const LIMIT = { tris: 2.4e6, calls: 300, first: 0.6e6, moving: 300e3, lamps: 7 };

/** In the page, which should be tiny, or this takes minutes. Counts every view along the roads of the map being played. */
export async function count() {
  window.fun.world.village?.settle(); // lit and full of people, which is when it costs most
  await window.fun.quests.everyone(); window.fun.quests.update(0.03, 1); await window.fun.quests.everyone(); // characters and quest models come a moment after play starts, and they count too
  const { world, scene, quality, shot } = window.fun, { map } = world, out = [];
  let lamps = 0;
  scene.traverseVisible((o) => { if (o.isPointLight || o.isSpotLight) lamps++; });
  const size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const movers = () => quality.sun.casting.reduce((n, o) => n + (o.isInstancedMesh ? 0 : o.geometry.userData.shade ? o.geometry.userData.shade.count / 3 : size(o.geometry)), 0);
  // shapes laid down as depth only, before painting: far cheaper than painted ones, so they have a limit of their own
  const first = () => { const f = { calls: 0, tris: 0 }; scene.traverseVisible((o) => { if (o.isMesh && o.material.name === 'first') { f.calls++; f.tris += size(o.geometry) * (o.count ?? 1); } }); return f; };
  const { sun } = quality, full = sun.size;
  sun.resize(256); // the same shapes go into a smaller sun map, which software fills far sooner
  const roads = map.layout.paths.flatMap((p) => p.pts), spots = [[map.spawn.x, map.spawn.z], ...roads.filter((_, i) => i % 2 === 0)];
  for (const [x, z] of spots) {
    shot({ x, z, zoom: 1.2 });
    const { calls, tris } = shot({ x, z, zoom: 1.2 }); // the second frame has its shadows ready
    const f = first();
    out.push({ x, z, calls: calls - f.calls, tris: tris - f.tris, first: f, moving: movers() });
  }
  sun.resize(full);
  return { id: map.id, lamps, out };
}

const millions = (n) => `${(n / 1e6).toFixed(2)} M`, WORDS = {
  tris: (n) => `${millions(n)} triangles`, calls: (n) => `${n} draws`, first: (n) => `${millions(n)} triangles of depth first`, moving: (n) => `${Math.round(n / 1e3)} k triangles of moving shadows`, lamps: (n) => `${n} lamps`,
};
/** The heaviest of each kind that is over its limit, in words. Empty when the map keeps to all of them. */
export function over({ lamps, out }) {
  const most = Object.fromEntries(['tris', 'calls', 'first', 'moving'].map((k) => [k, out.map((v) => ({ n: k === 'first' ? v.first.tris : v[k], x: v.x, z: v.z })).reduce((a, b) => (b.n > a.n ? b : a))]));
  most.lamps = { n: lamps };
  return Object.entries(most).filter(([k, v]) => v.n > LIMIT[k]).map(([k, v]) => `${WORDS[k](v.n)}${v.x === undefined ? '' : ` at (${v.x.toFixed(1)}, ${v.z.toFixed(1)})`}, limit ${WORDS[k](LIMIT[k])}`);
}
