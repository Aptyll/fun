import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Blow, Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import type { Pipeline } from '../render/pipeline';
import { painted } from '../world/fx';
import type { Attack } from './attacks';
import { GUARD_HOLD } from './callings';
import { FORM } from './formplay';
import type { Forms } from './forms';
import type { AbilityFx } from './abilityfx';
import type { Hero } from './hero';
import { TONE } from './tones';

/** Clip seconds in which blows are caught, and seconds between two answers. `later` is the share of damage every answer after the first deals. */
export const GUARD = { from: 0.05, to: 0.82, apart: 0.15, later: 0.4 };
/** What the fire does when it is thrown back. */
const ANSWER: Attack = { damage: 2.4, reach: 3.6, ahead: 0, arc: Math.PI, push: 9, power: 1.9 };

const TONGUES = 45;

/** Ember guard: stands fast behind the blade for a moment. A blow that lands meanwhile does nothing, and fire answers it all around. */
export class EmberGuard {
  readonly group = new THREE.Group();
  private on = { value: 0 }; private hit = { value: new THREE.Vector4(0, 0, 9, 0) }; // way the last blow came from, and its age
  private tint = { value: new THREE.Color() }; private way = { value: new THREE.Vector3() }; // turns a second, height, how far the flames lean
  private wake = 0;
  private extra = 0; // seconds the pose still holds for its longer form
  private clock = 0; private answered = -99;
  private caught = 0; // since this guard began
  private due: Blow | null = null; // answered on the next update, once the attacker is done with its own turn

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private show: AbilityFx, private cut: (target: Fighter, how: Attack) => void) {
    const uniforms = { uOn: this.on, uHit: this.hit, uTint: this.tint, uWay: this.way }, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = TONGUES;
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TONGUES }, (_, i) => i), 1));
    // a ring of flames standing around him. The blow makes those on its side leap up. Those that walk with him run around him in three packs
    const wall = new THREE.Mesh(g, painted(pipe,
      /* glsl */ `attribute float aI; varying vec2 vQ; varying float vS, vHot; uniform float uOn, uTime; uniform vec4 uHit; uniform vec3 uWay; void main(){
        float h=fract(aI*0.618), h2=fract(aI*0.381+0.3), row=mod(aI,3.0), run=step(0.5,uWay.z), at=(aI+h*0.8)/${TONGUES}.0; at=mix(at,(floor(at*3.0)+pow(fract(at*3.0),0.8)*0.80)/3.0,run);
        float a=at*6.28318+uTime*uWay.x*6.28318, r=(1.12+0.13*row)*(0.6+0.4*uOn); vS=h; vQ=position.xy+0.5;
        vec3 way=vec3(cos(a),0.,sin(a)); float age=uHit.z, near=max(0.0,dot(way.xz,uHit.xy)), hot=exp(-age*4.5)*uHit.w; vHot=hot*(0.35+0.65*near);
        float size=(1.0+0.55*h2)*uWay.y*(0.8+0.2*sin(uTime*(6.0+h*5.0)+h*40.0))*uOn*(1.0+vHot*0.85)*mix(1.0,0.45+0.75*fract(at*3.0),run);
        vec4 v=modelViewMatrix*vec4(way*r*(1.0+vHot*0.22)+vec3(0.,0.05,0.),1.); vec2 back=(viewMatrix*vec4(way.z,0.,-way.x,0.)).xy*uWay.z*sign(uWay.x)*-1.0;
        v.xy+=vec2(position.x*0.82,position.y+0.36)*size-back*vQ.y*vQ.y*size; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vS, vHot; uniform float uOn; uniform vec3 uTint; void main(){ vec3 d=tongue(uTime*(1.1+0.5*vS)+vS*9.0, vS>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
        float a=smoothstep(0.55-0.5*uOn,0.8-0.5*uOn,d.g); gl_FragColor=vec4(burn(d.r*0.92+0.05*a+0.22*vHot,uTint)*(0.75+0.5*d.b),0.80)*a*softDepth(0.12); }`, uniforms));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), painted(pipe,
      /* glsl */ `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.14,position.z,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uOn; uniform vec4 uHit; uniform vec3 uTint; void main(){ float r=length(vP), a=atan(vP.y,vP.x)/6.28318; if(r>2.4) discard;
        float n=texture2D(uNoise, vec2(a*3.0+uTime*0.10, r*0.4-uTime*0.3)).r, R=1.24*(0.6+0.4*uOn), ring=exp(-pow((r-R)/(0.05+0.10*n),2.0)), bed=exp(-pow((r-R)/0.42,2.0));
        float hot=exp(-uHit.z*5.0)*uHit.w, h=0.10+0.34*bed*n+0.42*ring+0.25*hot*bed, on=smoothstep(0.12,0.55,bed*(0.45+0.9*n)+ring);
        gl_FragColor=vec4(burn(h,uTint),0.45)*on*uOn*softDepth(0.14); }`, uniforms));
    wall.frustumCulled = floor.frustumCulled = false;
    wall.renderOrder = 1;
    this.group.add(floor, wall);
    this.group.visible = false;
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || !this.up || (blow.power ?? 1) < 0.5) return; // standing mist passes by unnoticed
      this.due ??= blow;
    });
  }

  /** Blows are being caught. */
  get up() { return this.hero.doing === 'guard' && this.hero.moveAge >= GUARD.from && this.hero.moveAge < GUARD.to; }
  /** Share of walking speed while guarding. */
  get pace() { return this.forms.has('carry') ? FORM.carry.pace : 0; }

  begin() { this.extra = this.forms.has('carry') ? FORM.carry.seconds : 0; this.caught = 0; this.due = null; this.dress(); }

  /** The look of the shape he has: a tall fence, a low golden one that burns quietly, or flames that run around him. */
  private dress() {
    const { forms } = this, n = forms.lit('guard'), carry = forms.has('carry'), mend = forms.has('mend');
    this.tint.value.copy(this.tone);
    this.way.value.set(carry ? 0.75 : mend ? -0.05 : 0.09, (carry ? 1.05 : mend ? 0.68 : 1) * (0.92 + 0.07 * n), carry ? 0.9 : 0);
  }
  private get tone() { return this.forms.has('mend') ? TONE.gold : this.forms.has('carry') ? TONE.coal : TONE.fire; }

  /** True while the clip should wait where it is. */
  holds(at: number, dt: number) {
    if (this.extra <= 0 || at < GUARD_HOLD) return false;
    this.extra -= dt;
    return true;
  }

  private answer(blow: Blow) {
    const { hero, combat, forms } = this, { pos } = hero, first = !this.caught++;
    this.answered = this.clock;
    const from = blow.from?.pos ?? pos, x = from.x - pos.x, z = from.z - pos.z, d = Math.hypot(x, z) || 1;
    this.hit.value.set(x / d, z / d, 0, first && !settings.calm ? 1 : 0.6);
    const reach = ANSWER.reach * hero.stats.now.reach, damage = ANSWER.damage * (first ? 1 : GUARD.later) * (forms.has('carry') ? FORM.carry.damage : 1);
    const n = forms.lit('guard'), { tone } = this, healed = forms.has('mend') && this.caught <= FORM.mend.most;
    combat.fx.nova(pos.clone(), reach, tone);
    if (first && n >= 2) this.show.rings.raise(pos, { radius: [1.2, reach * 0.75], tall: 0.8 + 0.1 * n, tint: tone, life: 0.5 });
    if (first) this.show.crown('guard', pos, reach, tone);
    combat.fx.embers(pos.clone().setY(pos.y + 0.9), first ? 40 : 16, { spread: 0.9, speed: 2.4, size: 1.2, light: 1.7, color: tone });
    sounds.play('hit.metal', { at: pos, pitch: -4, gain: 2 });
    sounds.play('puzzle.lantern', { at: pos, pitch: first ? 5 : 9 });
    if (first) combat.linger(0.3); // a moment to see that it worked
    if (healed) { // the blow comes back to him as warmth
      hero.health.heal(hero.health.max * FORM.mend.share);
      combat.fx.stream(new THREE.Vector3(pos.x + this.hit.value.x * 2, pos.y + 0.8, pos.z + this.hit.value.y * 2), pos.clone().setY(pos.y + 1.1), TONE.gold);
      this.show.swirls.start('flare', 1.7, 0.7, TONE.gold);
    }
    for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, pos, reach)) this.cut(f, { ...ANSWER, damage, power: first ? ANSWER.power : 1.2 });
  }

  update(dt: number) {
    const { hero, on, forms } = this, goal = this.up ? 1 : 0;
    this.clock += dt;
    this.hit.value.z += dt;
    if (this.due && this.clock - this.answered >= GUARD.apart) { const blow = this.due; this.due = null; if (!hero.down) this.answer(blow); }
    on.value = goal > on.value ? Math.min(1, on.value + dt * 9) : Math.max(0, on.value - dt * 5);
    if (this.up && forms.has('carry')) for (this.wake += dt * Math.min(1, Math.hypot(hero.vel.x, hero.vel.z)); this.wake > 0.09; this.wake -= 0.09) { // small fires where he walked
      const a = Math.random() * 6.283;
      this.combat.fx.flame(new THREE.Vector3(hero.pos.x + Math.cos(a) * 0.7, hero.pos.y + 0.03, hero.pos.z + Math.sin(a) * 0.7), 0.55 + 0.06 * forms.lit('guard'), 0.6, { color: TONE.coal });
    }
    this.group.visible = on.value > 0;
    this.group.position.set(hero.pos.x, floorAt(hero.pos.x, hero.pos.z), hero.pos.z);
  }

  clear() { this.extra = 0; this.due = null; this.on.value = 0; this.group.visible = false; }
}
