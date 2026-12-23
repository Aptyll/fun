import * as THREE from 'three';

/** Something large enough to hide the hero. */
export interface Hider { readonly pos: THREE.Vector3; readonly height: number; readonly radius: number }

const NEARER = 0.75; // metres in front of the hero from which something counts as hiding him: his own arms and cape never do
const LOW = 1.35; // whoever is smaller hides too little of him
const P = new THREE.Vector3(), CHEST = new THREE.Vector3(), WAY = new THREE.Vector3();

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uWide;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 at = modelViewMatrix * vec4(transformed, 1.0);
  at.xyz += normalize(normalMatrix * objectNormal) * uWide;
  gl_Position = projectionMatrix * at;
  vec4 near = projectionMatrix * vec4(at.xy, at.z + ${NEARER.toFixed(2)}, 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w; // compared as if he stood that much closer
}`;
const FRAG = /* glsl */ `uniform float uOn; uniform vec3 uColor;
void main(){
  // solid, so that arm over chest over cape stays one calm shape; it comes and goes grain by grain
  if (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uOn) discard;
  gl_FragColor = vec4(uColor, 1.0);
}`;

/** The hero as an ember-edged shape, drawn only where a big body stands in front of him, so that nobody loses him in a crowd. */
export class Silhouette {
  readonly group = new THREE.Group();
  private on = { value: 0 };
  private age = 0;
  /** A thin line of ember first, then the shape itself over it. */
  private mats = [[0.028, new THREE.Color(1.5, 0.62, 0.17)], [0, new THREE.Color(0.17, 0.016, 0.016)]].map(([wide, color]) => new THREE.ShaderMaterial({
    uniforms: { uOn: this.on, uWide: { value: wide }, uColor: { value: color } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide,
  }));

  /** Follows these parts of him, which keep their own shape and place. */
  constructor(private parts: THREE.Mesh[]) {
    this.mats.forEach((mat, layer) => { for (const p of parts) {
      const skinned = p as THREE.SkinnedMesh, m = skinned.isSkinnedMesh ? new THREE.SkinnedMesh(p.geometry, mat) : new THREE.Mesh(p.geometry, mat);
      if (m instanceof THREE.SkinnedMesh) m.bind(skinned.skeleton, skinned.bindMatrix);
      else { m.matrixAutoUpdate = false; m.matrix = p.matrix; } // moves with it
      m.frustumCulled = false;
      if (m instanceof THREE.SkinnedMesh) m.boundingSphere = new THREE.Sphere();
      m.renderOrder = 20 + layer;
      this.group.add(m);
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

  update(dt: number, hero: { pos: THREE.Vector3; down: boolean }, eye: THREE.Vector3, bodies: readonly Hider[], chief: Hider | null = null) {
    CHEST.copy(hero.pos).y += 0.8;
    WAY.subVectors(eye, CHEST).normalize();
    const hidden = !hero.down && ((chief !== null && this.hides(chief)) || bodies.some((b) => this.hides(b)));
    this.group.children.forEach((m, i) => { m.visible = this.parts[i % this.parts.length].visible; });
    this.age += dt;
    this.on.value = THREE.MathUtils.clamp(this.on.value + (hidden ? dt * 8 : -dt * 5), 0, 1);
    this.group.visible = this.on.value > 0.01 || this.age < 0.5; // drawn unseen at first, so that its shader is ready before the first crowd
  }
}
