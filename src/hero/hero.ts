import * as THREE from 'three';
import type { Assets } from '../world/assets';
import type { Pipeline } from '../render/pipeline';
import { BLOCKERS, edgeDist, heightAt, pathDist, TELEPORTER } from '../world/layout';
import { Health } from '../game/health';
import { Cloth, type Capsule } from './cloth';
import { Impact, SpiritFire } from './effects';
import { SwordTrail } from '../world/combatfx';
import { ease, stepLegs, strideLength, swingArms } from './gait';
import { COMBO, GUARD, MOVES, REST, TRAIL, type Move } from './moves';
import { AT, mix, sample, SIZE, type Pose } from './pose';
import { Rig } from './rig';

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const SPEED = 5.6, SCALE = 1.06, STEP = 1 / 120;
const buffer = (): Pose => new Float64Array(SIZE);

/** The player figure: movement, the animation state machine, and the parts that swing. */
export class Hero {
  readonly root = new THREE.Group();
  readonly effects = new THREE.Group();
  readonly pos = new THREE.Vector3(-1.2, 0, 1.0);
  readonly vel = new THREE.Vector3();
  readonly health = new Health(100);
  heading = 2.2;
  readonly rig: Rig;
  /** 0 to 1 while the edge is cutting; 0 through wind-up and recovery. */
  swing = 0;
  /** Counts blows as they land, for hit effects and damage. */
  strikes = 0;
  onStrike?: (move: Move, tip: THREE.Vector3) => void;
  private sword: THREE.Mesh;
  private cloth: Cloth[] = [];
  private clothBone: string[] = [];
  private solids: Record<string, Capsule & { from: [string, number, number, number]; to: [string, number, number, number] }> = {};
  private trail: SwordTrail;
  private impact: Impact;
  private fire: SpiritFire;
  private eyes: THREE.Vector3[];

  private phase = 0;
  private turn = 0;
  private alert = 0; // 1 just after fighting, fading to a relaxed stance
  private alertFor = 0;
  private legs = 1; // how much a layered move owns the legs
  private move: Move | null = null;
  private moveT = 0;
  private traveled = 0;
  private queued: Move | null = null;
  private combo = 0;
  private comboUntil = 0;
  private out = REST.slice();
  private from = REST.slice();
  private fade = 1;
  private fadeFor = 0.2;
  private fresh = true;
  private a = buffer(); private b = buffer(); private last = buffer(); private lastAt = new THREE.Vector3(); private lastTurn = 0; private lastTrail = 0;

  constructor(A: Assets, pipe: Pipeline) {
    this.rig = new Rig(A.rig, SCALE);
    const src = A.hero.geo.body, g = new THREE.BufferGeometry();
    g.setIndex(src.index);
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.getAttribute(k));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(src.getAttribute('_joints').array), 4));
    g.setAttribute('skinWeight', src.getAttribute('_weights'));
    const body = new THREE.SkinnedMesh(g, A.hero.mat);
    body.bind(this.rig.skeleton, new THREE.Matrix4());
    this.sword = new THREE.Mesh(A.hero.geo.sword, A.hero.mat);
    this.sword.matrixAutoUpdate = false;
    for (const m of [body, this.sword]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
    this.root.add(body, this.sword);

    const solid = (name: string, r: number, from: [string, number, number, number], to: [string, number, number, number]) => {
      this.solids[name] = { a: new THREE.Vector3(), b: new THREE.Vector3(), r, from, to };
    };
    solid('trunk', 0.165, ['hips', 0, 0.06, 0.01], ['chest', 0, 0.12, 0.0]);
    solid('coat', 0.215, ['hips', 0, -0.12, 0.02], ['hips', 0, -0.02, 0.02]);
    for (const n of ['L', 'R']) {
      solid('thigh' + n, 0.118, ['thigh' + n, 0, -0.02, 0], ['shin' + n, 0, 0.02, 0]);
      solid('shin' + n, 0.118, ['shin' + n, 0, 0, 0], ['foot' + n, 0, 0.06, 0]);
      solid('arm' + n, 0.1, ['arm' + n, 0, 0, 0], ['fore' + n, 0, 0, 0]);
    }
    const S = this.solids, legs = [S.thighL, S.thighR, S.shinL, S.shinR];
    const tune = {
      cape: { hold: [9, 1.6], wind: 5, solids: [S.trunk, S.coat, ...legs, S.armL, S.armR] },
      tailL: { hold: [16, 5], wind: 1.5, solids: legs }, tailR: { hold: [16, 5], wind: 1.5, solids: legs }, tabard: { hold: [14, 3.5], wind: 1.5, solids: legs },
    } as const;
    for (const [name, t] of Object.entries(tune)) {
      const c = A.rig.cloth[name];
      const sheet = new Cloth(A.hero.geo[name], A.hero.mat, c.cols, c.rows, c.rest, this.rig.joints[c.bone].rest, SCALE, { hold: [...t.hold], wind: t.wind, solids: [...t.solids] });
      this.cloth.push(sheet);
      this.clothBone.push(c.bone);
      this.root.add(sheet.mesh);
    }
    this.trail = new SwordTrail(pipe);
    this.impact = new Impact(pipe);
    this.fire = new SpiritFire(pipe);
    this.eyes = A.rig.eyes.map((e) => new THREE.Vector3(...e));
    this.effects.add(this.trail.mesh, this.impact.group, this.fire.group);
  }

  static floor(x: number, z: number) {
    const d = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
    if (d < 2.7) return heightAt(...TELEPORTER) + 0.12 + (d < 1.1 ? 0.38 : 0.5);
    return heightAt(x, z) + (pathDist(x, z) < 0 ? 0.08 : 0.02);
  }

  /** Ask for a move. It starts now, or as soon as the current one can be cut short. */
  act(m: Move | 'attack') {
    if (this.move === 'fall') { if (m === 'rise' || m === 'fall') this.queued = 'rise'; return; }
    if (m === 'rise') return;
    if (m === 'hit' || m === 'fall') { this.begin(m); return; } // being struck interrupts anything
    if (m === 'attack') m = COMBO[this.queued && COMBO.includes(this.queued) ? this.combo - 1 : this.combo++ % COMBO.length] ?? COMBO[0];
    this.queued = m;
  }

  /** Puts the hero somewhere new without cloth and hood tail streaking across the map. */
  place(x: number, z: number, heading: number) {
    this.pos.set(x, Hero.floor(x, z), z);
    this.heading = heading;
    this.vel.set(0, 0, 0);
    this.move = this.queued = null;
    this.combo = this.phase = this.turn = this.alert = this.alertFor = 0;
    this.fade = 1;
    this.legs = 1;
    this.fresh = true;
    this.impact.clear();
    this.fire.clear();
  }

  private snapshot(seconds: number) {
    this.from.set(this.out);
    for (const k of ['spin', 'flip'] as const) this.from[AT[k]] = wrap(this.from[AT[k]]);
    this.fade = 0;
    this.fadeFor = seconds;
  }

  private begin(m: Move) {
    const chained = this.move !== null;
    this.snapshot(m === 'hit' ? 0.04 : chained ? 0.07 : 0.1);
    if (m === 'roll') {
      const v = Math.hypot(this.vel.x, this.vel.z);
      if (v > 0.5) this.heading = Math.atan2(this.vel.x, this.vel.z);
    }
    this.move = m; this.moveT = 0; this.traveled = 0; this.queued = null;
    this.alertFor = m === 'roll' ? this.alertFor : 4.5;
  }

  private slide(dx: number, dz: number) {
    let x = this.pos.x + dx, z = this.pos.z + dz;
    for (const b of BLOCKERS) {
      const ex = x - b.x, ez = z - b.z, d = Math.hypot(ex, ez), m = b.r + 0.35;
      if (d < m && d > 1e-4) { x = b.x + (ex / d) * m; z = b.z + (ez / d) * m; }
    }
    // slide along the cliff edge
    if (edgeDist(x, z) < 0.95) {
      if (edgeDist(x, this.pos.z) >= 0.95) z = this.pos.z;
      else if (edgeDist(this.pos.x, z) >= 0.95) x = this.pos.x;
      else { x = this.pos.x; z = this.pos.z; }
    }
    this.pos.x = x; this.pos.z = z;
  }

  /** `want` is the desired direction of travel (length up to 1). `face` optionally points the hero elsewhere, for aiming while moving. */
  update(dt: number, t: number, want: THREE.Vector3, face?: number) {
    // --- moves
    let M = this.move ? MOVES[this.move] : null;
    if (M) this.moveT += dt;
    if (this.move === 'fall' && this.moveT > (want.lengthSq() > 0.1 ? 1.7 : 3)) this.queued = 'rise'; // nothing is fatal yet, so he always gets back up
    if (this.queued && (!M || this.moveT >= M.free)) { this.begin(this.queued); M = MOVES[this.move!]; }
    else if (M && !M.hold && (this.moveT >= M.length || (this.moveT > M.free && want.lengthSq() > 0.1))) { this.comboUntil = t + 0.45; this.snapshot(M.layered ? 0.22 : 0.26); this.move = M = null; }
    if (!M && !this.queued && t > this.comboUntil) this.combo = 0;

    // --- travel
    const rooted = M && !M.layered ? 0 : M ? 0.72 : 1;
    this.vel.x = damp(this.vel.x, want.x * SPEED * rooted, rooted ? 11 : 16, dt);
    this.vel.z = damp(this.vel.z, want.z * SPEED * rooted, rooted ? 11 : 16, dt);
    this.slide(this.vel.x * dt, this.vel.z * dt);
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (v > 0.4 && rooted) {
      const d = wrap((face ?? Math.atan2(this.vel.x, this.vel.z)) - this.heading);
      this.heading += d * (1 - Math.exp(-13 * dt));
      this.turn = damp(this.turn, d, 8, dt);
    } else this.turn = damp(this.turn, 0, 8, dt);

    // --- base pose: stance blended with the gait
    const base = this.a, dir = wrap(Math.atan2(this.vel.x, this.vel.z) - this.heading), mx = v > 0.05 ? Math.sin(dir) : 0, mz = v > 0.05 ? Math.cos(dir) : 1;
    this.phase = (this.phase + (v * dt) / strideLength(v, Math.abs(mx))) % 1;
    this.alertFor = Math.max(0, this.alertFor - dt);
    this.alert = damp(this.alert, this.alertFor > 0 ? 1 : 0, this.alertFor > 0 ? 14 : 4, dt);
    const go = ease(0.15, 1.3, v), jog = ease(1.2, 3.6, v);
    mix(base, REST, GUARD, this.alert);
    this.breathe(base, t, 1 - go);
    if (go > 0) {
      const legs = base.slice();
      mix(base, base, TRAIL, jog);
      for (let i = 0; i < AT.spine; i++) base[i] = legs[i];
      stepLegs(base, this.phase, v, mx, mz, go);
      swingArms(base, this.phase, v, mz, go);
      base[AT.hipR + 2] += this.turn * 0.24 * jog;
      base[AT.spine + 1] += this.turn * 0.3 * go;
      base[AT.head + 1] += this.turn * 0.35 * go;
    }

    // --- layer the move over it
    const out = this.out;
    let trail = 0;
    if (M) {
      const p = sample(M, this.moveT, this.b);
      this.legs = damp(this.legs, M.layered && v > 0.7 ? 0 : 1, 14, dt);
      const step = (p[AT.travel] - this.traveled) * SCALE * (M.layered ? this.legs : 1);
      this.traveled = p[AT.travel];
      p[AT.footL + 2] -= this.traveled; p[AT.footR + 2] -= this.traveled;
      p[AT.travel] = 0;
      const speed = this.move === 'roll' ? this.rollSpeed() * dt : step;
      this.slide(Math.sin(this.heading) * speed, Math.cos(this.heading) * speed);
      // when the legs keep running, the hip turn of the swing moves into the waist
      p[AT.spine + 1] += (p[AT.hipR + 1] - base[AT.hipR + 1]) * (1 - this.legs) * 0.8;
      mix(out, base, p, 1, this.legs);
      trail = p[AT.trail];
      if (M.impact && this.moveT >= M.impact && this.moveT - dt < M.impact) {
        const at = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(1.75).add(this.pos);
        at.y = Hero.floor(at.x, at.z);
        this.impact.fire(at, t);
      }
    } else { this.legs = 1; out.set(base); }

    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.fadeFor);
      const w = ease(0, 1, this.fade), arc = Math.sin(Math.PI * w);
      for (const o of [AT.footL, AT.footR]) { // step to the new stance instead of sliding there
        const far = Math.hypot(out[o] - this.from[o], out[o + 2] - this.from[o + 2]);
        out[o + 1] += arc * Math.min(0.12, far * 0.3) * (v < 1 ? 1 : 0);
      }
      mix(out, this.from, out, w);
    }

    this.pos.y = damp(this.pos.y, Hero.floor(this.pos.x, this.pos.z), 16, dt);
    this.swing = Math.min(1, Math.max(0, trail));
    this.settle(dt, t, trail);
    for (const s of M?.strikes ?? []) if (this.moveT >= s && this.moveT - dt < s) {
      this.strikes++;
      this.onStrike?.(this.move!, this.blade(new THREE.Vector3(), new THREE.Vector3()).tip);
    }
  }

  private rollSpeed() { return 8.2 * ease(0, 0.07, this.moveT) * (1 - 0.85 * ease(0.34, 0.6, this.moveT)); }

  private breathe(p: Pose, t: number, w: number) {
    const br = Math.sin(t * 1.9), sway = Math.sin(t * 0.55), glance = ease(0.55, 0.8, Math.sin(t * 0.43 + 0.6)) - ease(0.6, 0.85, Math.sin(t * 0.31 + 3.9));
    const heft = Math.pow(Math.max(0, Math.sin(t * 0.37 + 2)), 24) * (1 - this.alert); // now and then he settles the blade on his shoulder
    p[AT.hip + 1] += w * (-0.006 * br - 0.02 * heft); p[AT.hip] += w * 0.014 * sway; p[AT.hipR + 2] += w * 0.018 * sway;
    p[AT.spine] += w * (-0.022 * br); p[AT.spine + 2] -= w * 0.02 * sway;
    p[AT.head] += w * (0.012 * br + 0.05 * Math.abs(glance)); p[AT.head + 1] += w * glance * 0.6 * (1 - this.alert * 0.6);
    p[AT.grip + 1] += w * (0.010 * br + 0.075 * heft); p[AT.blade + 1] += w * 0.12 * heft;
    p[AT.free + 1] += w * 0.008 * br; p[AT.free] += w * 0.012 * br; p[AT.free + 2] += w * 0.03 * sway;
  }

  /** Solves the skeleton and lets cloth, hood tail and trail catch up. */
  private settle(dt: number, t: number, trail: number) {
    const { rig } = this, floor = this.pos.y;
    // a swing covers a wide arc in one frame, so the ribbon is traced through in-between poses
    if ((trail > 0.02 || this.lastTrail > 0.02) && !this.fresh && dt > 0) for (let k = 1; k < 4; k++) {
      const u = k / 4;
      rig.solve(mix(this.b, this.last, this.out, u), this.lastAt.lerp(this.pos, 1 / (5 - k)), this.lastTurn + wrap(this.heading - this.lastTurn) * u);
      this.trace(t - dt * (1 - u), this.lastTrail + (trail - this.lastTrail) * u);
    }
    rig.solve(this.out, this.pos, this.heading);
    this.trace(t, trail);
    this.last.set(this.out); this.lastAt.copy(this.pos); this.lastTurn = this.heading; this.lastTrail = trail;
    rig.finish(this.fresh ? 0 : dt, this.fresh, floor);
    for (const c of Object.values(this.solids)) { rig.point(c.from[0], c.a, c.from[1], c.from[2], c.from[3]); rig.point(c.to[0], c.b, c.to[1], c.to[2], c.to[3]); }
    const n = Math.min(6, Math.max(1, Math.round(dt / STEP)));
    this.cloth.forEach((c, i) => {
      const bone = rig.joints[this.clothBone[i]].bone.matrixWorld;
      if (this.fresh) { c.reset(); for (let k = 0; k < 60; k++) c.step(STEP, t, bone, floor); }
      else for (let k = 0; k < n; k++) c.step(dt / n, t - dt + ((k + 1) * dt) / n, bone, floor);
      c.skin();
    });
    this.trail.update(t);
    this.impact.update(t);
    this.burn(dt, t);
    this.fresh = false;
  }

  /** World position of the blade just above the guard, and of its point, for the current pose. */
  blade(base: THREE.Vector3, tip: THREE.Vector3) {
    base.set(0, 0.33, 0).applyMatrix4(this.sword.matrix);
    tip.set(0, 1.66, 0).applyMatrix4(this.sword.matrix);
    return { base, tip };
  }

  private trace(t: number, strength: number) {
    const m = this.sword.matrix.compose(this.rig.swordPos, this.rig.swordQ, new THREE.Vector3(1, 1, 1)).premultiply(this.rig.world);
    this.sword.matrixWorldNeedsUpdate = true;
    this.trail.add(t, new THREE.Vector3(0, 0.33, 0).applyMatrix4(m), new THREE.Vector3(0, 1.66, 0).applyMatrix4(m), strength);
  }

  /** A few sparks while calm; in a fight the hood, shoulders and blade shed embers. */
  private burn(dt: number, t: number) {
    const heat = Math.min(1, this.alert * 0.65 + this.swing * 0.6), p = new THREE.Vector3(), drift = this.vel.clone().multiplyScalar(0.25), hot = this.alert;
    const { fire, rig } = this;
    this.eyes.forEach((e, i) => fire.setEye(i, rig.point('head', p, e.x, e.y, e.z)));
    fire.update(heat);
    fire.shed(0, 4 + 44 * hot, dt, t, rig.point('head', p, 0, 0.2, 0.05), 0.17, drift);
    fire.shed(1, 24 * hot, dt, t, rig.point('padL', p, 0.05, 0.12, 0), 0.13, drift);
    fire.shed(2, 24 * hot, dt, t, rig.point('padR', p, -0.05, 0.12, 0), 0.13, drift);
    fire.shed(3, 110 * this.swing, dt, t, p.set(0, 0.9 + 0.6 * Math.sin(t * 37), 0).applyMatrix4(this.sword.matrix), 0.12, drift);
  }
}
