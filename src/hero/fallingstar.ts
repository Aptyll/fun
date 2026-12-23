import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { painted } from '../world/fx';
import { edgeDist } from '../world/layout';
import { ATTACKS } from './attacks';
import { FORM } from './formplay';
import type { Forms } from './forms';
import type { AbilityFx } from './abilityfx';
import type { Hero } from './hero';
import { TONE } from './tones';

/** Seconds from the call until it lands, the furthest place it can be called to, and how far ahead it goes when nobody says where. */
export const STAR = { falls: 0.85, far: 11, ahead: 5 };

const MOST = 12;
/** Like softDepth, but paint on the ground also covers grass and small stones standing in it. */
const OVER = /* glsl */ `float over(){ return clamp((viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.75)/0.35,0.0,1.0); }`;

/** Draws every star: a golden mark where it will land, the fall itself, and the blow. Four draw calls however many there are, and none while the sky is quiet. */
class StarFx {
  readonly group = new THREE.Group();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); // place, radius
  private when = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage); // called, lands, own number, pulls
  private hue = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); // colour, how far the ability has grown
  private next = 0; private until = -99;

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), layer = (order: number, vert: string, frag: string) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aAt', this.at); g.setAttribute('aWhen', this.when); g.setAttribute('aHue', this.hue); g.instanceCount = MOST;
      const m = new THREE.Mesh(g, painted(pipe, `attribute vec4 aAt, aWhen, aHue; flat varying vec4 vHue; varying vec2 vQ; varying float vK, vS; uniform float uTime; ${vert.replace('void main(){', 'void main(){ vHue=aHue;')}`, `flat varying vec4 vHue; varying vec2 vQ; varying float vK, vS; const vec3 GOLD=vec3(1.0,0.36,0.055); ${OVER} ${frag}`));
      m.frustumCulled = false; m.renderOrder = order;
      this.group.add(m);
    };
    // the mark: an outline that shows where, and a ring closing in that shows when. Gold, because pink belongs to enemies
    layer(0, /* glsl */ `varying float vPull; void main(){ vQ=position.xy*2.2; vS=aWhen.z; vPull=aWhen.w; float k=(uTime-aWhen.x)/(aWhen.y-aWhen.x), on=step(0.0,k)*step(k,1.0); vK=k;
        gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.0,vQ.y)*aAt.w*on+vec3(0.,0.16,0.),1.); }`,
      /* glsl */ `varying float vPull; void main(){ float r=length(vQ), a=atan(vQ.y,vQ.x)/6.28318; if(r>1.1) discard;
        float show=smoothstep(0.0,0.14,vK), R=1.0-vK*vK*0.92;
        float line=smoothstep(0.028,0.0,abs(r-0.97))*(0.55+0.45*step(0.22,fract(a*12.0+uTime*0.25))), close=exp(-pow((r-R)/0.035,2.0));
        float swirl=texture2D(uNoise, vec2(a*2.0+log(r+0.06)*mix(0.12,0.9,vPull)+uTime*0.12, r*0.35+uTime*mix(0.35,1.1,vPull))).r;
        float drawn=smoothstep(0.52,0.85,swirl)*smoothstep(1.0,0.7,r)*(0.25+0.9*vPull), glow=exp(-r*r*mix(9.0,3.0,vK))*vK*vK;
        float a_=clamp(line+close*(0.4+0.6*vK)+drawn+glow*0.6,0.0,1.0), h=0.30+0.35*max(line,close)+0.30*drawn*swirl+0.35*glow; // always gold, whatever falls: a red one could be taken for a warning
        gl_FragColor=vec4(burn(h,GOLD),0.55)*a_*show*over(); }`);
    // the fall: a ribbon from the head back up the way it came, always turned to the camera. vQ is in metres, x across and y behind the head
    layer(3, /* glsl */ `void main(){ float k=clamp((uTime-(aWhen.y-0.42))/0.42,0.0,1.0), on=step(aWhen.y-0.42,uTime)*step(uTime,aWhen.y+0.10), size=(0.55+0.22*aAt.w)*(1.0+0.07*aHue.w); vS=aWhen.z;
        vec3 way=normalize(vec3(-0.46+0.18*(vS-0.5),1.0,-0.30)), head=aAt.xyz+way*(19.0*(1.0-k)+0.25); vK=1.0-smoothstep(aWhen.y,aWhen.y+0.10,uTime);
        vec4 h=viewMatrix*vec4(head,1.), b=viewMatrix*vec4(head+way,1.); vec2 d=normalize(b.xy-h.xy); float w=2.6, l=11.0, y=(position.y+0.5)*(l+1.6)-1.6;
        vQ=vec2(position.x*w,y); h.xy+=(d*y+vec2(-d.y,d.x)*vQ.x)*size*on; gl_Position=projectionMatrix*h; }`,
      /* glsl */ `void main(){ float y=vQ.y, x=vQ.x, up=max(y,0.0), t=up/11.0, n=texture2D(uNoise, vec2(x*0.30+vS*5.0, y*0.05+uTime*2.4)).r, m=texture2D(uNoise, vec2(x*0.8-vS*3.0, y*0.11+uTime*4.1)).g;
        float w=mix(0.40,0.07,sqrt(t)), wide=exp(-pow((x+(n-0.5)*0.5*t*2.0)/(w*1.9),2.0)), core=exp(-pow(x/(w*0.55),2.0))*exp(-t*3.2);
        float along=smoothstep(-0.35,0.05,y)*pow(1.0-t,1.7), d=length(vec2(x,y)), head=exp(-d*d*5.5)*2.6+exp(-d*2.6)*0.55*smoothstep(1.6,0.7,d);
        float body=wide*(0.35+1.1*smoothstep(0.3,0.8,n*0.6+m*0.5))*along, a=clamp(smoothstep(0.10,0.34,body)+core*along+smoothstep(0.12,0.4,head),0.0,1.0)*smoothstep(1.3,0.9,abs(x));
        float h=0.18+0.50*body*(1.0-0.5*t)+0.45*core*along+0.32*min(head,1.4); h=mix(h,floor(h*7.0+0.5)/7.0,0.4);
        gl_FragColor=(vec4(burn(h,vHue.rgb),0.75)*a+vec4(vHue.rgb*exp(-d*1.6)*0.45*smoothstep(1.3,0.6,abs(x)),0.0))*vK*softDepth(0.3); }`);
    // the blow on the ground: a shock ring, long rays, and cracks that cool slowly
    layer(1, /* glsl */ `void main(){ vQ=position.xy*2.0; vS=aWhen.z; float a=uTime-aWhen.y, on=step(0.0,a)*step(a,1.9); vK=a; float R=aAt.w*1.55*on;
        gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.0,vQ.y)*R+vec3(0.,0.18,0.),1.); }`,
      /* glsl */ `void main(){ float r=length(vQ)*1.55, a=atan(vQ.y,vQ.x)/6.28318, t=vK/0.6; if(r>1.55) discard; // r is 1 where the blow ends
        float n=texture2D(uNoise, vQ*0.75+vS).r, m=texture2D(uNoise, vQ*1.7-vS).g, fall=1.0-min(1.0,t);
        float R=1.42*(1.0-pow(fall,3.0)), ring=exp(-pow((r-R)/(0.035+0.09*t),2.0))*fall*fall;
        float ray=pow(texture2D(uNoise, vec2(a*5.0+vS,0.37)).r,2.4)*smoothstep(R+0.05,R*0.35,r)*smoothstep(0.04,0.3,r)*fall*fall*3.4;
        float cool=exp(-vK*2.1)*smoothstep(1.9,1.3,vK), crack=smoothstep(0.055,0.0,abs(n*0.6+m*0.4-0.48))*smoothstep(1.0,0.25,r), bed=smoothstep(0.75,0.0,r+(n-0.5)*0.6);
        float hot=exp(-r*r*7.0)*pow(fall,3.0), a_=clamp(ring*1.4+smoothstep(0.1,0.7,ray)+crack*cool*1.3+bed*cool*0.55+hot*1.5,0.0,1.0);
        float h=0.12+0.55*ring+0.40*min(ray,1.0)+0.55*crack*cool+0.18*bed*cool+0.60*hot;
        gl_FragColor=vec4(burn(h,vHue.rgb),0.60)*a_*over(); }`);
    // a pillar of light for an instant
    layer(2, /* glsl */ `void main(){ vQ=vec2(position.x*2.0,position.y+0.5); vS=aWhen.z; float a=uTime-aWhen.y, on=step(0.0,a)*step(a,0.5); vK=a/0.5;
        vec4 v=viewMatrix*vec4(aAt.xyz+vec3(0.,vQ.y*(3.2+aAt.w*1.5),0.),1.); v.x+=vQ.x*aAt.w*0.62*on; v.z+=0.3; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `void main(){ float n=texture2D(uNoise, vec2(vQ.x*0.5+vS, vQ.y*0.22-uTime*1.3)).r, w=mix(0.55,0.10,vK)*(1.0-0.55*vQ.y), x=vQ.x/w, fade=pow(1.0-vK,1.6)*pow(1.0-vQ.y,1.5)*smoothstep(0.0,0.04,vQ.y);
        float g=exp(-x*x)*(0.4+n), c_=exp(-x*x*7.0); gl_FragColor=vec4(burn(0.30+0.25*g+0.35*c_,vHue.rgb),0.5)*clamp(g+c_,0.0,1.0)*fade*softDepth(0.3); }`);
    this.group.visible = false;
  }

  /** Shows a star that lands at `lands`. */
  call(at: THREE.Vector3, radius: number, called: number, lands: number, pulls: boolean, tint: THREE.Color, grown: number) {
    const i = this.next;
    this.next = (i + 1) % MOST;
    this.at.setXYZW(i, at.x, at.y, at.z, radius);
    this.when.setXYZW(i, called, lands, (i * 0.618) % 1, +pulls);
    this.hue.setXYZW(i, tint.r, tint.g, tint.b, grown);
    this.at.needsUpdate = this.when.needsUpdate = this.hue.needsUpdate = true;
    this.until = Math.max(this.until, lands + 2);
  }

  update(t: number) { this.group.visible = t < this.until; }
  clear() { this.when.array.fill(-99); this.when.needsUpdate = true; this.until = -99; this.group.visible = false; }
}

interface Star { at: THREE.Vector3; radius: number; damage: number; lands: number; pull: number /* moment of the next tug, or never */ }

/** Falling star: a light called down from the sky to a place further off. It takes a moment to arrive, so it asks for a guess where enemies will be. */
export class FallingStar {
  readonly fx: StarFx;
  private live: Star[] = [];
  private clock = 0;

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private show: AbilityFx, private cut: (target: Fighter, damage: number, at: THREE.Vector3) => void) { this.fx = new StarFx(pipe); }

  private get tone() { return this.forms.has('shower') ? TONE.coal : this.forms.has('draw') ? TONE.gold : TONE.fire; }

  /** The nearest solid ground to where it was asked for, along the line to the hero. */
  private ground(x: number, z: number) {
    const { pos } = this.hero, dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz) || 1;
    let far = Math.min(d, STAR.far);
    while (far > 0.5 && edgeDist(pos.x + (dx / d) * far, pos.z + (dz / d) * far) < 0.4) far -= 0.5;
    const at = new THREE.Vector3(pos.x + (dx / d) * far, 0, pos.z + (dz / d) * far);
    return at.setY(floorAt(at.x, at.z));
  }

  call(x: number, z: number, t: number) {
    const { forms, hero } = this, A = ATTACKS.star!, wide = A.reach * hero.stats.now.reach, middle = this.ground(x, z);
    const add = (at: THREE.Vector3, radius: number, damage: number, wait: number, pulls: boolean) => {
      const lands = wait + STAR.falls;
      this.live.push({ at, radius, damage, lands: this.clock + lands, pull: pulls ? this.clock + 0.12 : Infinity });
      this.fx.call(at, radius, t + wait, t + lands, pulls, this.tone, forms.lit('call'));
      sounds.play('star.fall', { at, delay: wait, gain: forms.has('shower') ? -4 : 0 });
      if (pulls) sounds.play('star.draw', { at });
    };
    if (forms.has('shower')) {
      const { stars, over, spread, size, damage } = FORM.shower, turn = Math.random() * 6.283;
      for (let i = 0; i < stars; i++) { // the first where it was asked for, the others around it
        const a = turn + i * 2.4, r = i ? spread * Math.sqrt(0.35 + (0.65 * i) / stars) : 0;
        add(i ? this.ground(middle.x + Math.cos(a) * r, middle.z + Math.sin(a) * r) : middle, wide * size, A.damage * damage, (over * i) / (stars - 1), !i && forms.has('draw')); // with both forms the first one pulls them under the others
      }
    } else add(middle, wide, A.damage * (forms.has('draw') ? FORM.draw.damage : 1), 0, forms.has('draw'));
    sounds.play('star.call');
    return middle;
  }

  private land(s: Star) {
    const { combat, tone } = this, { fx } = combat, big = s.radius > 2.6, n = this.forms.lit('call');
    fx.spikes(s.at, s.radius * 1.05, big ? 7 : 4, tone);
    fx.stir(s.at, s.radius * 0.8, big ? 24 : 8);
    for (let i = 0; i < (big ? 6 + 2 * n : 3); i++) { const a = i * 2.4, d = s.radius * 0.6 * Math.sqrt((i + 0.5) / 12); fx.flame(new THREE.Vector3(s.at.x + Math.cos(a) * d, s.at.y + 0.03, s.at.z + Math.sin(a) * d), (big ? 1.5 : 1.0) * (1 - d * 0.15), 0.6 + 0.12 * i, { color: tone }); }
    if (big) this.show.crown('call', s.at, s.radius, tone);
    fx.embers(s.at.clone().setY(s.at.y + 0.3), big ? 60 : 22, { spread: s.radius * 0.4, speed: 3.2, size: 1.4, light: big ? 2.6 : 1.6, color: tone });
    fx.billow(s.at.clone(), s.radius * 1.2, big ? 14 : 5);
    fx.jolt(new THREE.Vector3(0, big ? -1.6 : -0.5, 0));
    sounds.play(big ? 'star.land' : 'star.small', { at: s.at });
    for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, s.at, s.radius)) this.cut(f, s.damage, s.at);
  }

  /** Tugs everyone near toward the middle. Heavy ones come less far, and whoever never moves stays. */
  private tug(s: Star) {
    const { range, tug } = FORM.draw;
    for (const f of this.combat.within('enemy', s.at, range)) {
      const d = Math.hypot(f.pos.x - s.at.x, f.pos.z - s.at.z);
      if (d > 0.7) this.combat.fx.strand(new THREE.Vector3(f.pos.x, f.pos.y + 0.7, f.pos.z), new THREE.Vector3(s.at.x, s.at.y + 0.4, s.at.z), 0.34, 0.26, TONE.gold); // a rope of light
      if (d > 0.7) this.combat.strike(f, { from: this.hero, origin: s.at, kind: 'star', echo: true, lingering: true, power: 0.3, damage: this.hero.stats.now.damage * tug, push: -Math.min(11, d * 3.6) });
    }
  }

  update(dt: number, t: number) {
    this.clock += dt;
    for (const s of this.live) {
      if (this.clock >= s.pull) { s.pull += 0.2; if (s.pull < s.lands) this.tug(s); else s.pull = Infinity; }
      if (this.clock >= s.lands) this.land(s);
    }
    this.live = this.live.filter((s) => this.clock < s.lands);
    this.fx.update(t);
  }

  clear() { this.live = []; this.fx.clear(); }
}
