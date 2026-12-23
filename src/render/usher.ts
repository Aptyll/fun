import * as THREE from 'three';

/**
 * Gets things ready before they join a running game. Whatever is drawn for the first time makes the picture wait until its shaders are built and
 * its textures are decoded and sent, up to a second on a slow computer. `prepare()` does all of that beforehand, a little at a time.
 */

let house: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; lobby: THREE.WebGLRenderTarget } | null = null;
/** Call once, before anything arrives. */
export function openHouse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  house = { renderer, scene, camera, lobby: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) }; // shaders differ between the screen and the world's own picture
}

const breath = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GAP = 34; // ms between two textures, so that no frame has to take both
const EASE = 3; // while someone plays, the graphics card rests this many times as long as a texture took it

/** Resolves when the graphics card has done everything it was asked for so far. Without this, a slow one collects a queue, and the next picture waits for all of it. */
async function caughtUp(gl: WebGL2RenderingContext) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!mark) return; // the card was taken away
  gl.flush();
  do await breath(GAP); while (!gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED);
  gl.deleteSync(mark);
}

function texturesOf(things: THREE.Object3D[]) {
  const all = new Set<THREE.Texture>();
  const look = (v: unknown) => { if ((v as THREE.Texture | null)?.isTexture && !(v as THREE.Texture).isRenderTargetTexture) all.add(v as THREE.Texture); };
  for (const thing of things) thing.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.Material[]) {
      Object.values(m).forEach(look);
      if ((m as THREE.ShaderMaterial).isShaderMaterial) for (const u of Object.values((m as THREE.ShaderMaterial).uniforms)) look(u?.value);
    }
  });
  return all;
}

/** Sends the textures that `things` use to the graphics card, one after another. `ease`: how long it rests after each, in times of what the last one took. */
export async function send(things: THREE.Object3D[], ease = EASE) {
  if (!house) return;
  const { renderer } = house, gl = renderer.getContext() as WebGL2RenderingContext;
  for (const t of texturesOf(things)) {
    const { image } = t, seen = () => (renderer.properties.get(t) as { __version?: number }).__version === t.version;
    if (t.version === 0 || seen() || !image) continue;
    await caughtUp(gl); // with the picture being drawn, so that only the texture is timed
    const from = performance.now();
    renderer.initTexture(t);
    await caughtUp(gl);
    if (ease) await breath((performance.now() - from - GAP) * ease);
  }
}

/** Resolves when `things`, which must not stand in the scene yet, can be shown without a hitch. They may hold no lamps. */
export async function prepare(things: THREE.Object3D[]) {
  if (!house) return;
  const { renderer, scene, camera, lobby } = house, was = renderer.getRenderTarget();
  renderer.setRenderTarget(lobby);
  const built = things.map((o) => renderer.compileAsync(o, camera, scene));
  renderer.setRenderTarget(was);
  await Promise.all([...built, send(things, 0)]);
}
