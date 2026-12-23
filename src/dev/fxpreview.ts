import * as THREE from 'three';
import type { Assets } from '../world/assets';
import { type CombatFx, type LootDrop, type Rarity, type Surface } from '../world/combatfx';
import { BLOCKERS } from '../world/layout';
import { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';

interface Dummy { mesh: THREE.Mesh; surface: Surface; size: number; at: THREE.Vector3; hp: number; back: number; shake: number; block: { x: number; z: number; r: number } }

const ORDER: Rarity[] = ['common', 'magic', 'rare', 'legendary'];
const HOLD = 2.4; // seconds the self-playing demo lets a beam stand before collecting it

/**
 * Preview for combat effects, opened with ?fx: practice targets that break and drop loot.
 * It plays itself until someone takes over. Real enemies and items should call CombatFx the same way.
 */
export class FxPreview {
  private dummies: Dummy[] = [];
  private drops: { loot: LootDrop; since: number }[] = [];
  private taken = -99; // last time a person pressed something
  private kills = 0;
  private time = 0;
  private nextBlow = 0;

  constructor(A: Assets, scene: THREE.Scene, private fx: CombatFx, private hero: Hero) {
    const tint = (m: THREE.MeshStandardMaterial, c: number, glow = 0) => {
      const k = m.clone();
      k.onBeforeCompile = m.onBeforeCompile; k.customProgramCacheKey = m.customProgramCacheKey;
      k.color.set(c); k.emissive.set(glow); k.emissiveMap = glow ? null : k.emissiveMap; k.emissiveIntensity = glow ? 0.8 : k.emissiveIntensity;
      return k;
    };
    const put = (g: THREE.BufferGeometry, mat: THREE.Material, surface: Surface, x: number, z: number, scale: [number, number, number]) => {
      const mesh = new THREE.Mesh(g, mat), at = new THREE.Vector3(x, Hero.floor(x, z), z);
      mesh.position.copy(at); mesh.scale.set(...scale); mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.scale = mesh.scale.clone();
      scene.add(mesh);
      const block = { x, z, r: 0.55 };
      BLOCKERS.push(block);
      this.dummies.push({ mesh, surface, size: 0.5, at, hp: 3, back: 0, shake: 0, block });
    };
    put(A.stone.geo.block2, A.stone.mat, 'stone', -10.2, 1.6, [0.85, 1.05, 1.1]);
    put(A.machines.geo.pod, A.machines.mat, 'metal', -14.6, 4.2, [0.72, 1.0, 0.72]);
    put(A.stone.geo.rock3, tint(A.stone.mat, 0x8f7fb0, 0x1a0a48), 'arcane', -6.2, 3.4, [0.5, 1.05, 0.5]);
    hero.onStrike = (move) => this.strike(move);
    addEventListener('keydown', (e) => { if (e.code !== 'KeyF') this.taken = this.time; if (e.code === 'Digit5' && !e.repeat) this.shower(); });
    addEventListener('pointerdown', () => { this.taken = this.time; });
  }

  private strike(move: Move) {
    const { hero } = this, power = move === 'slam' ? 1.4 : move === 'whirl' ? 1.25 : 1; // the hero already draws the slam's ground burst
    const side = move === 'backslash' ? -1 : 1, ahead = new THREE.Vector3(Math.sin(hero.heading), 0, Math.cos(hero.heading));
    for (const d of this.dummies) {
      if (d.hp <= 0) continue;
      const to = d.at.clone().sub(hero.pos).setY(0), dist = to.length();
      to.divideScalar(dist || 1);
      if (dist > 2.7 || (move !== 'whirl' && to.dot(ahead) < 0.3)) continue;
      const at = d.at.clone().addScaledVector(to, -d.size).setY(d.at.y + 0.95);
      const across = new THREE.Vector3(to.z, 0, -to.x).multiplyScalar(side); // the way the edge sweeps
      const dir = move === 'slam' ? to.clone().setY(-0.5) : across.addScaledVector(to, 0.55).setY(0.12);
      this.fx.impact(at, { dir, surface: d.surface, power, floor: d.at.y });
      d.shake = 1;
      d.hp -= move === 'slam' ? 2 : 1;
      if (d.hp <= 0) this.shatter(d, to);
    }
  }

  private shatter(d: Dummy, dir: THREE.Vector3) {
    const mid = d.at.clone().setY(d.at.y + 0.8);
    this.fx.impact(mid, { dir: dir.clone().setY(0.5), surface: d.surface, power: 2.2, floor: d.at.y });
    d.back = this.time + 6;
    d.mesh.visible = false;
    BLOCKERS.splice(BLOCKERS.indexOf(d.block), 1);
    // fixed order so every rarity turns up quickly in the preview
    const best = ORDER[1 + (this.kills++ % 3)], n = 2, a0 = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < n; i++) this.drop(mid, d.at, i ? 'common' : best, a0 + (i ? -1.1 : 0.7), i ? 1.2 : 1.0);
  }

  private drop(from: THREE.Vector3, around: THREE.Vector3, rarity: Rarity, angle: number, far: number) {
    const x = around.x + Math.sin(angle) * far, z = around.z + Math.cos(angle) * far;
    const loot = this.fx.loot(from, new THREE.Vector3(x, Hero.floor(x, z), z), rarity);
    this.drops.push({ loot, since: this.time });
    return loot;
  }

  /** One of each rarity in a row beside the hero. */
  shower() {
    const p = this.hero.pos;
    ORDER.forEach((r, i) => this.drop(p.clone().setY(p.y + 1), new THREE.Vector3(p.x - 2.7 + i * 1.8, 0, p.z - 1.7), r, 0, 0));
  }

  /** Passes a person's steering through, or walks, fights and collects by itself. */
  steer(want: THREE.Vector3): THREE.Vector3 {
    if (want.lengthSq() > 0) this.taken = this.time;
    if (this.time - this.taken < 15) return want;
    const { hero } = this, near = <T>(list: T[], at: (o: T) => THREE.Vector3) => list.sort((a, b) => at(a).distanceTo(hero.pos) - at(b).distanceTo(hero.pos))[0];
    if (this.drops.length) {
      const ready = near(this.drops.filter((d) => this.time - d.since > HOLD), (d) => d.loot.at);
      return ready ? want.copy(ready.loot.at).sub(hero.pos).setY(0).normalize().multiplyScalar(0.7) : want.set(0, 0, 0);
    }
    const d = near(this.dummies.filter((o) => o.hp > 0), (o) => o.at);
    if (!d) return want.set(0, 0, 0);
    want.copy(d.at).sub(hero.pos).setY(0);
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(want.x, want.z) - hero.heading), Math.cos(Math.atan2(want.x, want.z) - hero.heading)));
    if (want.length() > 2.0 || off > 0.4) return want.normalize().multiplyScalar(0.85);
    if (this.time > this.nextBlow) { hero.act('attack'); this.nextBlow = this.time + 0.36; }
    return want.set(0, 0, 0);
  }

  update(dt: number, time: number) {
    this.time = time;
    for (const d of this.dummies) {
      if (d.hp <= 0 && time > d.back && this.hero.pos.distanceTo(d.at) > 1.4) { d.hp = 3; d.mesh.visible = true; BLOCKERS.push(d.block); }
      d.shake *= Math.exp(-9 * dt);
      const grow = Math.min(1, Math.max(0.01, (time - d.back) / 0.3));
      d.mesh.scale.copy(d.mesh.userData.scale).multiplyScalar(d.back ? grow : 1);
      d.mesh.rotation.z = Math.sin(time * 46) * 0.05 * d.shake;
    }
    this.drops = this.drops.filter(({ loot, since }) => {
      const dist = Math.hypot(loot.at.x - this.hero.pos.x, loot.at.z - this.hero.pos.z);
      loot.focus += ((dist < 2.4 ? 1 : 0) - loot.focus) * (1 - Math.exp(-8 * dt));
      if (dist > 0.75 || !loot.landed() || time - since < 1) return true;
      loot.take(this.hero.pos.clone().setY(this.hero.pos.y + 1.1));
      return false;
    });
  }
}
