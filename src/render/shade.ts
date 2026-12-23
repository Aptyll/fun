import * as THREE from 'three';

/**
 * Things that move draw their shadow anew in every frame. The shadow map can't show the rounding of a rivet, so the shadow is drawn from
 * fewer triangles over the same points: tools/lod.ts works them out, and src/world/model.ts keeps them as `userData.shade` on the shape.
 * What the player looks at is always drawn whole.
 */

/** The triangles that stand in for `g` in the sun map, if there are fewer. */
export const shadeOf = (g: THREE.BufferGeometry) => g.userData.shade as THREE.BufferAttribute | undefined;

/** The stand-ins of several shapes joined into one, in the order their points were joined. A shape without its own goes in whole. */
export function joinShade(parts: THREE.BufferGeometry[]): THREE.BufferAttribute | undefined {
  if (!parts.some(shadeOf)) return undefined;
  const out: number[] = [];
  let base = 0;
  for (const g of parts) {
    const from = shadeOf(g) ?? g.index!;
    for (let i = 0; i < from.count; i++) out.push(from.getX(i) + base);
    base += g.getAttribute('position').count;
  }
  return base > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1);
}

/** Makes a moving mesh throw a shadow, from its stand-in where it has one. */
export function casts<T extends THREE.Mesh>(m: T): T {
  m.castShadow = true;
  const g = m.geometry as THREE.BufferGeometry, shade = shadeOf(g), whole = g.index;
  if (!shade || !whole) return m;
  // each kind of shader keeps its own note of where a shape's data lies, so changing the triangles only for the shadow costs nothing
  m.onBeforeShadow = () => { g.index = shade; };
  m.onAfterShadow = () => { g.index = whole; };
  return m;
}
