import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Blow, Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import type { Attack } from './attacks';
import { GUARD_HOLD } from './callings';
import { FORM } from './formplay';
import type { Forms } from './forms';
import type { Hero } from './hero';

/** Clip seconds in which blows are caught, and seconds between two answers. `later` is the share of damage every answer after the first deals. */
export const GUARD = { from: 0.05, to: 0.82, apart: 0.15, later: 0.4 };
/** What the fire does when it is thrown back. */
const ANSWER: Attack = { damage: 2.4, reach: 3.6, ahead: 0, arc: Math.PI, push: 9, power: 1.9 };

const TONGUES = 42;

/** Ember guard: stands fast behind the blade for a moment. A blow that lands meanwhile does nothing, and fire answers it all around. */
export class EmberGuard {
  readonly group = new THREE.Group();
  private on = { value: 0 }; private hit = { value: new THREE.Vector4(0, 0, 9, 0) }; // way the last blow came from, and its age
  private extra = 0; // seconds the pose still holds for its longer form
  private clock = 0; private answered = -99;
  private caught = 0; // since this guard began
  private due: Blow | null = null; // answered on the next update, once the attacker is done with its own turn

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private cut: (target: Fighter, how: Attack) => void) {
    const uniforms = { uOn: this.on, uHit: this.hit }, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = TONGUES;
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TONGUES }, (_, i) => i), 1));
    // a ring of flames standing around him. The blow makes those on its side leap up
    const wall = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `attribute float aI; varying vec2 vQ; varying float vS, vHot; uniform float uOn, uTime; uniform vec4 uHit; void main(){
        float h=fract(aI*0.618), h2=fract(aI*0.381+0.3), row=mod(aI,3.0), a=(aI+h*0.8)/${TONGUES}.0*6.28318+uTime*0.55, r=(1.12+0.13*row)*(0.6+0.4*uOn); vS=h; vQ=position.xy+0.5;
        vec3 way=vec3(cos(a),0.,sin(a)); float age=uHit.z, near=max(0.0,dot(way.xz,uHit.xy)), hot=exp(-age*4.5)*uHit.w; vHot=hot*(0.35+0.65*near);
        float size=(1.0+0.55*h2)*(0.8+0.2*sin(uTime*(6.0+h*5.0)+h*40.0))*uOn*(1.0+vHot*0.85);
        vec4 v=modelViewMatrix*vec4(way*r*(1.0+vHot*0.22)+vec3(0.,0.05,0.),1.); v.xy+=vec2(position.x*0.60,position.y+0.42)*size; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vS, vHot; uniform float uOn; void main(){ float y=vQ.y, n=texture2D(uNoise, vec2(vQ.x*0.35+vS*7.0, y*0.30-uTime*0.75+vS)).r-0.5, m=texture2D(uNoise, vec2(vQ.x*0.9-vS*3.0, y*0.6-uTime*1.3)).g-0.5;
        float x=(vQ.x-0.5+(n*0.55+m*0.25)*y)*2.0, w=0.62*pow(max(0.0,1.0-y),0.75)*smoothstep(0.0,0.16,y)+0.02, d=1.0-abs(x)/w;
        float body=smoothstep(0.0,0.55,d+m*0.5)*smoothstep(1.0,0.55,y), core=smoothstep(0.45,1.0,d)*smoothstep(0.7,0.05,y);
        gl_FragColor=vec4((mix(vec3(1.0,0.17,0.015),vec3(0.85,0.04,0.003),y)*body*0.80+vec3(1.0,0.42,0.09)*core*0.60+vec3(1.0,0.55,0.20)*body*vHot*1.1)*min(1.0,uOn*1.5)*softDepth(0.12),1.0); }`, uniforms));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), additive(pipe,
      /* glsl */ `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.14,position.z,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uOn; uniform vec4 uHit; void main(){ float r=length(vP), a=atan(vP.y,vP.x)/6.28318; if(r>3.0) discard;
        float n=texture2D(uNoise, vec2(a*3.0+uTime*0.10, r*0.4-uTime*0.3)).r, R=1.24*(0.6+0.4*uOn), ring=exp(-pow((r-R)/(0.05+0.10*n),2.0)), bed=exp(-pow((r-R)/0.55,2.0));
        float hot=exp(-uHit.z*5.0)*uHit.w;
        gl_FragColor=vec4((vec3(1.0,0.42,0.09)*ring*(0.6+n)+vec3(1.0,0.14,0.012)*bed*(0.3+0.55*n)*(1.0+hot*2.0))*uOn*softDepth(0.14),1.0); }`, uniforms));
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

  begin() { this.extra = this.forms.has('carry') ? FORM.carry.seconds : 0; this.caught = 0; this.due = null; }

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
    combat.fx.nova(pos.clone(), reach);
    combat.fx.embers(pos.clone().setY(pos.y + 0.9), first ? 40 : 16, { spread: 0.9, speed: 2.4, size: 1.2, light: 1.7 });
    sounds.play('hit.metal', { at: pos, pitch: -4, gain: 2 });
    sounds.play('puzzle.lantern', { at: pos, pitch: first ? 5 : 9 });
    if (first) combat.linger(0.3); // a moment to see that it worked
    if (forms.has('mend') && this.caught <= FORM.mend.most) hero.health.heal(hero.health.max * FORM.mend.share);
    for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, pos, reach)) this.cut(f, { ...ANSWER, damage, power: first ? ANSWER.power : 1.2 });
  }

  update(dt: number) {
    const { hero, on } = this, goal = this.up ? 1 : 0;
    this.clock += dt;
    this.hit.value.z += dt;
    if (this.due && this.clock - this.answered >= GUARD.apart) { const blow = this.due; this.due = null; if (!hero.down) this.answer(blow); }
    on.value = goal > on.value ? Math.min(1, on.value + dt * 9) : Math.max(0, on.value - dt * 5);
    this.group.visible = on.value > 0;
    this.group.position.set(hero.pos.x, floorAt(hero.pos.x, hero.pos.z), hero.pos.z);
  }

  clear() { this.extra = 0; this.due = null; this.on.value = 0; this.group.visible = false; }
}
