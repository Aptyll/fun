// Scenery is drawn only where the camera looks (src/world/herd.ts). Nothing in the picture may be left out. Same rules for checks as in combat.mjs.
export default {
  'no scenery in view is left out': () => {
    const { THREE, camera } = fun, { solid, map } = places.world, herds = [], view = new THREE.Frustum(), m = new THREE.Matrix4(), s = new THREE.Sphere();
    solid.traverse((o) => { if (o.userData.herd) herds.push(o.userData.herd); });
    if (!herds.length) return 'Found no herds, so this check needs an update';
    const key = (a, i) => `${a[i * 16 + 12]},${a[i * 16 + 13]},${a[i * 16 + 14]},${a[i * 16]}`;
    let seen = 0;
    const path = map.layout.paths[0].pts;
    for (let i = 0; i < 24; i++) { // a walk along the road while the zoom changes, so that the lists are reused and refilled
      const t = (i / 24) * (path.length - 1), [a, b] = [path[Math.floor(t)], path[Math.floor(t) + 1]], k = t % 1;
      fun.frame(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 1 + 0.35 * Math.sin(i * 0.6), 12);
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const h of herds) {
        const drawn = new Set(), { geometry } = h.meshes[0], share = h.part;
        for (const mesh of h.meshes) if (mesh.visible) for (let n = 0; n < mesh.count; n++) drawn.add(key(mesh.instanceMatrix.array, n));
        for (const c of h.cells) for (let n = c.from; n < c.from + Math.ceil(c.n * share); n++) {
          if (!view.intersectsSphere(s.copy(geometry.boundingSphere).applyMatrix4(m.fromArray(h.mats, n * 16)))) continue;
          seen++;
          if (!drawn.has(key(h.mats, n))) return `At step ${i} a copy at ${h.mats[n * 16 + 12].toFixed(1)}, ${h.mats[n * 16 + 14].toFixed(1)} is in view and not drawn`;
        }
      }
    }
    if (seen < 1000) return `Only ${seen} copies were ever in view`;
  },
  'scenery made for shadows stays out of the picture': () => {
    fun.frame(places.world.map.spawn.x, places.world.map.spawn.z, 1, 12);
    let casting = 0, showing = 0;
    places.world.solid.traverse((o) => { if (o.userData.herd) for (const c of o.children) if (c.castShadow) { casting++; if (c.visible) showing++; } });
    if (!casting) return 'No scenery casts a shadow';
    if (showing) return `${showing} of ${casting} shadow tiles were still visible after a frame`;
  },
};
