import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import { patch } from '../../render/material';

// Leaves in the air: they fly up where the Wayfinder jumps, circle in the veil and flutter from the arrows. One draw call, none while the air is still.

interface Leaf { at: THREE.Vector3; v: THREE.Vector3; turn: THREE.Vector3; spin: number; age: number; life: number; size: number; tone: number; round?: { a: number; r: number; y: number; w: number } }
const MOST = 170, TONES = ['#5d7a36', '#88a04c', '#a9b560', '#cf8b3c', '#46602c'].map((c) => new THREE.Color(c));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Leaves {
  readonly mesh: THREE.InstancedMesh;
  private live: Leaf[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3();

  constructor() {
    const g = new THREE.BufferGeometry(); // a pointed leaf folded along its rib
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0.2, 0.07, -0.12, 0, 0, -0.1, -0.2, 0.07, -0.12, 0.15, 0.05, 0.2, 0, -0.01, 0.2, -0.15, 0.05, 0.2, 0, 0.03, 0.55], 3));
    g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 5, 1, 5, 4, 2, 3, 6, 2, 6, 5, 4, 5, 7, 5, 6, 7]);
    g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), { translucent: 0.3, lit: 0.6 }), MOST);
    this.mesh.setColorAt(0, TONES[0]);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }

  private add(l: Leaf) { if (this.live.length >= MOST) this.live.shift(); this.live.push(l); }

  /** Thrown up from a place. `way` carries them along. */
  burst(at: THREE.Vector3, n: number, o: { out?: number; up?: number; way?: THREE.Vector3; spread?: number; size?: number } = {}) {
    const { out = 2.2, up = 2, spread = 0.25, size = 1 } = o;
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), k = out * rand(0.4, 1.2);
      this.add({ at: new THREE.Vector3(at.x + Math.cos(a) * spread * Math.random(), at.y + rand(0, 0.4), at.z + Math.sin(a) * spread * Math.random()), v: new THREE.Vector3(Math.cos(a) * k, up * rand(0.3, 1.1), Math.sin(a) * k).add(o.way ?? this.s.set(0, 0, 0)),
        turn: new THREE.Vector3(rand(0, 6), rand(0, 6), rand(0, 6)), spin: rand(4, 11), age: 0, life: rand(0.6, 1.25), size: rand(0.13, 0.24) * size, tone: Math.floor(Math.random() * TONES.length) });
    }
  }

  /** Circle around whoever the middle is, for a while. */
  veil(n: number, seconds: number) {
    for (let i = 0; i < n; i++) this.add({ at: new THREE.Vector3(), v: new THREE.Vector3(), turn: new THREE.Vector3(rand(0, 6), rand(0, 6), rand(0, 6)), spin: rand(3, 8), age: -rand(0, 0.12), life: seconds + rand(0, 0.25),
      size: rand(0.2, 0.36), tone: Math.floor(Math.random() * TONES.length), round: { a: (i / n) * 6.283 * 3, r: rand(0.62, 0.98), y: 0.15 + 1.75 * ((i * 0.618) % 1), w: rand(7, 11) } });
  }

  update(dt: number, middle: THREE.Vector3) {
    this.live = this.live.filter((l) => l.age < l.life);
    this.mesh.visible = this.live.length > 0;
    if (!this.mesh.visible) return;
    this.live.forEach((l, i) => {
      l.age += dt;
      if (l.round) {
        const o = l.round, open = Math.min(1, Math.max(0, l.age) / 0.16), left = l.life - l.age;
        o.a += o.w * dt;
        const r = o.r * (0.35 + 0.65 * open) + Math.max(0, 0.2 - left) * 4;
        l.at.set(middle.x + Math.cos(o.a) * r, middle.y + o.y + Math.sin(o.a * 1.7 + o.y * 5) * 0.1, middle.z + Math.sin(o.a) * r);
        l.turn.y = -o.a; l.turn.x += l.spin * dt * 0.5;
      } else {
        const drag = Math.exp(-2.6 * dt), floor = floorAt(l.at.x, l.at.z) + 0.05;
        l.v.multiplyScalar(drag); l.v.y -= 2.6 * dt;
        l.at.addScaledVector(l.v, dt);
        l.at.x += Math.sin(l.age * 7 + l.tone) * dt * 0.7;
        if (l.at.y < floor) { l.at.y = floor; l.v.set(0, 0, 0); } else { l.turn.x += l.spin * dt; l.turn.y += l.spin * 0.6 * dt; }
      }
      const k = Math.min(1, Math.max(0, l.age) / 0.06) * Math.min(1, (l.life - l.age) / 0.2);
      this.mesh.setMatrixAt(i, this.m.compose(l.at, this.q.setFromEuler(this.e.set(l.turn.x, l.turn.y, l.turn.z)), this.s.setScalar(Math.max(1e-4, l.size * k))));
      this.mesh.setColorAt(i, TONES[l.tone]);
    });
    this.mesh.count = this.live.length;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
  }

  clear() { this.live = []; this.mesh.visible = false; }
}
