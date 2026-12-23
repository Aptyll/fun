import * as THREE from 'three';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from '../world/combatfx';
import { FireRings } from '../world/firering';
import { Swirls } from './formfx';
import type { Forms, Role } from './forms';
import type { Hero } from './hero';
import type { Move } from './moves';
import { TONE } from './tones';

const V = new THREE.Vector3(), W = new THREE.Vector3();
/** The second leap's blast. A whole cloud in gold turns to yellow smoke, so its middle stays amber and only its rays are gold. */
const BLAST = TONE.gold.clone().lerp(TONE.fire, 0.6);

/**
 * What the player sees of spin, leap and dodge, and what all abilities share as they grow. Nothing here decides anything: whoever plays the ability says what
 * happened and how far it reaches. Each step taken adds to the same picture. From the second on a new layer joins in, and a mastered ability (the fourth)
 * ends in a crown of flames.
 */
export class AbilityFx {
  readonly group = new THREE.Group();
  readonly swirls: Swirls;
  readonly rings: FireRings;
  private owed = 0; // seconds of trail not drawn yet
  private leapTone = TONE.fire; // of the leap that is under way

  constructor(pipe: Pipeline, private hero: Hero, private fx: CombatFx, private forms: Forms) {
    this.swirls = new Swirls(pipe);
    this.rings = new FireRings(pipe);
    this.group.add(this.swirls.group, this.rings.mesh);
  }

  /** The end of a mastered ability. `radius` is how far it really reached. */
  crown(role: Role, at: THREE.Vector3, radius: number, tint: THREE.Color) {
    if (this.forms.lit(role) < 4) return;
    this.rings.raise(at, { radius: [radius * 0.68, radius * 0.96], tall: 1.6, spin: 0.12, lean: 0.3, tint, life: 0.6 });
    this.fx.embers(V.copy(at).setY(at.y + 0.3), 26, { spread: radius * 0.6, speed: 3.4, size: 1.3, color: TONE.gold });
  }

  /** Colour of the blade's edge during a move, if it has one of its own. */
  edge(move: Move) { return move === 'whirl' ? this.spinTone : move === 'leap' ? this.leapTone : move === 'wave' ? this.waveTone : null; }
  get waveTone() { return this.forms.has('homing') ? TONE.gold : this.forms.has('fan') ? TONE.coal : TONE.fire; }
  private get spinTone() { return this.forms.has('unbroken') ? TONE.coal : this.forms.has('sweep') ? TONE.gold : TONE.fire; }

  /** The spin begins. `reach` is what it covers, `turns` the seconds of its added turns. */
  spin(reach: number, seconds: number, turning: number) {
    const { forms, hero, swirls, rings } = this, n = forms.lit('around');
    if (forms.has('sweep')) swirls.start('gust', reach * 1.08, seconds, TONE.gold);
    if (forms.has('unbroken')) {
      swirls.start('wheel', reach * 1.05, turning, TONE.coal);
      rings.raise(hero.pos, { radius: [1.2, reach * 0.86], tall: 1.15 + 0.12 * n, spin: -1.5, lean: 0.9, tint: TONE.coal, life: turning }, true);
    }
  }
  endSpin() { this.swirls.stop('wheel'); this.rings.drop(); }

  /** The edge comes round. */
  spun(reach: number, last: boolean) {
    const { hero: { pos }, fx, forms } = this, n = forms.lit('around'), tone = this.spinTone, count = 7 + 3 * n, turn = Math.random() * 6.283;
    for (let i = 0; i < count; i++) { // licks of fire flung off the blade, along its way
      const a = turn + (i / count) * 6.283, c = Math.cos(a), s = Math.sin(a), d = reach * (0.62 + 0.24 * ((i * 0.618) % 1)), x = pos.x + c * d, z = pos.z + s * d;
      fx.flame(V.set(x, floorAt(x, z) + 0.03, z), 0.75 + 0.45 * ((i * 0.381) % 1) + 0.06 * n, 0.4 + 0.25 * ((i * 0.27) % 1), { drift: W.set(c * 1.5 - s * 3.2, 0, s * 1.5 + c * 3.2), color: tone });
    }
    if (forms.has('sweep')) fx.stir(pos, reach, 26 + 6 * n);
    if (n >= 2) fx.embers(V.copy(pos).setY(pos.y + 0.6), 10 * n, { spread: reach * 0.6, speed: 2.2, size: 1.1, color: tone });
    if (last) this.crown('around', pos, reach, forms.has('sweep') ? TONE.gold : tone);
  }

  /** Off the ground. */
  jump(second: boolean) {
    const { hero: { pos }, fx, forms } = this, n = forms.lit('arrive'), tone = this.leapTone = second ? TONE.gold : forms.has('hearth') ? TONE.coal : TONE.fire;
    this.owed = 0;
    fx.stir(pos, 1.1, 9);
    for (let i = 0; i < 5 + n; i++) { const a = i * 2.4; fx.flame(V.set(pos.x + Math.cos(a) * 0.35, pos.y + 0.03, pos.z + Math.sin(a) * 0.35), 0.8 + 0.1 * n, 0.4, { drift: W.set(Math.cos(a) * 2, 0, Math.sin(a) * 2), color: tone }); }
    this.swirls.stop('wait');
    if (second) fx.slip(V.copy(pos).setY(pos.y + 0.8), pos.y, TONE.gold);
  }

  /** The leap comes down. The slam itself is drawn by the hero, in the colour this returns. */
  landed(at: THREE.Vector3, reach: number, second: boolean, again: number) {
    const { fx, forms, swirls } = this, n = forms.lit('arrive'), hearth = forms.has('hearth'), tone = second ? TONE.gold : hearth ? TONE.coal : TONE.fire;
    if (second) { fx.spikes(at, reach, 5, TONE.gold); this.rings.raise(at, { radius: [0.6, reach], tall: 1.3, spin: 0, lean: 0, tint: TONE.gold, life: 0.6 }); }
    else if (n >= 2) this.rings.raise(at, { radius: [0.4, reach * 0.7], tall: 0.8 + 0.1 * n, tint: tone, life: 0.5 });
    if (again > 0) swirls.start('wait', 1.15, again, TONE.gold);
    if (!again) this.crown('arrive', at, reach, tone);
    return second ? BLAST : tone;
  }

  /** A dodge begins. */
  roll() {
    const { hero: { pos }, fx, forms } = this;
    fx.stir(pos, 0.8, 5 + 2 * forms.lit('dodge'));
    if (forms.has('escape')) fx.slip(V.copy(pos).setY(pos.y + 0.8), pos.y, TONE.gold);
    this.owed = 0;
  }
  /** A blow went past, and the escape answers. */
  escaped() {
    const { hero: { pos }, fx, swirls, forms } = this, n = forms.lit('dodge'), chest = V.copy(pos).setY(pos.y + 1).clone();
    swirls.start('flare', 3.2, 0.6, TONE.gold);
    for (let i = 0; i < 3 + n; i++) { const a = (i / (3 + n)) * 6.283; fx.stream(W.set(pos.x + Math.sin(a) * 2.8, pos.y + 0.3, pos.z + Math.cos(a) * 2.8), chest, TONE.gold); } // time flows back to him
    this.crown('dodge', pos, 2.4, TONE.gold);
  }
  /** Shouldered someone aside. */
  bumped(first: boolean, reach: number) {
    const { hero: { pos, heading }, fx } = this;
    if (!first) return;
    this.swirls.start('flare', 2.2, 0.45, TONE.coal);
    fx.spikes(pos, reach + 1.4, 5, TONE.coal, heading, 0.8);
    this.crown('dodge', pos, 2.2, TONE.coal);
  }

  update(dt: number) {
    const { hero, fx, forms } = this, { pos, doing: move, moveAge } = hero;
    // fire left behind on the way: on the ground by a dodge, in the air by the blade of a leap
    if ((move === 'roll' && moveAge < 0.4) || (move === 'leap' && moveAge > 0.12 && moveAge < 0.5)) {
      for (this.owed += dt; this.owed > 0.035; this.owed -= 0.035) {
        const n = forms.lit(move === 'roll' ? 'dodge' : 'arrive'), i = Math.random();
        if (move === 'leap') {
          const { base, tip } = hero.blade(V, W), tone = this.leapTone;
          fx.embers(base.clone().lerp(tip, i), 2 + n * 0.7, { spread: 0.12, speed: 0.7, size: 1.4, color: tone });
          fx.flame(base.lerp(tip, 0.4 + 0.6 * i), 0.55 + 0.1 * n, 0.32, { color: tone });
        } else {
          const tone = forms.has('charge') ? TONE.coal : forms.has('escape') ? TONE.gold : TONE.fire, side = (i - 0.5) * 0.5;
          fx.flame(V.set(pos.x + Math.cos(hero.heading) * side, pos.y + 0.03, pos.z - Math.sin(hero.heading) * side), 0.5 + 0.5 * i + 0.1 * n, 0.3 + 0.2 * i, { color: tone });
          if (forms.has('escape')) fx.embers(V.copy(pos).setY(pos.y + 0.5), 2 + n, { spread: 0.3, speed: 0.5, size: 1.3, color: TONE.gold });
        }
      }
    }
    this.swirls.update(dt, pos);
    this.rings.update(dt);
  }

  clear() { this.swirls.clear(); this.rings.clear(); this.owed = 0; }
}
