import * as THREE from 'three';
import { U } from '../render/material';
import type { World } from '../world/world';
import { type Shot, toCamera, type View } from './camera';

const WARM = new THREE.Color(1.0, 0.72, 0.46), V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** The light of a shot, on top of the map's own: `dim` darkens the world around, `key` puts a warm lamp beside the camera, on whoever is in the picture. */
export class StageLight {
  private dim = 0;
  private lamp: { at: THREE.Vector4; tone: THREE.Color } | null = null;
  private mine: World['sky']['touch'] = null;

  constructor(private world: World, shots: Shot[]) {
    if (shots.some((s) => s.dim) && !world.sky.touch) world.sky.touch = this.mine = (m) => {
      const k = 1 - this.dim, soft = 1 - this.dim * 0.75;
      m.sunPower *= k; m.skyPower *= soft; m.envPower *= soft; m.exposure *= 1 - this.dim * 0.12;
      for (const c of [m.backdrop, m.deep, m.pale, m.warm, m.haze]) c.multiplyScalar(soft);
      m.edgeBack.multiplyScalar(1 - this.dim * 0.4); // the light on their outline stays, so they stand out
    };
    if (shots.some((s) => s.key)) this.lamp = { at: U.uFlame.value.clone(), tone: U.uFlameCol.value.clone() };
  }

  /** Every frame, with what the camera sees. */
  set(v: View) {
    this.dim = v.dim;
    if (!this.lamp) return;
    const near = 0.9 + v.zoom * 7;
    toCamera(v, V).applyAxisAngle(UP, 0.75).multiplyScalar(near);
    U.uFlame.value.set(v.x + V.x, v.y + V.y + near * 0.45, v.z + V.z, 0.5 / (near * near));
    U.uFlameCol.value.copy(WARM).multiplyScalar(v.key * 1.5);
  }

  off() {
    if (this.mine && this.world.sky.touch === this.mine) this.world.sky.touch = null;
    if (this.lamp) { U.uFlame.value.copy(this.lamp.at); U.uFlameCol.value.copy(this.lamp.tone); }
  }
}
