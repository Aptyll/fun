import * as THREE from 'three';
import { damp } from '../game/ease';
import { lightly } from '../render/shade';

/** Something large enough to hide the hero. */
export interface Hider { readonly pos: THREE.Vector3; readonly height: number; readonly radius: number }

const NEARER = 0.75; // metres in front of the hero from which something counts as hiding him: his own arms and cape never do
// How far behind him the line of light lies, so that it runs around him and not across him. At his feet the ground is close behind, higher up there
// is room: enough for the back of a hood or a hat, which would otherwise shine white out of the dark around his eyes.
const BEHIND = 0.1, BEHIND_HEAD = 0.8;
const WIDE = 0.026; // metres, a little finer than the line around enemies
const UNDER = 20; // drawn after the land and everything that stands on it, and before the hero, so whatever shows of him always lies on top
const LOW = 1.35; // whoever is smaller hides too little of him
const P = new THREE.Vector3(), CHEST = new THREE.Vector3(), WAY = new THREE.Vector3();

const vert = (shift: string) => /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uWide, uFoot;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 at = modelViewMatrix * vec4(transformed, 1.0);
  at.xyz += normalize(normalMatrix * objectNormal) * uWide;
  gl_Position = projectionMatrix * at;
  vec4 near = projectionMatrix * vec4(at.xy, at.z + (${shift}), 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w; // compared as if he stood that much closer, or farther
}`;
const FRAG = /* glsl */ `uniform float uOn; uniform vec3 uColor;
void main(){
  // solid, so that arm over chest over cape stays one calm shape; it comes and goes grain by grain
  if (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uOn) discard;
  gl_FragColor = vec4(uColor, 1.0);
}`;

/**
 * Keeps the hero easy to find in a fight. Where a big body stands in front of him he shows through as an ember-edged shape, and as long
 * as anybody hunts him a thin line of pale light runs around him. It is the only pale line there: enemies wear a dark rose one.
 */
export class Silhouette {
  readonly group = new THREE.Group();
  private on = { value: 0 }; private lit = { value: 0 }; private always = { value: 1 }; private foot = { value: 0 };
  private line = new THREE.Group(); private shape = new THREE.Group();
  private age = 0;
  /** A thin line of ember first, then the shape itself over it. */
  private mats = [[0.028, new THREE.Color(1.5, 0.62, 0.17)], [0, new THREE.Color(0.17, 0.016, 0.016)]].map(([wide, color]) => new THREE.ShaderMaterial({
    uniforms: { uFoot: this.foot, uOn: this.on, uWide: { value: wide }, uColor: { value: color } }, vertexShader: vert(NEARER.toFixed(2)), fragmentShader: FRAG, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide,
  }));

  private edge = new THREE.ShaderMaterial({ uniforms: { uFoot: this.foot, uOn: this.always, uWide: this.lit, uColor: { value: new THREE.Color(1.15, 1.05, 0.9) } }, vertexShader: vert(`-mix(${BEHIND}, ${BEHIND_HEAD}, smoothstep(0.25, 1.1, (modelMatrix * vec4(transformed, 1.0)).y - uFoot))`), fragmentShader: FRAG, side: THREE.BackSide });

  /** Follows these parts of him, which keep their own shape and place. */
  constructor(private root: THREE.Object3D, private parts: THREE.Mesh[]) {
    this.group.add(this.line, this.shape);
    const shapes = parts.map((p) => lightly(p.geometry)); // flat, so the full body would only cost more
    [...this.mats, this.edge].forEach((mat, layer) => { for (const [i, p] of parts.entries()) {
      const skinned = p as THREE.SkinnedMesh, m = skinned.isSkinnedMesh ? new THREE.SkinnedMesh(shapes[i], mat) : new THREE.Mesh(shapes[i], mat);
      if (m instanceof THREE.SkinnedMesh) m.bind(skinned.skeleton, skinned.bindMatrix);
      else { m.matrixAutoUpdate = false; m.matrix = p.matrix; } // moves with it
      m.frustumCulled = false;
      if (m instanceof THREE.SkinnedMesh) m.boundingSphere = new THREE.Sphere();
      m.renderOrder = UNDER + layer;
      (mat === this.edge ? this.line : this.shape).add(m);
    } });
  }

  /** Whether it stands between the hero's chest and the camera. */
  private hides(b: Hider) {
    if (b.height < LOW || Math.abs(b.pos.x - CHEST.x) + Math.abs(b.pos.z - CHEST.z) > 9) return false;
    for (let k = 0.2; k < 1; k += 0.25) {
      P.copy(b.pos).y += b.height * k;
      P.sub(CHEST);
      const along = P.dot(WAY);
      if (along > NEARER * 0.6 && P.addScaledVector(WAY, -along).length() < b.radius + 0.35) return true;
    }
    return false;
  }

  /** How plainly he shows through, 0 to 1. */
  get shown() { return this.on.value; }
  /** How far the line around him has grown, 0 to 1. */
  get lined() { return this.lit.value / WIDE; }

  update(dt: number, hero: { pos: THREE.Vector3; down: boolean }, eye: THREE.Vector3, bodies: readonly Hider[], chief: Hider | null = null, hunted = false) {
    this.foot.value = hero.pos.y;
    CHEST.copy(hero.pos).y += 0.8;
    WAY.subVectors(eye, CHEST).normalize();
    const hidden = !hero.down && ((chief !== null && this.hides(chief)) || bodies.some((b) => this.hides(b)));
    for (const g of this.group.children) g.children.forEach((m, i) => { m.visible = this.parts[i % this.parts.length].visible; });
    this.age += dt;
    this.on.value = THREE.MathUtils.clamp(this.on.value + (hidden ? dt * 8 : -dt * 5), 0, 1);
    this.lit.value = damp(this.lit.value, hunted && !hero.down ? WIDE : 0, 6, dt);
    const first = this.age < 0.5; // drawn unseen at first, so that its shader is ready before the first crowd
    this.shape.visible = this.on.value > 0.01 || first; this.line.visible = this.lined > 0.03 || first;
    this.always.value = this.lined > 0.03 ? 1 : 0; // without width it would still peep out here and there
    this.group.visible = this.shape.visible || this.line.visible;
    if (this.group.visible) this.root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && o.renderOrder === 0) o.renderOrder = UNDER + 3; }); // new gear too
  }
}
