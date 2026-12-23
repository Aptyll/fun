import * as THREE from 'three';
import { U, WIND } from './material';

/**
 * Lays down only the depth of big solid scenery before anything is painted. Rock, wood and stone cost a lot for every pixel, and
 * most of what is drawn ends up behind something else: without this each pixel was painted two to three and a half times over.
 *
 * It can't change the picture. The depth laid down here sits a hair behind the real surface, so the real surface always passes, and
 * where a model may turn see-through in front of the hero nothing is laid down at all.
 *
 * It costs a second look at the triangles, so `Herd` does it only for big things, and `sunk` in material.ts opts out what lies hidden.
 */

/** Drawn before everything else in the scene. */
const ORDER = -10;

/** The same reach as the see-through circles in material.ts, a little wider so that rounding can never matter. */
const OPENS = /* glsl */ `
varying vec3 vWPos; uniform vec3 uHero; uniform vec4 uFoes[4]; uniform float uThin;
bool opens(vec3 at, float wide){
  vec3 ax = normalize(cameraPosition - at), rel = vWPos - at;
  float along = dot(rel, ax);
  return along > 0.45 && length(rel - ax*along) < wide;
}
bool opens(){
  if (opens(uHero + vec3(0.0, 1.0, 0.0), 2.95*uThin)) return true;
  for (int i = 0; i < 4; i++) if (uFoes[i].w > 0.0 && opens(uFoes[i].xyz, 2.45)) return true;
  return false;
}`;
const { uHero, uFoes, uThin, uTime, uNoise, uWind } = U;

type Hides = 'all' | 'far' | 'crown';
const make = (hides: Hides, m: THREE.MeshStandardMaterial) => {
  const crown = hides === 'crown';
  return new THREE.ShaderMaterial({
    name: 'first', side: m.side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4,
    // the picture is looked up when it is needed, because a sharper one can take its place during play
    uniforms: hides === 'all' ? {} : { uHero, uFoes, uThin, ...(crown && { uTime, uNoise, uWind, uLeaves: { get value() { return m.map; } }, uLeast: { value: m.alphaTest } }) },
    vertexShader: /* glsl */ `varying vec3 vWPos;
      ${crown ? `attribute float aSway, aPhase; varying vec2 vLeaf; uniform float uTime; uniform sampler2D uNoise; uniform vec2 uWind; ${WIND}` : ''}
      void main(){
        vec4 wp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        ${crown ? 'wp.xyz += windOffset(wp.xyz, aSway*0.16, aPhase); vLeaf = uv;' : ''}
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * (viewMatrix * wp);
      }`,
    fragmentShader: hides === 'all' ? 'void main(){ gl_FragColor = vec4(0.0); }' : /* glsl */ `${OPENS}
      ${crown ? 'varying vec2 vLeaf; uniform sampler2D uLeaves; uniform float uLeast;' : ''}
      void main(){
        ${crown ? `// only where a leaf fills the whole pixel: its soft edge must still let through what is behind
        float a = texture2D(uLeaves, vLeaf).a;
        if (a < uLeast + fwidth(a) + 0.01) discard;` : ''}
        if (opens()) discard;
        gl_FragColor = vec4(0.0);
      }`,
  });
};
const plain = new Map<string, THREE.ShaderMaterial>(), crowns = new WeakMap<THREE.Material, THREE.ShaderMaterial>();

/** What to lay down for things painted with `m`, or null when that would not be worth it or not be safe: grass, cloth, small flowers. */
export function firstOf(m: THREE.Material, single = false): THREE.ShaderMaterial | null {
  const hides = m.userData.hides as Hides | undefined;
  if (!hides) return null;
  const crown = hides === 'crown', key = `${hides} ${m.side} ${single}`; // copies and single things need different shaders, and one material for both would switch back and forth
  // the plain ones serve every map, so `World.dispose` leaves them alone
  let f = crown ? crowns.get(m) : plain.get(key);
  if (!f) {
    f = make(hides, m as THREE.MeshStandardMaterial);
    if (crown) crowns.set(m, f); else { plain.set(key, f); f.userData.everywhere = true; }
  }
  return f;
}

/** Turns a mesh into one that only lays down depth. */
export function asFirst<T extends THREE.Mesh>(o: T): T {
  o.renderOrder = ORDER;
  o.castShadow = o.receiveShadow = false;
  first.add(o);
  return o;
}
const first = new WeakSet<THREE.Object3D>();
/** True for the depth-only copies, for code that looks through the scene for real things. */
export const isFirst = (o: THREE.Object3D) => first.has(o);
