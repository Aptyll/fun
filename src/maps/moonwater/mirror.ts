import * as THREE from 'three';
import { isFirst } from '../../render/first';
import { isCastOnly } from '../../render/shadow';
import type { Pieces } from '../../world/land';

/** Each height of water reflects its own few things, so each has a layer of its own, from here up. */
export const LAYER = 5;
/** The mirror picture is this much smaller than the view on each side. Ripples hide the difference. */
const SMALLER = 2;
/** The camera always looks down at about 47 degrees, so a thing shows in water in front of it no further off than about this share of its height. */
const REACH = 1.05;
/** Wind carries leaves this far outside the shape they were built in, in metres. */
const SWAY = 0.5;

/** One height of standing water: its surface as plain triangles, used as a stencil, and where that surface is right now. */
export interface Level { surface: THREE.BufferGeometry; y: () => number; /** Water that is not always there. It shows only what moves, because nothing is copied for it. */ here?: () => boolean }

/**
 * A true mirror for water that stands at several heights. Each height that is in view gets its own camera under the
 * surface, and all of them share one picture, because no two waters can cover the same spot on screen. Only pixels
 * that are water are ever shaded: the depth buffer starts out "nearer than everything" and each surface opens its own window in it.
 *
 * Only what stands close enough to the water to show in it is drawn again, as copies nothing else sees.
 */
export class Mirror {
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  private eye = new THREE.PerspectiveCamera();
  private window = new THREE.Mesh(undefined, new THREE.ShaderMaterial({
    vertexShader: 'uniform float uY; void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(position.x, uY, position.z, 1.0); gl_Position.z = gl_Position.w*0.99999; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', uniforms: { uY: { value: 0 } },
    colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
  }));
  private shores: Shore[];
  private frustum = new THREE.Frustum(); private below = new THREE.Frustum(); private m = new THREE.Matrix4(); private ball = new THREE.Sphere();
  private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4();
  private scene: THREE.Scene | null = null;
  private marks = new Map<THREE.Object3D, number>();
  /** The copies made for each height of water, with a ball round every one of them. They stand all over the map, so a model is often nowhere in view. */
  private copies: { mesh: THREE.InstancedMesh; balls: THREE.Sphere[] }[][];

  constructor(private levels: Level[]) {
    this.window.frustumCulled = false;
    this.window.layers.enableAll();
    this.shores = levels.map((l) => new Shore(l));
    this.copies = levels.map(() => []);
  }

  /** Picks out of `world` every placed model near enough to some water to show in it, and adds copies for the mirror to `world`. */
  *collect(world: THREE.Object3D, skip: (m: THREE.InstancedMesh) => boolean): Pieces<void> {
    const lots = this.levels.map(() => new Map<string, { from: THREE.InstancedMesh; m: THREE.Matrix4; c: THREE.Color | null }[]>());
    const shores = this.shores.filter((_, k) => !this.levels[k].here);
    const all: THREE.Object3D[] = [];
    world.traverse((o) => { all.push(o); });
    for (const o of all) {
      const from = o as THREE.InstancedMesh, box = new THREE.Box3();
      if (!from.isMesh || isFirst(from)) continue;
      if (!from.isInstancedMesh) { box.setFromObject(from); shores.forEach((s, k) => { if (s.shows(box)) from.layers.enable(LAYER + k); }); continue; }
      if (isCastOnly(from) || skip(from)) continue;
      yield;
      if (!from.geometry.boundingBox) from.geometry.computeBoundingBox();
      for (let i = 0; i < from.count; i++) {
        const m = new THREE.Matrix4();
        from.getMatrixAt(i, m);
        box.copy(from.geometry.boundingBox!).applyMatrix4(m);
        shores.forEach((s, k) => {
          if (!s.shows(box)) return;
          const key = `${from.geometry.id} ${(from.material as THREE.Material).id}`, lot = lots[k].get(key) ?? [];
          if (!lot.length) lots[k].set(key, lot);
          let c: THREE.Color | null = null;
          if (from.instanceColor) from.getColorAt(i, (c = new THREE.Color()));
          lot.push({ from, m, c });
        });
      }
    }
    const out = new THREE.Group();
    lots.forEach((lot, k) => {
      for (const list of lot.values()) {
        const im = new THREE.InstancedMesh(list[0].from.geometry, list[0].from.material, list.length);
        list.forEach(({ m, c }, i) => { im.setMatrixAt(i, m); if (c) im.setColorAt(i, c); });
        im.receiveShadow = true;
        im.frustumCulled = false; // render() looks at each copy instead
        im.layers.set(LAYER + k);
        if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
        this.copies[k].push({ mesh: im, balls: list.map(({ m }) => { const b = im.geometry.boundingSphere!.clone().applyMatrix4(m); b.radius += SWAY; return b; }) });
        // a crown keeps its shape with the share of leaves that casts its shadow
        const g = im.geometry, few = g.userData.shadowCount as number | undefined;
        if (few) { im.onBeforeRender = () => g.setDrawRange(0, few); im.onAfterRender = () => g.setDrawRange(0, Infinity); }
        out.add(im);
      }
    });
    world.add(out);
  }

  /** Shows a single moving thing in the water while it is close to it. */
  private watch(o: THREE.Object3D, tall: number) {
    const p = o.position;
    let bits = 0;
    this.shores.forEach((s, k) => { if (s.near(p.x, p.z, 0.6, tall)) bits |= 1 << k; });
    if (this.marks.get(o) === bits) return;
    this.marks.set(o, bits);
    o.traverse((c) => this.shores.forEach((_, k) => (bits & (1 << k) ? c.layers.enable(LAYER + k) : c.layers.disable(LAYER + k))));
  }

  /** `empty` leaves only sky in the water, for slow machines. `anchor` is anything that lives in the world: the scene is found through it. */
  render(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, w: number, h: number, anchor: THREE.Object3D, empty: boolean) {
    if (!this.scene) {
      let o = anchor;
      while (o.parent) o = o.parent;
      if (!(o as THREE.Scene).isScene) return;
      this.scene = o as THREE.Scene;
      this.scene.traverse((l) => { if ((l as THREE.Light).isLight) this.levels.forEach((_, k) => l.layers.enable(LAYER + k)); });
    }
    const { scene, eye, target } = this;
    let own = anchor;
    while (own.parent !== scene && own.parent) own = own.parent;
    // the hero and the enemies stand straight in the scene and come and go
    for (const c of scene.children) if (c !== own && c.visible && !(c as THREE.Light).isLight && (c.position.x || c.position.z)) this.watch(c, 2.4);
    if (this.marks.size > 80) for (const o of this.marks.keys()) if (!o.parent) this.marks.delete(o);
    const W = Math.ceil(w / SMALLER), H = Math.ceil(h / SMALLER);
    if (target.width !== W || target.height !== H) target.setSize(W, H);
    const was = { target: r.getRenderTarget(), auto: r.autoClear, back: scene.background, shadows: r.shadowMap.render }, colour = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), depth = r.state.buffers.depth;
    // the sun map drawn for the main view serves here too, and the sky is painted by the water itself
    r.autoClear = false; scene.background = null; r.shadowMap.render = () => {};
    r.setRenderTarget(target);
    r.setClearColor(0, 0);
    r.clear(true, false, false);
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (!empty) this.levels.forEach((l, k) => {
      const y = l.y();
      if (l.here?.() === false || !this.shores[k].seen(this.frustum, this.ball, y)) return;
      this.look(cam, y);
      eye.layers.set(LAYER + k);
      // the view's own projection: the tilted one has no far side to test against
      this.below.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, eye.matrixWorldInverse));
      for (const { mesh, balls } of this.copies[k]) mesh.visible = balls.some((b) => this.below.intersectsSphere(b));
      depth.setMask(true);
      depth.setClear(0); r.clear(false, true, false); depth.setClear(1);
      this.window.geometry = l.surface;
      this.window.material.uniforms.uY.value = y;
      r.render(this.window, eye);
      r.render(scene, eye);
    });
    r.shadowMap.render = was.shadows; r.autoClear = was.auto; scene.background = was.back;
    r.setClearColor(colour, alpha);
    r.setRenderTarget(was.target);
  }

  /** Puts the eye under the surface at height `y`, looking up where `cam` looks down. The picture comes out flipped left to right. */
  private look(cam: THREE.PerspectiveCamera, y: number) {
    const { eye, plane, clip, q } = this, e = cam.matrixWorld.elements, at = new THREE.Vector3(-e[8], e[9], -e[10]);
    eye.position.set(e[12], 2 * y - e[13], e[14]);
    eye.up.set(e[4], -e[5], e[6]);
    eye.lookAt(at.add(eye.position));
    eye.near = cam.near; eye.far = cam.far;
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(cam.projectionMatrix);
    // tilt the near plane onto the water, so nothing below the surface gets in the way (Lengyel's oblique near plane)
    plane.setComponents(0, 1, 0, -y - 0.01).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }

  dispose() { this.target.dispose(); this.window.material.dispose(); for (const l of this.levels) l.surface.dispose(); }
}

/** Where one height of water lies, on a grid of one metre, to answer what can be seen in it. */
class Shore {
  private wet = new Set<number>();
  private pools: THREE.Sphere[] = [];
  private key = (x: number, z: number) => (Math.floor(x) + 512) * 1024 + Math.floor(z) + 512;

  constructor(private l: Level) {
    const p = l.surface.getAttribute('position'), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      this.wet.add(this.key(v.x, v.z));
      // rough clusters, so water that is out of view costs nothing
      const near = this.pools.find((s) => s.center.distanceTo(v) < 9);
      if (near) near.radius = Math.max(near.radius, near.center.distanceTo(v)); else this.pools.push(new THREE.Sphere(v.clone(), 0.5));
    }
  }

  /** Water within `side` metres left and right of here, from a little behind to as far in front as something `tall` can show. */
  near(x: number, z: number, side: number, tall: number, deep = side) {
    for (let dz = -deep; dz <= deep + tall * REACH; dz += Math.min(0.9, deep)) for (let dx = -side; dx <= side; dx += Math.min(0.9, side)) if (this.wet.has(this.key(x + dx, z + dz))) return true;
    return false;
  }

  shows(b: THREE.Box3) {
    const top = b.max.y - this.l.y();
    return top > 0.3 && this.near((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) * 0.4 + 0.1, top * 0.8, (b.max.z - b.min.z) * 0.4 + 0.1);
  }

  seen(f: THREE.Frustum, s: THREE.Sphere, y: number) { return this.pools.some((p) => { s.copy(p); s.center.y = y; return f.intersectsSphere(s); }); }
}
