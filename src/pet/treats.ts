import * as THREE from 'three';
import { floorAt, glide } from '../game/ground';
import { type Light, PropGlow, Shine } from '../props/glow';
import { patch } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { PART, Sculpt } from '../wildlife/bodies';
import { smooth } from '../world/layout';
import type { Treat } from './plan';

const C = (h: string) => new THREE.Color(h), still = () => ({ part: PART.body, w: 0, id: 0, py: 0, pz: 0 });
type Ring = [number, number, number, number, number];
/** A round fruit around (x, y, z), `r` wide and `k` times as high, with a dimple on top. */
const round = (s: Sculpt, x: number, y: number, z: number, r: number, k: number, low: THREE.Color, high: THREE.Color, sides = 14) => {
  const c = new THREE.Color(), line = [-1, -0.8, -0.3, 0.25, 0.7, 0.92, 0.8].map((h, i): Ring => { const w = [0.12, 0.6, 0.96, 1, 0.74, 0.36, 0.05][i] * r; return [x, y + h * r * k, z, w, w]; });
  s.tube(line, sides, 3, (t, _, at) => c.copy(low).lerp(high, smooth(-0.6, 0.9, (at.y - y) / r) * 0.7 + smooth(0.2, 1, (at.x - x) / r) * 0.3).multiplyScalar(t > 0.95 ? 0.5 : 1), still);
};
const leaf = (s: Sculpt, x: number, y: number, z: number, long: number, turn: number, a: THREE.Color, b: THREE.Color) => {
  const c = new THREE.Color(), dx = Math.sin(turn), dz = Math.cos(turn);
  s.tube([0, 0.3, 0.65, 1].map((t, i): Ring => [x + dx * long * t, y + Math.sin(t * 2.4) * long * 0.3, z + dz * long * t, [0.1, 0.42, 0.32, 0.01][i] * long * 0.7, 0.006]), 8, 3, (t) => c.copy(a).lerp(b, t), still);
};
const stalk = (s: Sculpt, line: [number, number, number][], w: number, c: THREE.Color) => s.tube(line.map(([x, y, z]): Ring => [x, y, z, w, w]), 5, 2, () => c, still);

const WOOD = C('#5a3a22'), GREEN = C('#6f8f3a');
const MAKE: Record<Treat, (s: Sculpt) => void> = {
  apple(s) { round(s, 0, 0.13, 0, 0.135, 0.92, C('#9c1410'), C('#e2632a')); stalk(s, [[0, 0.22, 0], [0.01, 0.27, 0], [0.035, 0.31, 0]], 0.011, WOOD); leaf(s, 0.01, 0.27, 0, 0.15, 1.1, GREEN, C('#b9b13c')); },
  berry(s) {
    stalk(s, [[-0.16, 0.05, 0], [-0.04, 0.12, 0], [0.10, 0.15, 0], [0.2, 0.13, 0]], 0.011, C('#6b5a50'));
    ([[-0.09, 0.07, 0.05], [0.02, 0.07, 0.07], [-0.03, 0.08, -0.07], [0.10, 0.08, -0.03], [0.04, 0.17, 0.0], [0.13, 0.07, 0.07]] as const).forEach(([x, y, z]) => round(s, x, y, z, 0.066, 0.95, C('#a9c8cf'), C('#ffffff'), 9));
    leaf(s, -0.12, 0.09, 0, 0.13, -1.2, C('#7f9a86'), C('#e3eee8')); leaf(s, 0.14, 0.15, 0, 0.12, 1.7, C('#7f9a86'), C('#e3eee8'));
  },
  lily(s) {
    round(s, 0, 0.10, 0, 0.13, 0.72, C('#6d8f45'), C('#cfd98a'));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; round(s, Math.sin(a) * 0.066, 0.18, Math.cos(a) * 0.066, 0.026, 1.1, C('#fff3d8'), C('#ffffff'), 7); }
    round(s, 0, 0.19, 0, 0.03, 1.1, C('#fff3d8'), C('#ffffff'), 7); leaf(s, 0.08, 0.05, 0, 0.17, 1.4, GREEN, C('#b9d078'));
  },
  date(s) {
    const c = new THREE.Color();
    for (const [x, z, a] of [[-0.06, 0.02, 0.5], [0.05, 0.05, -0.4], [0.01, -0.06, 1.5]]) s.tube([-1, -0.7, 0, 0.7, 1].map((t, i): Ring => [x + Math.cos(a) * t * 0.10, 0.075 + t * 0.02, z + Math.sin(a) * t * 0.10, [0.012, 0.045, 0.06, 0.047, 0.012][i], [0.012, 0.045, 0.06, 0.047, 0.012][i]]), 10, 3, (_, up) => c.set('#8a3f14').lerp(C('#f0a544'), smooth(-0.2, 1, up) * 0.75), still);
    round(s, 0.0, 0.15, 0.01, 0.052, 1.2, C('#9a4a18'), C('#f6b658'), 9); leaf(s, -0.02, 0.12, 0, 0.2, -2.0, C('#8d8a3c'), C('#d8c878'));
  },
  honey(s) {
    const c = new THREE.Color();
    s.tube([[0, 0.0, 0, 0.01, 0.01], [0, 0.03, 0, 0.09, 0.09], [0, 0.10, 0, 0.125, 0.125], [0, 0.18, 0, 0.085, 0.085], [0, 0.26, 0, 0.034, 0.034], [0, 0.33, 0, 0.004, 0.004]], 7, 1, (t, up) => c.set('#e88a12').lerp(C('#ffe9a0'), smooth(0.1, 0.9, t) * 0.6 + Math.max(0, up) * 0.3), still);
    leaf(s, 0.05, 0.02, 0.03, 0.14, 0.9, C('#7fd0a8'), C('#d8fbe6'));
  },
};

const REACH = 1.1;
interface Lying { kind: Treat; mesh: THREE.Mesh; from: THREE.Vector3; at: THREE.Vector3; age: number; glow: Light; held?: THREE.Vector3 }

/** Treats on the ground: a soft round glow and no beam, so nobody takes them for gear. */
export class Treats {
  readonly group = new THREE.Group();
  /** Shared with the owlet, whose own glow is one more light in it. */ readonly shine: PropGlow;
  private lying: Lying[] = [];
  private shapes = new Map<Treat, THREE.BufferGeometry>();
  private skin = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), { rim: 0.7, lit: 0.6 });

  constructor(pipe: Pipeline, private got: (t: Treat) => void) { this.shine = new PropGlow(pipe); }

  /** A model of one, for the ground or to be carried and eaten. */
  model(t: Treat) {
    let g = this.shapes.get(t);
    if (!g) { const s = new Sculpt(); MAKE[t](s); g = s.geo([0, 0]); g.scale(1.25, 1.25, 1.25); this.shapes.set(t, g); }
    const m = new THREE.Mesh(g, this.skin);
    m.castShadow = true;
    return m;
  }

  /** Lets one roll out near `at`. */
  drop(kind: Treat, at: { x: number; y: number; z: number }) {
    const p = { x: at.x, z: at.z }, a = Math.random() * 6.283, d = 0.9 + Math.random() * 0.5, mesh = this.model(kind);
    for (let k = 0; k < 6; k++) glide(p, (Math.sin(a) * d) / 6, (Math.cos(a) * d) / 6);
    const to = new THREE.Vector3(p.x, floorAt(p.x, p.z), p.z);
    this.lying.push({ kind, mesh, from: new THREE.Vector3(at.x, at.y + 0.6, at.z), at: to, age: 0, glow: this.shine.add(Shine.Halo, to, WARM, 0.62) });
    this.group.add(mesh);
  }

  /** The nearest one to be fetched. */
  nearest(who: THREE.Vector3, hero: THREE.Vector3, far: number) {
    const l = this.lying.filter((o) => o.age > 1.4 && !o.held && o.at.distanceTo(hero) < far).sort((a, b) => a.at.distanceToSquared(who) - b.at.distanceToSquared(who))[0];
    return l ? { at: l.at.clone(), waits: () => this.lying.includes(l), lift: (by: THREE.Vector3) => { l.held = by; } } : null;
  }

  private take(l: Lying) { this.lying.splice(this.lying.indexOf(l), 1); this.group.remove(l.mesh); this.shine.drop(l.glow); this.got(l.kind); }
  /** Before the map changes: what lies about comes along. */
  leave() { for (const l of [...this.lying]) this.take(l); }

  update(dt: number, t: number, hero: THREE.Vector3, down: boolean) {
    for (const l of [...this.lying]) {
      l.age += dt;
      const k = Math.min(1, l.age / 0.55), { position: p, rotation: r } = l.mesh;
      if (l.held) p.copy(l.at.copy(l.held));
      else {
        p.lerpVectors(l.from, l.at, k).y += 4.4 * k * (1 - k) + (k === 1 ? Math.abs(Math.sin(Math.min(l.age - 0.55, 0.7) * 9)) * 0.12 * Math.max(0, 1 - (l.age - 0.55) / 0.7) : 0);
        r.set((1 - k) * 6, l.from.x * 9 + (1 - k) * 4, 0);
      }
      l.glow.at.copy(p).y += 0.16;
      l.glow.power = k * (0.26 + 0.06 * Math.sin(t * 2.6 + l.from.x));
      if (k === 1 && l.age > 0.8 && !down && Math.hypot(l.at.x - hero.x, l.at.z - hero.z) < REACH) this.take(l);
    }
  }
}
export const WARM = new THREE.Color(1.0, 0.60, 0.22);
