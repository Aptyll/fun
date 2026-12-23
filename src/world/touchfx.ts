import * as THREE from 'three';
import type { Fighter } from '../game/combat';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from './combatfx';
import { painted } from './fx';

export type TouchKind = 'alight' | 'held' | 'marked';
const KINDS: TouchKind[] = ['alight', 'held', 'marked'];
/** Enemies that can show one at once, and drawings for each. */
const MOST = 40, PARTS = 6;
const FIRE = new THREE.Color(1.0, 0.25, 0.03), GOLD = new THREE.Color(1.0, 0.36, 0.055), PALE = new THREE.Color(1.0, 0.50, 0.17);

interface Shown { kind: TouchKind; since: number; until: number }

/**
 * What an ability has left on an enemy, and what another ability makes of it. The three are told apart by outline alone: flames that rise from the
 * shoulders, ropes wound around the body, a star that hangs over the head. All of them together are one draw call.
 */
export class TouchFx {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private at = row(); private body = row(); // feet and kind; radius, height, seconds since it came, seconds left
  private shown = new Map<Fighter, Shown>();
  private time = 0;
  private crowd = { at: -9, n: 0 }; // follow-ups of this instant

  constructor(pipe: Pipeline, private fx: CombatFx) {
    const q = new THREE.PlaneGeometry(1, 1), { geo } = this;
    geo.index = q.index;
    geo.setAttribute('position', q.getAttribute('position')); geo.setAttribute('aAt', this.at); geo.setAttribute('aBody', this.body);
    this.mesh = new THREE.Mesh(geo, painted(pipe, /* glsl */ `
      attribute vec4 aAt, aBody; uniform float uTime; varying vec2 vQ; varying float vK, vS; flat varying int vPart;
      void main(){
        int kind=int(aAt.w+0.5), p=gl_InstanceID % ${PARTS}; float i=float(p), R=aBody.x, H=aBody.y, pop=1.0+0.7*exp(-aBody.z*14.0), k=smoothstep(0.0,0.10,aBody.z)*smoothstep(0.0,0.45,aBody.w); // it dies down before it ends
        vQ=position.xy*2.0; vK=k; vS=fract(i*0.618+aAt.x*0.13); vPart=-1; vec4 v=vec4(0.0);
        if(kind==0){ // flames around the shoulders, tallest behind
          float a=i/6.0*6.28318+0.4, s=(0.52+0.36*H)*(0.75+0.45*fract(i*0.381))*(0.9+0.1*sin(uTime*(8.0+i)+i*9.0))*pop*(0.4+0.6*k);
          v=viewMatrix*vec4(aAt.xyz+vec3(cos(a)*R*0.75, H*(0.52+0.22*fract(i*0.73)), sin(a)*R*0.75),1.0); v.xyz+=normalize(-v.xyz)*(0.25+R*0.8); v.xy+=vec2(position.x*0.86,position.y+0.36)*s; vPart=0;
        } else if(kind==1){
          if(p<3){ // ropes of light wound around the body, each leaning its own way
            float s=(R+0.20+0.05*i)*pop, lean=p==0?0.34:p==1?-0.34:0.0, c=cos(i*2.1+aAt.x), n=sin(i*2.1+aAt.x); v=viewMatrix*vec4(aAt.xyz+vec3(vQ.x*s, H*(p==2?0.30:0.52)+(vQ.x*c+vQ.y*n)*lean*H, vQ.y*s),1.0); vPart=1;
          }
        } else {
          float bob=0.05*sin(uTime*3.0+aAt.x);
          if(p==0){ v=viewMatrix*vec4(aAt.xyz+vec3(0.0,H+0.80+bob,0.0),1.0); v.xy+=position.xy*(0.95+0.06*sin(uTime*5.0))*pop; vPart=2; } // the star
          else if(p==1){ float s=(R+0.42)*pop; v=viewMatrix*vec4(aAt.xyz+vec3(vQ.x*s,0.10,vQ.y*s),1.0); vPart=3; } // its light on the ground
        }
        gl_Position = vPart<0 || k<=0.0 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*v;
      }`, /* glsl */ `
      varying vec2 vQ; varying float vK, vS; flat varying int vPart;
      const vec3 FIRE=vec3(${FIRE.toArray()}), GOLD=vec3(${GOLD.toArray()}), PALE=vec3(${PALE.toArray()});
      void main(){
        float r=length(vQ), a=atan(vQ.y,vQ.x)/6.28318;
        if(vPart==0){ vec2 uv=vQ*0.5+0.5; vec3 d=tongue(uTime*(1.2+0.4*vS)+vS*9.0, vS>0.5?uv:vec2(1.0-uv.x,uv.y)); float o=smoothstep(0.55-0.5*vK,0.8-0.5*vK,d.g);
          gl_FragColor=vec4(burn(d.r+0.06*o,FIRE)*(0.75+0.5*d.b),0.88)*o*softDepth(0.10); return; }
        if(vPart==1){ float n=texture2D(uNoise, vec2(a*4.0+uTime*0.25, 0.3+vS)).r, twist=0.5+0.5*sin(a*6.28318*14.0-uTime*5.0), w=0.075+0.03*n, d=abs(r-0.88)/w, o=smoothstep(1.0,0.72,d);
          gl_FragColor=vec4(burn(0.40+0.36*twist*(1.0-d)+0.12*n,GOLD),0.90)*o*vK*softDepth(0.06); return; }
        if(vPart==2){ // four broad points, firm edges, dark rim, so it stands off bright sand and snow
          vec2 q=abs(vQ)*1.12; float s=pow(q.x,0.62)+pow(q.y,0.62), in_=smoothstep(1.0,0.93,s), core=smoothstep(0.92,0.35,s), rim=smoothstep(1.13,1.0,s);
          gl_FragColor=(vec4(burn(0.50+0.42*core,PALE),1.0)*in_+vec4(vec3(0.10,0.03,0.02),0.8)*rim*(1.0-in_)+vec4(GOLD*0.35*exp(-r*r*4.0)*(1.0-r*0.7),0.0)*step(r,1.0))*vK*softDepth(0.15); return; }
        float d=(r-0.86)/0.06, tick=step(0.30,fract(a*4.0+0.35+uTime*0.12)); gl_FragColor=vec4(burn(0.55,GOLD),0.6)*exp(-d*d)*tick*vK*softDepth(0.10); // four arcs that turn
      }`));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }

  /** Shows a touch on an enemy for some seconds, in place of any other. The same one again lasts anew without starting over. `null` ends it. */
  touch(f: Fighter, kind: TouchKind | null, seconds = 4) {
    if (!kind) { this.shown.delete(f); return; }
    const was = this.shown.get(f), same = was?.kind === kind;
    this.shown.set(f, { kind, since: same ? was.since : this.time, until: this.time + seconds });
    if (same) return;
    const at = f.pos.clone().setY(f.pos.y + f.height * 0.6);
    this.fx.embers(at, 7, { spread: f.radius, speed: 1.4, size: 1.1, color: kind === 'alight' ? FIRE : GOLD });
  }

  /**
   * An ability answers the touch that lay on an enemy at (x, z). alight: fire leaps to everyone within `reach`. held: the ropes snap, and pieces fly the way
   * (dx, dz) the enemy is thrown. marked: the star falls into it and goes up as motes. Several at once grow simpler, so a crowd stays readable.
   */
  followup(kind: TouchKind, x: number, z: number, reach: number, dx = 0, dz = 1, floor = 0) {
    if (this.time - this.crowd.at > 0.12 || this.time < this.crowd.at) this.crowd = { at: this.time, n: 0 };
    const { fx } = this, few = this.crowd.n++ < 2, at = new THREE.Vector3(x, floor, z), mid = at.clone().setY(floor + 0.8);
    if (kind === 'alight') fx.eruption(at, reach, few, FIRE);
    else if (kind === 'held') fx.snap(mid, new THREE.Vector3(dx, 0, dz), few ? 16 : 7, GOLD, floor);
    else {
      fx.strand(at.clone().setY(floor + 3.4), at.clone().setY(floor + 0.3), 0.75, 0.3, PALE);
      if (few) fx.burst(mid, PALE, 0.7, floor);
      else { fx.embers(mid, 9, { spread: reach * 0.5, speed: 3.6, size: 1.5, color: PALE }); fx.ripple(at, reach + 0.7, GOLD); }
    }
  }

  update(time: number) {
    this.time = time;
    let n = 0;
    for (const [f, s] of this.shown) {
      if (time > s.until || time < s.since - 1 || f.health.dead) { this.shown.delete(f); continue; }
      if (n === MOST) continue;
      this.at.setXYZW(n, f.pos.x, f.pos.y, f.pos.z, KINDS.indexOf(s.kind));
      this.body.setXYZW(n++, f.radius, f.height, time - s.since, s.until - time);
    }
    this.mesh.visible = n > 0;
    if (!n) return;
    this.geo.instanceCount = n * PARTS;
    for (const a of [this.at, this.body]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }

  clear() { this.shown.clear(); this.mesh.visible = false; }
}
function row() { return new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4, false, PARTS).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; }
