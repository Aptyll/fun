import * as THREE from 'three';
import { floorAt } from '../game/ground';
import { edgeDist } from '../world/layout';
import type { Batch } from './batch';

const ROOM = 96, G = 15;
interface Bit { i: number; pos: THREE.Vector3; vel: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; spin: number; size: number; floor: number; age: number; life: number; rest: boolean }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();

/** Pieces of broken things: thrown, bounced, laid flat, then sunk into the ground. Costs nothing once they are gone. */
export class Debris {
  static readonly ROOM = ROOM;
  private bits: Bit[] = [];
  private next = 0;

  constructor(private batch: Batch, model: string) {
    for (let k = 0; k < ROOM; k++) {
      const i = batch.add(model, M.identity());
      batch.show(i, false);
      this.bits.push({ i, pos: new THREE.Vector3(), vel: new THREE.Vector3(), turn: new THREE.Quaternion(), axis: new THREE.Vector3(), spin: 0, size: 1, floor: 0, age: 0, life: -1, rest: false });
    }
  }

  /** Throws `models` out of a body `radius` wide and `height` tall, mostly along `dir`. */
  scatter(models: string[], at: THREE.Vector3, radius: number, height: number, dir: THREE.Vector3, force: number) {
    for (const model of models) {
      const b = this.bits[this.next], a = Math.random() * 6.283, out = Math.random() * radius * 0.8;
      this.next = (this.next + 1) % ROOM; // the oldest piece makes way
      b.pos.set(at.x + Math.cos(a) * out, at.y + (0.15 + Math.random() * 0.8) * height, at.z + Math.sin(a) * out);
      const push = force * (0.35 + Math.random() * 0.8);
      b.vel.set(dir.x * push + Math.cos(a) * 1.5, 1.8 + Math.random() * 3.4, dir.z * push + Math.sin(a) * 1.5);
      b.turn.setFromEuler(new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28));
      b.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      b.spin = 6 + Math.random() * 12;
      b.size = 0.8 + Math.random() * 0.45;
      const x = b.pos.x + b.vel.x * 0.55, z = b.pos.z + b.vel.z * 0.55;
      b.floor = edgeDist(x, z) > 0 ? floorAt(x, z) + (/stone/.test(model) ? 0.09 : 0.025) : -60; // over the edge it keeps falling
      b.age = 0; b.life = 5 + Math.random() * 2.5; b.rest = false;
      this.batch.become(b.i, model);
      this.batch.show(b.i, true);
    }
  }

  update(dt: number) {
    if (dt <= 0) return;
    for (const b of this.bits) {
      if (b.life < 0) continue;
      b.age += dt;
      if (b.age > b.life + 0.9) { b.life = -1; this.batch.show(b.i, false); continue; }
      if (b.rest && b.age < b.life) continue; // lies still
      if (!b.rest) {
        b.vel.y -= G * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.turn.premultiply(Q.setFromAxisAngle(b.axis, b.spin * dt));
        if (b.pos.y < b.floor) {
          b.pos.y = b.floor;
          b.vel.y = b.vel.y < -1.6 ? -b.vel.y * 0.34 : 0;
          b.vel.x *= 0.62; b.vel.z *= 0.62; b.spin *= 0.5;
        }
        if (b.vel.y === 0) { // down: slide to a stop and tip onto the flat side
          const k = 1 - Math.exp(-14 * dt);
          V.copy(UP).applyQuaternion(b.turn);
          Q.setFromUnitVectors(V, S.copy(UP).multiplyScalar(V.y < 0 ? -1 : 1)).multiply(b.turn);
          b.turn.slerp(Q, k);
          b.vel.multiplyScalar(1 - k); b.spin *= 1 - k;
          b.rest = Math.abs(V.y) > 0.999 && b.vel.lengthSq() < 0.01;
        }
      }
      const sink = Math.max(0, b.age - b.life) / 0.9;
      V.copy(b.pos).y -= sink * sink * 0.35;
      this.batch.move(b.i, M.compose(V, b.turn, S.setScalar(b.size * (1 - 0.4 * sink))));
    }
  }
}
