import * as THREE from 'three';
import { wrap } from '../../game/ease';
import { type Joints, ONE, Puppet } from '../../boss/puppet';
import { floorAt } from '../../game/ground';
import type { Kit } from '../../world/assets';
import type { Road } from './road';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, Y = V(0, 1, 0);
const EULER = new THREE.Euler();
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(EULER.set(x, y, z, 'YXZ'));

/** Its four lamps, in the order in which they go out. */
export const LAMPS = ['lampBR', 'lampFL', 'lampBL', 'lampFR'] as const;
const WHEELS: [string, number][] = [['wheelFL', 0.46], ['wheelFR', 0.46], ['wheelBL', 0.52], ['wheelBR', 0.52]];
const OX = 2.95; // metres from the wagon's middle to the ox's
/** What the travellers do. */
export type Mood = 'walk' | 'cower' | 'cheer' | 'camp';

/** Someone on two short legs who keeps a place beside the wagon. */
interface Walker {
  name: 'guide' | 'cook'; /** Metres one stride of both legs covers. */ stride: number; /** Beside the wagon in its own directions, and where they look: an angle from its heading, or null for where they go. */ spots: Record<Mood, [x: number, z: number, look: number | null]>;
  at: THREE.Vector3; heading: number; step: number; pace: number; low: number; /** Metres it keeps closer to the wagon than usual, past something in its way. */ tuck: number;
}

/** The whole caravan on one skinned mesh: the wagon with its driver and a child on the chest, the ox, and two who walk beside it. */
export class CaravanBody extends Puppet {
  /** The middle of the wagon on the ground. */
  readonly root = V(); heading = 0;
  /** Where the ox stands. */
  readonly ox = V(); private oxHeading = 0;
  mood: Mood = 'walk';
  /** 0 upright, 1 broken down on one side. */
  tilt = 0;
  /** 0 packed, 1 the awning is out and the table set. */
  stall = 0;
  /** How brightly each lamp burns, and everything else that glows. */
  readonly lit = { value: [1, 1, 1, 1, 1] };
  private now = { tilt: 0, fall: 0, jolt: 0, jolting: 0, low: 0, sway: 0, swaying: 0, nod: 0 };
  private rolled = 0; private oxStep = 0; private pace = 0;
  readonly walkers: Walker[] = [
    { name: 'guide', stride: 0.95, spots: { walk: [1.95, 1.5, null], cower: [1.32, -0.35, 1.9], cheer: [1.9, 1.35, 1.2], camp: [1.62, 1.35, 1.3] }, at: V(), heading: 0, step: 0, pace: 0, low: 0, tuck: 0 },
    { name: 'cook', stride: 0.57, spots: { walk: [-1.85, -0.7, null], cower: [-1.3, -0.2, -1.9], cheer: [-1.7, 0.4, -1.4], camp: [1.75, -1.5, 1.7] }, at: V(), heading: 0, step: 2, pace: 0, low: 0, tuck: 0 },
  ];

  constructor(kit: Kit, joints: Joints) {
    super(kit, joints);
    // tools/lod.ts works out lighter versions of every part, over the same points. The one that strays less than a centimetre is what is seen, the lightest throws the shadow.
    const g = this.mesh.geometry, seen: number[] = [], shade: number[] = [];
    let base = 0;
    for (const n of this.names) {
      const whole = kit.geo[n], lighter = (whole.userData.lighter as { geo: THREE.BufferGeometry }[] | undefined)?.map((o) => o.geo) ?? [];
      for (const [to, from] of [[seen, lighter[0] ?? whole], [shade, lighter.at(-1) ?? whole]] as const) { const { index } = from; for (let i = 0; i < index!.count; i++) to.push(index!.getX(i) + base); }
      base += whole.getAttribute('position').count;
    }
    g.setIndex([...seen, ...shade]); g.setDrawRange(0, seen.length);
    this.mesh.onBeforeShadow = () => g.setDrawRange(seen.length, shade.length);
    this.mesh.onAfterShadow = () => g.setDrawRange(0, seen.length);
    this.glow.tint.set(1, 1, 1); // lamps are painted in their own colours
    const mat = this.mesh.material as THREE.MeshStandardMaterial, dressed = mat.onBeforeCompile, which = LAMPS.map((n, i) => `abs(skinIndex.x - ${this.names.indexOf(n)}.0) < 0.5 ? uLamps[${i}] : `).join('');
    mat.onBeforeCompile = (sh, r) => {
      dressed.call(mat, sh, r);
      sh.uniforms.uLamps = this.lit;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLamps[5]; varying float vLamp;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLamp = ${which}uLamps[4];`);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vLamp;\nvoid main() {').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ // glass: a pale heart and a deep rim while it burns, dull and smoky when it is out
  float glass = smoothstep(0.05, 0.4, max(totalEmissiveRadiance.r, totalEmissiveRadiance.g)), heart = pow(abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
  diffuseColor.rgb *= mix(1.0, mix(0.22, 0.75, vLamp), glass);
  totalEmissiveRadiance *= vLamp*mix(vec3(0.80, 0.36, 0.14), vec3(1.5, 1.4, 1.3), heart);
  totalEmissiveRadiance += glass*vLamp*heart*heart*vec3(1.1, 0.85, 0.50);
}`);
    };
    const key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => `${key}lamps`;
  }

  /** Puts it on the road at once, `s` metres along. */
  stand(road: Road, s: number) {
    Object.assign(this.now, { tilt: 0, fall: 0, jolt: 0, jolting: 0, low: 0, sway: 0, swaying: 0, nod: 0 });
    this.tilt = 0; this.stall = 0; this.mood = 'walk'; this.rolled = 0; this.pace = 0;
    this.follow(road, s);
    for (const w of this.walkers) { this.spot(w, w.at); w.heading = this.heading; w.low = 0; w.pace = 0; w.tuck = 0; }
  }

  private follow(road: Road, s: number) {
    road.at(s, this.root); this.root.y = floorAt(this.root.x, this.root.z);
    road.at(s + OX, this.ox); this.ox.y = floorAt(this.ox.x, this.ox.z);
    this.heading = road.heading(s - 0.85, s + 0.85); this.oxHeading = road.heading(s + OX - 0.6, s + OX + 0.6);
  }

  private spot(w: Walker, out: THREE.Vector3) {
    const [wide, z] = w.spots[this.mood], x = wide - (this.mood === 'walk' ? Math.sign(wide) * w.tuck : 0), s = Math.sin(this.heading), c = Math.cos(this.heading);
    return out.set(this.root.x + x * c + z * s, 0, this.root.z + z * c - x * s);
  }

  /** A blow, or a bad stone in the road. `side` is where it comes from: above 0 on the lamps' left. */
  shake(force: number, side = 0) { this.now.jolting -= force; this.now.swaying += force * (side || (this.rolled % 1 > 0.5 ? 1 : -1)) * 0.5; }

  /** Moves everyone. `s` is how far the wagon has come along its road. */
  step(dt: number, road: Road, s: number) {
    const x = this.root.x, z = this.root.z, { now } = this;
    this.follow(road, s);
    const gone = Math.hypot(this.root.x - x, this.root.z - z), before = this.rolled;
    this.rolled += gone; this.pace += (gone / Math.max(dt, 1e-4) - this.pace) * (1 - Math.exp(-6 * dt));
    this.oxStep += gone / 0.98;
    if (Math.floor(this.rolled / 1.7) !== Math.floor(before / 1.7)) this.shake(0.18 + 0.22 * ((Math.floor(this.rolled / 1.7) * 0.618) % 1)); // stones in the road
    const h = Math.min(dt, 0.05), ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k * dt));
    now.jolting += (-now.jolt * 190 - now.jolting * 11) * h; now.jolt += now.jolting * h;
    now.swaying += (-now.sway * 26 - now.swaying * 2.4) * h; now.sway += now.swaying * h;
    now.fall += ((this.tilt - now.tilt) * 60 - now.fall * 9) * h; now.tilt = clamp(now.tilt + now.fall * h, -0.12, 1.12); // it drops with a bounce, and comes up with one
    now.low = ease(now.low, this.mood === 'cower' ? 1 : 0, 6);
    for (const w of this.walkers) {
      const to = this.spot(w, V()), dx = to.x - w.at.x, dz = to.z - w.at.z, d = Math.hypot(dx, dz), look = w.spots[this.mood][2];
      const pace = Math.min(2.6, d * 3.2 + (d > 0.05 ? this.pace * 0.35 : 0)), go = Math.min(d, pace * dt);
      if (d > 1e-4) { w.at.x += (dx / d) * go; w.at.z += (dz / d) * go; }
      w.pace = ease(w.pace, go / Math.max(dt, 1e-4), 8); w.step += go / w.stride;
      const face = w.pace > 0.25 ? Math.atan2(dx, dz) : look === null ? this.heading : this.heading + look;
      w.heading += wrap(face - w.heading) * (1 - Math.exp(-7 * dt));
      w.at.y = floorAt(w.at.x, w.at.z);
    }
  }

  private hang(n: string, q: THREE.Quaternion, by?: THREE.Vector3) {
    const { parent } = this.joints[n], at = this.rest[n].clone().sub(this.rest[parent!]);
    if (by) at.add(by);
    this.M[n].compose(at, q, ONE).premultiply(this.M[parent!]);
  }
  /** A leg's share of a stride: how far it is swung, and how high it is lifted. It stands for six tenths of the time and then moves back as fast as the ground does. */
  private leg(k: number, duty = 0.6): [swing: number, lift: number] {
    const f = k - Math.floor(k);
    if (f < duty) return [1 - (2 * f) / duty, 0];
    const u = (f - duty) / (1 - duty);
    return [-Math.cos(u * Math.PI), Math.sin(u * Math.PI)];
  }

  /** Places every part. `t` is the clock. */
  solve(t: number) {
    const { now, M, rest } = this, still = 1 - clamp(this.pace / 0.35, 0, 1), go = 1 - still, breath = Math.sin(t * 1.5), glad = this.mood === 'cheer' ? 1 : 0;
    // the wagon leans on its springs, or lies on one side with a wheel off the ground
    const lean = now.tilt * 0.25 + now.sway * 0.11, face = new THREE.Quaternion().setFromAxisAngle(Y, this.heading);
    M.wagon.compose(this.root.clone().add(V(0, now.jolt * 0.16 - now.tilt * 0.09, 0)), face.multiply(E(-now.jolt * 0.10 + now.tilt * 0.035, 0, lean)), ONE);
    for (const [n, r] of WHEELS) this.hang(n, E(this.rolled / r, 0, n.endsWith('L') ? -now.tilt * 0.10 : now.tilt * 0.22), V(0, -now.jolt * 0.14, 0));
    LAMPS.forEach((n, i) => this.hang(n, E(now.jolting * 0.10 + 0.05 * Math.sin(t * 2.1 + i * 1.7), 0, -lean * 1.1 - now.swaying * 0.13 + 0.04 * Math.sin(t * 1.7 + i))));
    const toOx = V().copy(this.ox).sub(this.root), yaw = wrap(Math.atan2(toOx.x, toOx.z) - this.heading);
    this.hang('shaft', E(now.tilt * 0.05, yaw * 1.25, -lean * 0.7));
    const out = clamp(this.stall, 0, 1), table = clamp(this.stall * 2 - 1, 0, 1), roll = 0.04 + 0.96 * out;
    this.hang('awning', E(0, 0, (1 - out) * -0.35 + 0.012 * Math.sin(t * 1.3))); M.awning.scale(V(roll, 0.6 + 0.4 * out, out > 0.01 ? 1 : 1e-3));
    this.hang('counter', E(0, 0, 0), V(0, 0.12 * Math.sin(Math.PI * table), 0)); M.counter.scale(V(1, 1, 1).multiplyScalar(Math.max(1e-3, table)));
    // on the box, and on the chest behind
    const duck = now.low;
    this.hang('driver', E(0.03 * breath + duck * 0.34 - now.jolt * 0.35, 0, -lean * 0.6), V(0, -duck * 0.10 + glad * 0.05 * Math.abs(Math.sin(t * 6)), 0));
    this.hang('driverHead', E(0.04 * breath + duck * 0.30 - glad * 0.15, 0.22 * Math.sin(t * 0.47) * (1 - duck) + duck * 0.5 * Math.sin(t * 2.3), 0));
    this.hang('child', E(duck * 0.45, 0.25 * Math.sin(t * 0.6), -lean * 0.5), V(0, -duck * 0.16 + glad * 0.13 * Math.abs(Math.sin(t * 7)), 0));
    this.hang('childHead', E(duck * 0.35 - glad * 0.2, 0.6 * Math.sin(t * 0.83) * (1 - duck), 0.12 * Math.sin(t * 0.5)));

    // the ox
    const bob = go * 0.022 * Math.cos(this.oxStep * Math.PI * 4), sad = now.tilt;
    M.ox.compose(this.ox.clone().add(V(0, rest.ox.y + bob - sad * 0.03, 0)), new THREE.Quaternion().setFromAxisAngle(Y, this.oxHeading).multiply(E(0.012 * breath * still, 0, go * 0.028 * Math.sin(this.oxStep * Math.PI * 2))), ONE);
    this.hang('oxHead', E(0.05 * Math.sin(this.oxStep * Math.PI * 4 + 0.7) * go + 0.03 * breath * still + sad * 0.30 + (this.mood === 'camp' ? 0.34 + 0.05 * Math.sin(t * 5) : 0) - duck * 0.12, -yaw * 0.4 + 0.14 * Math.sin(t * 0.41) * still, 0.03 * Math.sin(t * 0.9)));
    this.hang('oxTail', E(0.10 * go, 0, 0.30 * Math.sin(t * 1.9) * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.7)))));
    for (const [n, off] of [['BL', 0], ['FL', 0.25], ['BR', 0.5], ['FR', 0.75]] as const) { // one hoof after another
      const [swing, lift] = this.leg(this.oxStep + off), front = n[0] === 'F' ? 1 : -1;
      this.hang(`thigh${n}`, E((-swing * 0.37 - lift * 0.14 * front) * go, 0, 0), V(0, -bob, 0));
      this.hang(`shin${n}`, E((lift * 0.85 + 0.03) * go * (front > 0 ? 1 : 0.8), 0, 0));
    }

    for (const w of this.walkers) this.walk(w, t, clamp(w.pace / 0.3, 0, 1), breath, glad);
    this.mesh.position.set(0, 0, 0);
    this.show();
  }

  private walk(w: Walker, t: number, go: number, breath: number, glad: number) {
    const { rest, M, now } = this, guide = w.name === 'guide', duck = now.low, hop = glad * (1 - go) * Math.abs(Math.sin(t * (guide ? 5.2 : 6.3))), waddle = Math.sin(w.step * Math.PI * 2);
    M[w.name].compose(w.at.clone().setY(w.at.y + rest[w.name].y + go * 0.02 * Math.cos(w.step * Math.PI * 4) - duck * 0.07 + hop * 0.12), new THREE.Quaternion().setFromAxisAngle(Y, w.heading).multiply(E(0.05 * go + duck * 0.22 + 0.012 * breath, 0.07 * waddle * go, (guide ? 0.030 : 0.060) * waddle * go)), ONE);
    this.hang(`${w.name}Head`, E(duck * 0.22 - glad * 0.12 + 0.03 * breath, (1 - go) * (1 - duck) * 0.45 * Math.sin(t * 0.7 + (guide ? 0 : 2)) + duck * 0.4 * Math.sin(t * 2.7), -0.05 * waddle * go));
    if (guide) this.hang('guideArm', E(0.05 * waddle * go - hop * 0.4, 0, 0.04 * Math.sin(t * 1.3) - glad * 0.10));
    for (const [n, off] of [['L', 0], ['R', 0.5]] as const) {
      const [swing, lift] = this.leg(w.step + off, 0.55);
      this.hang(`${w.name}${n}`, E(-swing * (guide ? 0.40 : 0.36) * go + duck * -0.25, 0, 0), V(0, lift * 0.07 * go + duck * 0.05, 0));
    }
  }

  /** The flame of a lamp, in the world. */
  flame(n: string) { return n === 'guideArm' ? this.point(n, -0.11, 0.53, 0.65) : n === 'great' ? this.point('wagon', 0, 1.52, -0.12) : this.point(n, 0, -0.16, 0); }
}
