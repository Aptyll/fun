import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { edgeDist } from '../world/layout';
import { ATTACKS } from './attacks';
import { FORM } from './formplay';
import type { Forms } from './forms';
import type { Hero } from './hero';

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
  private next = 0; private until = -99;

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), layer = (order: number, vert: string, frag: string) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aAt', this.at); g.setAttribute('aWhen', this.when); g.instanceCount = MOST;
      const m = new THREE.Mesh(g, additive(pipe, `attribute vec4 aAt, aWhen; varying vec2 vQ; varying float vK, vS; uniform float uTime; ${vert}`, `varying vec2 vQ; varying float vK, vS; ${OVER} ${frag}`));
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
        gl_FragColor=vec4((vec3(1.0,0.40,0.07)*(line*1.1+close*0.9*(0.4+0.6*vK))+vec3(1.0,0.26,0.04)*drawn+vec3(1.0,0.44,0.12)*glow*0.9)*show*over(),1.0); }`);
    // the fall: a ribbon from the head back up the way it came, always turned to the camera. vQ is in metres, x across and y behind the head
    layer(3, /* glsl */ `void main(){ float k=clamp((uTime-(aWhen.y-0.42))/0.42,0.0,1.0), on=step(aWhen.y-0.42,uTime)*step(uTime,aWhen.y+0.10), size=0.55+0.22*aAt.w; vS=aWhen.z;
        vec3 way=normalize(vec3(-0.46+0.18*(vS-0.5),1.0,-0.30)), head=aAt.xyz+way*(19.0*(1.0-k)+0.25); vK=1.0-smoothstep(aWhen.y,aWhen.y+0.10,uTime);
        vec4 h=viewMatrix*vec4(head,1.), b=viewMatrix*vec4(head+way,1.); vec2 d=normalize(b.xy-h.xy); float w=2.6, l=11.0, y=(position.y+0.5)*(l+1.6)-1.6;
        vQ=vec2(position.x*w,y); h.xy+=(d*y+vec2(-d.y,d.x)*vQ.x)*size*on; gl_Position=projectionMatrix*h; }`,
      /* glsl */ `void main(){ float y=vQ.y, x=vQ.x, up=max(y,0.0), t=up/11.0, n=texture2D(uNoise, vec2(x*0.30+vS*5.0, y*0.05+uTime*2.4)).r, m=texture2D(uNoise, vec2(x*0.8-vS*3.0, y*0.11+uTime*4.1)).g;
        float w=mix(0.40,0.07,sqrt(t)), wide=exp(-pow((x+(n-0.5)*0.5*t*2.0)/(w*1.9),2.0)), core=exp(-pow(x/(w*0.55),2.0))*exp(-t*3.2);
        float along=smoothstep(-0.35,0.05,y)*pow(1.0-t,1.7), d=length(vec2(x,y)), head=exp(-d*d*5.5)*2.6+exp(-d*2.6)*0.55*smoothstep(1.6,0.7,d);
        vec3 c=mix(vec3(1.0,0.36,0.07),vec3(0.95,0.08,0.01),min(1.0,t*2.2))*wide*(0.45+1.5*smoothstep(0.3,0.8,n*0.6+m*0.5))*along*1.35+vec3(1.0,0.72,0.36)*core*along*1.9+vec3(1.0,0.66,0.30)*head;
        gl_FragColor=vec4(c*vK*smoothstep(1.3,0.9,abs(x))*softDepth(0.3),1.0); }`);
    // the blow on the ground: a shock ring, long rays, and cracks that cool slowly
    layer(1, /* glsl */ `void main(){ vQ=position.xy*2.0; vS=aWhen.z; float a=uTime-aWhen.y, on=step(0.0,a)*step(a,1.9); vK=a; float R=aAt.w*1.55*on;
        gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.0,vQ.y)*R+vec3(0.,0.18,0.),1.); }`,
      /* glsl */ `void main(){ float r=length(vQ)*1.55, a=atan(vQ.y,vQ.x)/6.28318, t=vK/0.6; if(r>1.55) discard; // r is 1 where the blow ends
        float n=texture2D(uNoise, vQ*0.75+vS).r, m=texture2D(uNoise, vQ*1.7-vS).g, fall=1.0-min(1.0,t);
        float R=1.42*(1.0-pow(fall,3.0)), ring=exp(-pow((r-R)/(0.035+0.09*t),2.0))*fall*fall;
        float ray=pow(texture2D(uNoise, vec2(a*5.0+vS,0.37)).r,2.4)*smoothstep(R+0.05,R*0.35,r)*smoothstep(0.04,0.3,r)*fall*fall*3.4;
        float cool=exp(-vK*2.1)*smoothstep(1.9,1.3,vK), crack=smoothstep(0.055,0.0,abs(n*0.6+m*0.4-0.48))*smoothstep(1.0,0.25,r), bed=smoothstep(0.75,0.0,r+(n-0.5)*0.6);
        vec3 c=vec3(1.0,0.36,0.07)*(ring*2.0+ray)+mix(vec3(0.9,0.07,0.006),vec3(1.0,0.42,0.09),cool)*crack*cool*2.4+vec3(1.0,0.15,0.02)*bed*cool*1.1+vec3(1.0,0.70,0.36)*exp(-r*r*7.0)*pow(fall,3.0)*2.6;
        gl_FragColor=vec4(c*over(),1.0); }`);
    // a pillar of light for an instant
    layer(2, /* glsl */ `void main(){ vQ=vec2(position.x*2.0,position.y+0.5); vS=aWhen.z; float a=uTime-aWhen.y, on=step(0.0,a)*step(a,0.5); vK=a/0.5;
        vec4 v=viewMatrix*vec4(aAt.xyz+vec3(0.,vQ.y*(3.2+aAt.w*1.5),0.),1.); v.x+=vQ.x*aAt.w*0.62*on; v.z+=0.3; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `void main(){ float n=texture2D(uNoise, vec2(vQ.x*0.5+vS, vQ.y*0.22-uTime*1.3)).r, w=mix(0.55,0.10,vK)*(1.0-0.55*vQ.y), x=vQ.x/w, fade=pow(1.0-vK,1.6)*pow(1.0-vQ.y,1.5)*smoothstep(0.0,0.04,vQ.y);
        gl_FragColor=vec4((vec3(1.0,0.34,0.06)*exp(-x*x)*(0.4+n)*1.5+vec3(1.0,0.72,0.38)*exp(-x*x*7.0)*1.5)*fade*softDepth(0.3),1.0); }`);
    this.group.visible = false;
  }

  /** Shows a star that lands at `lands`. */
  call(at: THREE.Vector3, radius: number, called: number, lands: number, pulls: boolean) {
    const i = this.next;
    this.next = (i + 1) % MOST;
    this.at.setXYZW(i, at.x, at.y, at.z, radius);
    this.when.setXYZW(i, called, lands, (i * 0.618) % 1, +pulls);
    this.at.needsUpdate = this.when.needsUpdate = true;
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

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private cut: (target: Fighter, damage: number, at: THREE.Vector3) => void) { this.fx = new StarFx(pipe); }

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
      this.fx.call(at, radius, t + wait, t + lands, pulls);
    };
    if (forms.has('shower')) {
      const { stars, over, spread, size, damage } = FORM.shower, turn = Math.random() * 6.283;
      for (let i = 0; i < stars; i++) { // the first where it was asked for, the others around it
        const a = turn + i * 2.4, r = i ? spread * Math.sqrt(0.35 + (0.65 * i) / stars) : 0;
        add(i ? this.ground(middle.x + Math.cos(a) * r, middle.z + Math.sin(a) * r) : middle, wide * size, A.damage * damage, (over * i) / (stars - 1), !i && forms.has('draw')); // with both forms the first one pulls them under the others
      }
    } else add(middle, wide, A.damage * (forms.has('draw') ? FORM.draw.damage : 1), 0, forms.has('draw'));
    sounds.play('wave', { pitch: -5 });
    return middle;
  }

  private land(s: Star) {
    const { combat } = this, { fx } = combat, big = s.radius > 2.6;
    fx.embers(s.at.clone().setY(s.at.y + 0.3), big ? 60 : 22, { spread: s.radius * 0.4, speed: 3.2, size: 1.4, light: big ? 5 : 2.6 });
    fx.billow(s.at.clone(), s.radius * 1.2, big ? 14 : 5);
    fx.jolt(new THREE.Vector3(0, big ? -1.6 : -0.5, 0));
    sounds.play('slam', { at: s.at, pitch: big ? -4 : 1, gain: big ? 3 : -4 });
    if (big) sounds.play('break.arcane', { at: s.at, pitch: -7 });
    for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, s.at, s.radius)) this.cut(f, s.damage, s.at);
  }

  /** Tugs everyone near toward the middle. Heavy ones come less far, and whoever never moves stays. */
  private tug(s: Star) {
    const { range, tug } = FORM.draw;
    for (const f of this.combat.within('enemy', s.at, range)) {
      const d = Math.hypot(f.pos.x - s.at.x, f.pos.z - s.at.z);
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
