import * as THREE from 'three';
import type { Fighter } from '../game/combat';
import type { Pipeline } from '../render/pipeline';
import { painted } from '../world/fx';
import type { Hero } from './hero';
import { TONE } from './tones';

/** What the Heart holds ready right now. A sign shows for exactly as long. */
export interface HeartSigns { rhythm: boolean; momentum: boolean; overflow: boolean; rooted: boolean; thick: readonly Fighter[] }

/** Drawings of each sign, in the order of their numbers in the shader. */
const BLADE = 7, WISP = 4, SHOULDERS = 7, ROOTS = 1, FOES = 4, MOTES = 4, PARTS = BLADE + WISP + SHOULDERS + ROOTS + FOES * MOTES;

/**
 * The quiet signs of the Heart: small fires that say "this is ready" for as long as it is. Each has a place of its own on the hero, so two can burn at once:
 * momentum on the blade, rhythm circling the waist, overflow above the shoulders, rooted at the feet, in the thick between him and those close by.
 * All of them are one draw call, and none while nothing is ready.
 */
export class HeartFx {
  readonly mesh: THREE.Mesh;
  private u = {
    uFeet: { value: new THREE.Vector3() }, uBase: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() },
    uOn: { value: new THREE.Vector4() }, // momentum, rhythm, overflow, rooted: 0 gone, 1 full
    uFoe: { value: Array.from({ length: FOES }, () => new THREE.Vector4()) }, // where each stands, and how strongly it feeds him
  };
  private fed: (Fighter | null)[] = Array(FOES).fill(null);

  constructor(pipe: Pipeline, private hero: Hero) {
    const q = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = q.index; geo.setAttribute('position', q.getAttribute('position')); geo.instanceCount = PARTS;
    this.mesh = new THREE.Mesh(geo, painted(pipe, /* glsl */ `
      uniform vec3 uFeet, uBase, uTip; uniform vec4 uOn, uFoe[${FOES}]; uniform float uTime; varying vec2 vQ; varying float vK, vS; flat varying int vPart;
      void main(){
        int n=gl_InstanceID; vQ=position.xy*2.0; vPart=0; vS=fract(float(n)*0.618); vec3 p=vec3(0.0); float s=0.0, k=0.0, lift=0.36;
        if(n<${BLADE}){ // licks along the edge, taller toward the point
          float i=(float(n)+0.5)/${BLADE}.0; k=uOn.x; p=mix(uBase,uTip,i); s=(0.55+0.50*i)*(0.85+0.15*sin(uTime*11.0+vS*40.0));
        } else if((n-=${BLADE})<${WISP}){ // one small flame on its round, and what it leaves behind
          float i=float(n), a=uTime*2.6-i*0.30; k=uOn.y*(1.0-0.22*i); p=uFeet+vec3(cos(a)*0.78, 0.95+0.10*sin(uTime*2.1-i*0.2), sin(a)*0.78); s=n==0?0.95:0.62-0.11*i;
        } else if((n-=${WISP})<${SHOULDERS}){ // tongues that leave the shoulders and rise past the hood
          float i=float(n), l=fract(uTime*0.75+vS), a=i*2.4; k=uOn.z*smoothstep(0.0,0.18,l)*smoothstep(1.0,0.45,l); p=uFeet+vec3(cos(a)*(0.50-0.18*l), 1.15+l*1.1, sin(a)*(0.50-0.18*l)); s=0.92-0.42*l;
        } else if((n-=${SHOULDERS})<${ROOTS}){ k=uOn.w; vPart=1; vK=k; gl_Position=projectionMatrix*viewMatrix*vec4(uFeet+vec3(vQ.x,0.0,vQ.y)*1.75*(0.6+0.4*k)+vec3(0.0,0.07,0.0),1.0); if(k<=0.0) gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        else { n-=${ROOTS}; int f=n/${MOTES}; float i=float(n-f*${MOTES}), l=fract(uTime*0.62+i/${MOTES}.0+float(f)*0.13); vec4 F=uFoe[f]; vec3 to=uFeet+vec3(0.0,1.0,0.0), side=normalize(vec3(to.z-F.z,0.0,F.x-to.x)+1e-4);
          k=F.w*smoothstep(0.0,0.2,l)*smoothstep(1.0,0.85,l); vec3 way=mat3(viewMatrix)*(to-F.xyz); vec2 u=normalize(way.xy+1e-4); p=mix(F.xyz,to,l*l*(1.6-0.6*l))+side*sin(l*3.14159)*0.45*(mod(i,2.0)*2.0-1.0); s=0.23+0.10*l; vPart=2; vK=k; vec4 v=viewMatrix*vec4(p,1.0); v.xyz+=normalize(-v.xyz)*0.25; v.xy+=(u*position.x*(1.6+1.8*l)+vec2(-u.y,u.x)*position.y*0.62)*s; gl_Position=k<=0.0?vec4(2.0,2.0,2.0,1.0):projectionMatrix*v; return; } // drops of fire, drawn out along their way
        vK=k; vec4 v=viewMatrix*vec4(p,1.0); v.xyz+=normalize(-v.xyz)*0.25; v.xy+=vec2(position.x*0.72,position.y+lift)*s*(0.5+0.5*k);
        gl_Position = k<=0.0 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*v;
      }`, /* glsl */ `
      varying vec2 vQ; varying float vK, vS; flat varying int vPart;
      const vec3 FIRE=vec3(${TONE.fire.toArray()});
      void main(){
        float r=length(vQ);
        if(vPart==0){ vec2 uv=vQ*0.5+0.5; vec3 d=tongue(uTime*(1.3+0.4*vS)+vS*9.0, vS>0.5?uv:vec2(1.0-uv.x,uv.y)); float o=smoothstep(0.55-0.5*vK,0.8-0.5*vK,d.g);
          gl_FragColor=vec4(burn(d.r*0.98,FIRE)*(0.75+0.5*d.b),0.85)*o*softDepth(0.06); return; }
        if(vPart==1){ // roots of light: seven that wind outward and thin away
          float bend=0.22*sin(r*7.0+0.7)+0.12*sin(r*17.0), a=atan(vQ.y,vQ.x)/6.28318*9.0+bend, id=mod(floor(a)+9.0,9.0), h=fract(sin(id*12.9+1.7)*43.7), far=0.50+0.50*h, x=fract(a)-0.5+0.22*(h-0.5);
          float fork=0.34*smoothstep(0.42,1.0,r), off=min(abs(x+fork*step(0.4,h)),abs(x-fork))*0.698*r, w=0.050*max(0.0,1.0-0.75*r/far)+0.006, d=off/w; // off: how far from the middle of the nearest root
          float root=smoothstep(1.0,0.55,d)*smoothstep(0.12,0.22,r)*smoothstep(far,far-0.25,r), glow=exp(-d*0.55)*smoothstep(0.10,0.25,r)*smoothstep(far+0.05,far-0.35,r), beat=0.5+0.5*sin(uTime*2.4-r*6.0), heat=(1.0-0.6*r/far)*(0.8+0.2*beat);
          gl_FragColor=(vec4(burn((0.36+0.40*smoothstep(0.7,0.0,d))*heat+0.08,FIRE),0.75)*root+vec4(FIRE*0.22*glow*heat,0.0))*vK*softDepth(0.08); return; }
        float head=length(vec2((vQ.x-0.45)*(vQ.x>0.45?1.8:0.70),vQ.y*(1.0+0.9*smoothstep(0.45,-1.0,vQ.x)))), o=smoothstep(1.0,0.55,head); gl_FragColor=vec4(burn(0.28+0.62*smoothstep(0.75,0.0,head),FIRE),0.8)*o*vK*softDepth(0.06);
      }`, this.u));
    this.mesh.name = 'heart signs';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }

  /** `signs` null puts everything out softly. */
  update(dt: number, signs: HeartSigns | null) {
    const { hero, u, fed } = this, on = u.uOn.value;
    const ease = (now: number, want: boolean | undefined) => want ? Math.min(1, now + dt * 5) : Math.max(0, now - dt * 6);
    on.set(ease(on.x, signs?.momentum), ease(on.y, signs?.rhythm), ease(on.z, signs?.overflow), ease(on.w, signs?.rooted));
    const near = signs?.thick ?? [];
    let any = on.x + on.y + on.z + on.w;
    fed.forEach((f, i) => { // each keeps its place, so no stream jumps from one to another
      const w = u.uFoe.value[i];
      if (w.w <= 0) fed[i] = f = near.find((o) => !fed.includes(o)) ?? null;
      if (f) w.set(f.pos.x, f.pos.y + f.height * 0.5, f.pos.z, ease(w.w, near.includes(f)));
      any += w.w;
    });
    this.mesh.visible = any > 0;
    if (!any) return;
    u.uFeet.value.copy(hero.pos);
    hero.blade(u.uBase.value, u.uTip.value);
  }

  clear() { this.u.uOn.value.set(0, 0, 0, 0); for (const w of this.u.uFoe.value) w.w = 0; this.fed.fill(null); this.mesh.visible = false; }
}
