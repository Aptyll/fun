import * as THREE from 'three';

// Many small flat pictures drawn in one go: snow, sparks, halos, spray. Each copy of the card reads its own numbers in the vertex shader.

/** Numbers that change during play, `each` of them for every one of `n` copies. Set `needsUpdate` after writing. */
export const changing = (n: number, each = 4, fill = 0) => new THREE.InstancedBufferAttribute(new Float32Array(n * each).fill(fill), each).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;

/** One shape drawn many times. `rows` holds what differs from copy to copy: an attribute's numbers and how many of them belong to each, or an attribute from `changing`. */
export function copies(shape: THREE.BufferGeometry, rows: Record<string, [values: ArrayLike<number>, each: number] | THREE.InstancedBufferAttribute>): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.index = shape.index;
  for (const n of ['position', 'uv']) g.setAttribute(n, shape.getAttribute(n));
  for (const [n, row] of Object.entries(rows)) {
    const a = Array.isArray(row) ? new THREE.InstancedBufferAttribute(new Float32Array(row[0]), row[1]) : row;
    g.setAttribute(n, a);
    g.instanceCount = a.count;
  }
  return g;
}

/** Cards a metre wide, one for each set of `rows`. */
export const cards = (rows: Parameters<typeof copies>[1]) => copies(new THREE.PlaneGeometry(1, 1), rows);

/** `n` cards that know nothing but four random numbers, `aR`: the shader makes a place and a path out of them. */
export const strewn = (n: number, r: () => number) => cards({ aR: [Array.from({ length: n * 4 }, r), 4] });

/** A mesh whose shader moves it away from where its shape says it is, so it must never be left out for being off screen. */
export function roaming<M extends THREE.Material>(g: THREE.BufferGeometry, m: M): THREE.Mesh<THREE.BufferGeometry, M> {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}

/**
 * Cards of several kinds in one shared buffer, filled again each frame: `begin`, `row` for each card, `end`. All of it together is a
 * single draw call, and none at all while there is nothing to show. The shader reads
 * aAt: place and size. aTo: three numbers of the card's own, and its kind. aK: four more.
 */
export abstract class CardBatch {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private geo: THREE.InstancedBufferGeometry;
  private rows: THREE.InstancedBufferAttribute[];

  constructor(private most: number, mat: THREE.Material) {
    const none = () => new Float32Array(most * 4);
    this.geo = cards({ aAt: [none(), 4], aTo: [none(), 4], aK: [none(), 4] });
    this.rows = ['aAt', 'aTo', 'aK'].map((n) => (this.geo.getAttribute(n) as THREE.InstancedBufferAttribute).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
    this.mesh = roaming(this.geo, mat);
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  begin() { this.n = 0; }

  protected row(kind: number, at: THREE.Vector3, size: number, x: number, y: number, z: number, k0: number, k1: number, k2: number, k3: number) {
    if (this.n === this.most) return;
    const i = this.n++, [a, b, c] = this.rows;
    a.setXYZW(i, at.x, at.y, at.z, size);
    b.setXYZW(i, x, y, z, kind);
    c.setXYZW(i, k0, k1, k2, k3);
  }

  end() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (this.n) for (const a of this.rows) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
