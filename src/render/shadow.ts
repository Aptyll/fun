import * as THREE from 'three';

/** Half the width of ground the sun map must always cover around the view, plus room to walk before it is redrawn. */
const REACH = 24, SLACK = 3, HALF = REACH + SLACK;
/** Walking this far starts a fresh map, drawn a slice at a time so no single frame pays for it. */
const RESTART = 1.2, SLICES = 8;
/** Sun movement, in radians, that calls for a fresh map: about one texel at the top of a tree. */
const TURN = 0.0012;
/** A moving thing's shadow is followed this far below its lowest point, in metres, for ground that drops away and for things in the air. */
const FALL = 7;

const still = new WeakSet<THREE.Object3D>();
/**
 * Marks scenery that never moves, so its shadow is drawn once and kept. `instanced()` does this for everything it places.
 * Changing the count, visibility or matrices of a marked mesh is noticed and redraws the map. Meshes that are not marked redraw every frame.
 */
export const settled = <T extends THREE.Object3D>(o: T): T => { still.add(o); return o; };

const unseen = new WeakSet<THREE.Object3D>();
/** Marks still scenery that is drawn into the sun map and nowhere else. It stays invisible, so the picture never pays for it. */
export const castOnly = <T extends THREE.Mesh>(o: T): T => { unseen.add(o); o.visible = false; o.castShadow = true; return settled(o); };
export const isCastOnly = (o: THREE.Object3D) => unseen.has(o);

interface Sheet { map: THREE.WebGLRenderTarget; dir: THREE.Vector3; at: THREE.Vector3 }

/**
 * Sun shadows with the scenery kept between frames. Three sheets: `front` holds finished scenery, `back` is the next one being drawn,
 * and `live` is front plus everything that moves, which is what the world samples.
 */
export class SunShadow {
  /** Texels along one side. */
  private size = 0;
  private front!: Sheet; private back!: Sheet; private live!: THREE.WebGLRenderTarget;
  private ready = false; private copied = false; private drawn = -1;
  private seen = 0;
  private queue: THREE.Mesh[] = [];
  private fixed: THREE.Mesh[] = []; private moving: THREE.Mesh[] = [];
  /** Moving things drawn this frame, and those left out. */
  readonly casting: THREE.Mesh[] = []; private away: THREE.Mesh[] = [];
  private sight = new THREE.Frustum(); private ball = new THREE.Sphere(); private m = new THREE.Matrix4();
  private dirty = new THREE.Box2(); // part of `live` that moving things drew on last frame
  private want = { dir: new THREE.Vector3(0, 1, 0), at: new THREE.Vector3() };
  private right = new THREE.Vector3(); private up = new THREE.Vector3(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private end = new THREE.Vector3();

  constructor(private r: THREE.WebGLRenderer, private sun: THREE.DirectionalLight, size: number) {
    Object.assign(sun.shadow.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 110 });
    sun.shadow.camera.updateProjectionMatrix();
    this.resize(size);
    this.hook();
    // a browser that takes the graphics card away hands back an empty one, and three starts over with a new shadow drawer
    r.domElement.addEventListener('webglcontextrestored', () => { this.ready = false; this.hook(); });
  }

  /** three calls this from inside its own render, the one place where shadow materials can be drawn. */
  private hook() {
    const { r, sun } = this, draw = r.shadowMap.render.bind(r.shadowMap);
    r.shadowMap.render = (lights, scene, camera) => {
      if (!(lights as unknown as THREE.Light[]).includes(sun)) { if (lights.length) draw(lights, scene, camera); return; } // a rehearsal, see rehearse.ts
      this.update(scene, camera, () => draw(lights, scene, camera));
    };
  }

  resize(size: number) {
    if (size === this.size) return;
    this.dispose();
    this.size = size;
    const sheet = () => {
      const map = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, generateMipmaps: false });
      const d = (map.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedShortType));
      d.compareFunction = THREE.LessEqualCompare;
      d.minFilter = d.magFilter = THREE.LinearFilter;
      return map;
    };
    this.front = { map: sheet(), dir: new THREE.Vector3(), at: new THREE.Vector3() };
    this.back = { map: sheet(), dir: new THREE.Vector3(), at: new THREE.Vector3() };
    this.live = sheet();
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map = this.live;
    this.sun.shadow.radius = (2.13 * size) / 4096; // same softness in metres at every size
    this.ready = false;
  }

  private dispose() {
    for (const t of [this.front?.map, this.back?.map, this.live]) { t?.depthTexture?.dispose(); t?.dispose(); }
  }

  /** Where the view is looking and where the sun stands. Call before rendering. */
  aim(focus: THREE.Vector3, dir: THREE.Vector3) {
    this.want.dir.copy(dir);
    this.want.at.copy(focus);
    this.want.at.z -= 2;
  }

  private axes(dir: THREE.Vector3) {
    this.right.set(0, 1, 0).cross(dir).normalize();
    this.up.crossVectors(dir, this.right);
  }

  /** Points a sheet at the wanted spot, on whole texels so edges do not crawl from one sheet to the next. */
  private place(s: Sheet) {
    const texel = (2 * HALF) / this.size, { at } = this.want;
    s.dir.copy(this.want.dir);
    this.axes(s.dir);
    const a = Math.round(at.dot(this.right) / texel) * texel, b = Math.round(at.dot(this.up) / texel) * texel, c = at.dot(s.dir);
    s.at.copy(this.right).multiplyScalar(a).addScaledVector(this.up, b).addScaledVector(s.dir, c);
  }

  private stand(s: Sheet) {
    const { sun } = this;
    sun.target.position.copy(s.at);
    sun.position.copy(s.at).addScaledVector(s.dir, 55);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
  }

  /** How far the view has walked from a sheet's centre, across the sheet. */
  private drift(s: Sheet) {
    this.axes(s.dir);
    this.v.subVectors(this.want.at, s.at);
    return Math.max(Math.abs(this.v.dot(this.right)), Math.abs(this.v.dot(this.up)));
  }

  /** Sorts shadow casters into still and moving, and notices when still ones changed. */
  private sort(scene: THREE.Object3D) {
    const { fixed, moving } = this;
    let sum = 0;
    fixed.length = moving.length = 0;
    const visit = (o: THREE.Object3D) => {
      if (!o.visible && !unseen.has(o)) return;
      if (o.castShadow && (o as THREE.Mesh).isMesh) {
        const m = o as THREE.InstancedMesh;
        if (still.has(o)) {
          fixed.push(m);
          sum = (sum * 31 + m.id * 7 + (m.isInstancedMesh ? m.count * 3 + m.instanceMatrix.version : 0)) % 0x1fffffffffff;
        } else moving.push(m);
      }
      for (const c of o.children) visit(c);
    };
    visit(scene);
    if (sum !== this.seen) { this.seen = sum; this.ready = false; }
  }

  /** Runs `draw` with only some casters switched on, into one sheet. */
  private only(off: THREE.Mesh[], into: THREE.WebGLRenderTarget, clear: () => void, draw: () => void) {
    const { r, sun } = this, real = r.clear;
    for (const m of off) m.castShadow = false;
    r.clear = clear;
    sun.shadow.map = into;
    try { draw(); } finally {
      r.clear = real;
      sun.shadow.map = this.live;
      for (const m of off) m.castShadow = true;
    }
  }

  private slice(n: number, draw: () => void) {
    const { back, fixed, moving, queue } = this, now = new Set(queue.splice(0, n)), first = this.drawn === 0, r = this.r;
    this.stand(back);
    this.only([...moving, ...fixed.filter((m) => !now.has(m))], back.map, first ? r.clear.bind(r) : () => {}, draw);
    this.drawn++;
    if (queue.length) return;
    [this.front, this.back] = [back, this.front];
    this.ready = true; this.copied = false; this.drawn = -1;
  }

  /** Leaves out moving things whose shadow could not reach the picture, such as enemies waiting further along the road. */
  private pick(camera: THREE.Camera) {
    const { moving, casting, away, ball } = this;
    casting.length = away.length = 0;
    this.sight.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const m of moving) {
      const many = (m as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.BatchedMesh).isBatchedMesh;
      let near: boolean = many || !m.frustumCulled;
      if (!near) {
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        ball.copy((m as THREE.SkinnedMesh).boundingSphere ?? m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
        ball.radius = ball.radius * 1.3 + 0.5; // limbs and cloth swing outside the shape they were modelled in
        const bone = (m as THREE.SkinnedMesh).skeleton?.bones[0];
        near = this.shows() || (!!bone && (ball.center.setFromMatrixPosition(bone.matrixWorld), this.shows()));
      }
      (near ? casting : away).push(m);
    }
  }

  /** Whether `ball`, or the shadow it throws, can be in the picture: the two and all that lies between them. */
  private shows() {
    const { center, radius } = this.ball, { dir } = this.want;
    this.end.copy(center).addScaledVector(dir, -(radius + FALL) / Math.max(dir.y, 0.15));
    return this.sight.planes.every((p) => Math.max(p.distanceToPoint(center), p.distanceToPoint(this.end)) >= -radius);
  }

  private update(scene: THREE.Object3D, camera: THREE.Camera, draw: () => void) {
    this.sort(scene);
    this.pick(camera);
    const hidden = this.fixed.filter((m) => unseen.has(m));
    for (const m of hidden) m.visible = true;
    try { this.refresh(draw); } finally { for (const m of hidden) m.visible = false; }
  }

  private refresh(draw: () => void) {
    const { fixed, casting, queue } = this;
    const begin = () => { this.place(this.back); queue.length = 0; queue.push(...fixed); this.drawn = 0; };
    if (!this.ready || this.drift(this.front) > SLACK) { begin(); this.slice(Infinity, draw); }
    else {
      if (this.drawn < 0 && (this.drift(this.front) > RESTART || this.front.dir.angleTo(this.want.dir) > TURN)) begin();
      if (this.drawn >= 0) this.slice(Math.ceil(fixed.length / SLICES), draw);
    }
    this.stand(this.front);
    this.only([...fixed, ...this.away], this.live, () => this.copy(casting), draw);
  }

  /** Lays finished scenery into the live sheet: all of it for a new sheet, otherwise only where moving things have been. */
  private copy(moving: THREE.Mesh[]) {
    const { r, size, front, live, dirty } = this, gl = r.getContext() as WebGL2RenderingContext;
    const box = new THREE.Box2(), texel = (2 * HALF) / size;
    this.axes(front.dir);
    const add = (at: THREE.Matrix4, pad: number) => {
      this.v.setFromMatrixPosition(at).sub(front.at);
      const x = this.v.dot(this.right), y = this.v.dot(this.up);
      if (Math.abs(x) > HALF + pad || Math.abs(y) > HALF + pad) return;
      box.expandByPoint(p.set(x - pad, y - pad)); box.expandByPoint(p.set(x + pad, y + pad));
    };
    const p = new THREE.Vector2(), one = new THREE.Matrix4();
    for (const m of moving) {
      if ((m as unknown as THREE.BatchedMesh).isBatchedMesh) { box.min.set(-HALF, -HALF); box.max.set(HALF, HALF); continue; } // its parts can be anywhere
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      // generous, because limbs and cloth swing outside the shape they were modelled in
      const pad = 3 + 1.5 * (m.geometry.boundingSphere!.radius || 0) * this.s.setFromMatrixScale(m.matrixWorld).length();
      for (let o: THREE.Object3D | null = m; o && !(o as THREE.Scene).isScene; o = o.parent) add(o.matrixWorld, pad);
      const bone = (m as THREE.SkinnedMesh).skeleton?.bones[0];
      if (bone) add(bone.matrixWorld, pad);
      const many = m as THREE.InstancedMesh;
      if (many.isInstancedMesh) for (let i = 0; i < many.count; i++) { many.getMatrixAt(i, one); add(one.premultiply(m.matrixWorld), pad); }
    }
    const area = this.copied ? box.clone().union(dirty) : new THREE.Box2(new THREE.Vector2(-HALF, -HALF), new THREE.Vector2(HALF, HALF));
    dirty.copy(box);
    this.copied = true;
    if (area.isEmpty()) return;
    const px = (v: number, up: boolean) => THREE.MathUtils.clamp((up ? Math.ceil : Math.floor)((v + HALF) / texel), 0, size);
    const x0 = px(area.min.x, false), y0 = px(area.min.y, false), x1 = px(area.max.x, true), y1 = px(area.max.y, true);
    if (x1 <= x0 || y1 <= y0) return;
    const fb = (t: THREE.WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(front.map));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(live));
    gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.state.bindFramebuffer(gl.FRAMEBUFFER, fb(live));
  }
}
