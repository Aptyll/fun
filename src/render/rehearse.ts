import * as THREE from 'three';
import { type Pieces, REST } from '../world/land';
import type { Pipeline } from './pipeline';
import { isCastOnly } from './shadow';

const UNTOLD = 1500; // milliseconds

/**
 * Draws a land that nobody can see yet into a picture of one pixel, one model at a time. The first time anything is drawn the browser builds its
 * shaders and sends its shape and textures to the graphics card. Left to the moment of arrival, all of that would land in a single frame.
 */
export class Rehearsal {
  private lobby: ReturnType<Pipeline['lobbies']>;
  private eye = new THREE.PerspectiveCamera();
  private lamp = new THREE.DirectionalLight(); // stands in for the sun when shadows are tried
  private lights: THREE.Object3D[];
  private parts: { o: THREE.Mesh; scene: THREE.Scene; to: THREE.WebGLRenderTarget }[] = [];
  private asked: Promise<unknown>[] = [];
  private aside: boolean; // the browser builds shaders on the side and tells when they are done

  /**
   * `solid` will join `scene`, and `leaving` will have left it by then. `textures` are those the shared materials read, such as the ground's colours.
   * Whoever stays in the scene, such as the hero, is tried under the new lamps too, because shaders are built for a number of lamps. `lamps` is how many
   * more people will bring who aren't there yet: one too few or too many, and every shader is built again on arrival.
   */
  constructor(private r: THREE.WebGLRenderer, pipe: Pipeline, private solid: THREE.Object3D, private glow: THREE.Object3D, scene: THREE.Scene, leaving: THREE.Object3D | undefined, private textures: (THREE.Texture | null)[], lamps = 0) {
    this.lobby = pipe.lobbies();
    this.aside = r.extensions.has('KHR_parallel_shader_compile');
    this.eye.layers.enableAll();
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(1, 1);
    const stays: THREE.Object3D[] = [], look = (o: THREE.Object3D) => { if (o === leaving) return; stays.push(o); o.children.forEach(look); };
    scene.children.forEach(look);
    this.lights = [...stays, ...below(solid)].filter((o) => (o as THREE.Light).isLight && shows(o));
    for (let i = 0; i < lamps; i++) this.lights.push(new THREE.PointLight());
    const day = this.wings(this.lights, scene), dark = this.wings([]);
    const add = (all: THREE.Object3D[], s: THREE.Scene, to: THREE.WebGLRenderTarget) => { for (const o of all) if ((o as THREE.Mesh).isMesh) this.parts.push({ o: o as THREE.Mesh, scene: s, to }); };
    add(below(solid), day, this.lobby.solid);
    add(kinds(stays), day, this.lobby.solid);
    add(below(glow), dark, this.lobby.glow);
  }

  /** A stand-in for a scene, with these lights and one thing at a time in it. */
  private wings(lights: THREE.Object3D[], like?: THREE.Scene) {
    const s = new THREE.Scene();
    s.environment = like?.environment ?? null;
    s.matrixWorldAutoUpdate = false;
    s.userData.lights = lights;
    return s;
  }
  /** Set by hand: nothing may leave the scene it really hangs in. */
  private stage(s: THREE.Scene, o: THREE.Object3D) { s.children = [...s.userData.lights, o]; return s; }

  /** First half: asks for every shader. */
  *callUp(): Pieces<void> {
    this.solid.updateMatrixWorld(); this.glow.updateMatrixWorld();
    const { r, eye } = this, only = new Set(kinds(this.parts.map((p) => p.o)));
    for (const { o, scene, to } of this.parts) {
      if (!only.has(o) || isCastOnly(o) || this.settled(o)) continue;
      yield this.aside ? undefined : REST;
      this.into(to, () => this.asked.push(r.compileAsync(o, eye, this.stage(scene, o) as THREE.Scene)));
    }
  }

  /** Settles when the driver has built them, side by side and off this thread where it can. Until then their materials must not be freed. */
  built() { return Promise.all(this.asked); }
  /** The same, or once `stop` calls it off. Browsers that don't tell are given a moment: asking them would hold up the game until all is done. */
  ready(stop?: AbortSignal) {
    return Promise.race([Promise.all([this.built(), !this.aside && new Promise((r) => setTimeout(r, UNTOLD))]), new Promise((r) => stop?.addEventListener('abort', r, { once: true }))]);
  }

  /** Its shader knows no lamps, so the one it was drawn with in the old map goes on serving. Asked for again it would get another, and the game would have to wait for that in its next frame. */
  private settled({ material }: THREE.Mesh) {
    return [material].flat().every((m) => m instanceof THREE.ShaderMaterial && !m.lights && !!(this.r.properties.get(m) as { currentProgram?: unknown }).currentProgram);
  }

  /** Second half: draws everything once, which sends the textures and shapes. */
  *walkThrough(): Pieces<void> {
    const { r, eye, lamp } = this, sent = new Set<unknown>(), cast = new Set(kinds(this.parts.map((p) => p.o).filter((o) => o.castShadow)));
    const send = function* (t: unknown): Pieces<void> {
      const x = t as THREE.Texture | null;
      if (!x?.isTexture || x.isRenderTargetTexture || !x.version || sent.has(x)) return;
      sent.add(x);
      yield;
      r.initTexture(x);
    };
    for (const t of this.textures) yield* send(t);
    for (const { o, scene, to } of this.parts) {
      for (const m of [o.material].flat() as THREE.Material[]) for (const t of Object.values(m)) yield* send(t);
      const seen = !isCastOnly(o) && shows(o), casts = cast.has(o);
      if (!seen && !casts) continue;
      yield;
      alone(o, () => {
        o.visible = seen;
        this.into(to, () => r.render(this.stage(scene, o), eye), casts && ((draw) => {
          o.visible = true;
          r.shadowMap.needsUpdate = true;
          draw([lamp] as unknown as Parameters<typeof draw>[0], scene, eye);
        }));
      });
    }
  }

  /** Draws into the lobby and leaves the renderer as it was. The sun's shadows are not touched; `shadow` may draw one of its own, which three allows only from inside its render. */
  private into(to: THREE.WebGLRenderTarget, job: () => void, shadow?: false | ((draw: THREE.WebGLShadowMap['render']) => void)) {
    const { r } = this, was = r.getRenderTarget(), { render, needsUpdate } = r.shadowMap;
    r.setRenderTarget(to);
    r.shadowMap.render = () => { if (shadow) shadow(render); };
    try { job(); } finally { r.setRenderTarget(was); r.shadowMap.render = render; r.shadowMap.needsUpdate = needsUpdate; }
  }

  dispose() { this.lobby.solid.depthTexture?.dispose(); this.lobby.solid.dispose(); this.lobby.glow.dispose(); this.lamp.dispose(); }
}

const below = (root: THREE.Object3D) => { const all: THREE.Object3D[] = []; root.traverse((o) => all.push(o)); return all; };
const shows = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** One mesh for every shader these need. */
function kinds(all: THREE.Object3D[]) {
  const seen = new Map<string, THREE.Mesh>();
  for (const o of all as THREE.Mesh[]) if (o.isMesh) {
    const copies = o as THREE.InstancedMesh, k = `${([o.material].flat() as THREE.Material[]).map((m) => m.uuid)} ${!!copies.isInstancedMesh} ${!!copies.instanceColor} ${o.receiveShadow} ${isCastOnly(o)} ${Object.keys(o.geometry.attributes)}`;
    if (!seen.has(k)) seen.set(k, o);
  }
  return [...seen.values()];
}

/** Has `o` drawn by itself for the length of `job`: in view, without what hangs on it, and one copy of many. The buffers are sent whole all the same. */
function alone(o: THREE.Mesh, job: () => void) {
  const { frustumCulled, visible, onBeforeRender, onAfterRender, children } = o, copies = o as THREE.InstancedMesh, n = copies.count;
  o.frustumCulled = false; o.visible = true; o.children = [];
  o.onBeforeRender = o.onAfterRender = () => {}; // a mirror would draw its whole picture
  if (copies.isInstancedMesh) copies.count = Math.min(n, 1);
  try { job(); } finally {
    Object.assign(o, { frustumCulled, visible, onBeforeRender, onAfterRender, children });
    if (copies.isInstancedMesh) copies.count = n;
  }
}
