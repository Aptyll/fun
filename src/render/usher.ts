import * as THREE from 'three';

/**
 * Gets things ready before they join a running game. Whatever is drawn for the first time makes the picture wait until its shaders are built, up to
 * a second on a slow computer. `prepare()` does that beforehand, in the background.
 *
 * Don't send textures ahead of time as well. Chrome may hold the page at each upload until the graphics card has finished every picture asked for so far
 * (10 s each on GitHub's machines, which draw in software). Sent one by one between frames, each pays that wait; sent in the frame that needs them, they share one.
 */

let house: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; lobby: THREE.WebGLRenderTarget } | null = null;
/** Call once, before anything arrives. */
export function openHouse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  house = { renderer, scene, camera, lobby: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) }; // shaders differ between the screen and the world's own picture
}

/** Resolves when `things`, which must not stand in the scene yet, can be shown without a hitch. They may hold no lamps. */
export async function prepare(things: THREE.Object3D[]) {
  if (!house) return;
  const { renderer, scene, camera, lobby } = house, was = renderer.getRenderTarget();
  renderer.setRenderTarget(lobby);
  const built = things.map((o) => renderer.compileAsync(o, camera, scene));
  renderer.setRenderTarget(was);
  await Promise.all(built);
}
