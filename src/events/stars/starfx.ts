import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { U } from '../../render/material';
import { additive } from '../../world/fx';
import { HOSTILE } from '../../world/telegraph';
import { rng } from '../../world/layout';

// Pictures of the storm. Every kind of thing is one draw call however many there are, and none of them is drawn on a quiet day.
// The hero's own falling star is a ball of gold fire. These are silver and opal, long and slanted, all from one side of the sky.

/** Where in the sky they come from, and how fast: up to the left and away from the camera, so each one crosses the picture. */
export const WAY = new THREE.Vector3(-0.52, 1, -0.30).normalize();
const SPEED = 31, LONG = 34, LINGERS = 1.7; // metres a second; metres of its path that are drawn; seconds its trail hangs in the air
const STARS = 48, LIGHTS = 32, DUST = 190;

/** Lands: hits the ground. High: burns out in the air. Deep: goes down into the mist below the cliffs. */
export const enum Fall { Lands, High, Deep }
export interface Star { at: THREE.Vector3; radius: number; lands: number; fall: Fall }
/** A piece of starlight on the ground. */
export interface Light { at: THREE.Vector3; size: number; /** 1 fresh, 0 gone. */ left: number; seed: number }

const row = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
/** Opal: pale green to violet, with silver between. Values stay low enough for the film curve to keep the colour. */
const OPAL = /* glsl */ `vec3 opal(float k){ k = fract(k)*3.0; vec3 a = vec3(0.28,0.95,0.80), b = vec3(0.62,0.72,1.0), c = vec3(0.66,0.36,1.0); return k < 1.0 ? mix(a,b,k) : k < 2.0 ? mix(b,c,k-1.0) : mix(c,a,k-2.0); }`;
/** Paint on the ground also covers grass and small stones standing in it. */
const OVER = /* glsl */ `float over(){ return clamp((viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.75)/0.35,0.0,1.0); }`;

/** Splinters of a star, leaning out from one foot. Flat faces, so each catches the light by itself. */
function splinters(): THREE.BufferGeometry {
  const at: number[] = [], flat: number[] = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), r = rng(77);
  const parts: [number, number, number, number][] = [[0, 0, 0.15, 0.62], [1.1, 0.42, 0.10, 0.40], [3.0, 0.50, 0.11, 0.34], [4.7, 0.36, 0.085, 0.46], [5.6, 0.75, 0.07, 0.24]]; // way it leans, how far, thickness, height
  for (const [turn, lean, wide, high] of parts) {
    const g = new THREE.CylinderGeometry(wide * 0.8, wide, high * 0.62, 5, 1, true).translate(0, high * 0.31, 0).toNonIndexed(), tip = new THREE.ConeGeometry(wide * 0.8, high * 0.38, 5, 1, true).translate(0, high * 0.81, 0).toNonIndexed();
    m.makeRotationFromEuler(new THREE.Euler(Math.cos(turn) * lean, r() * 6.283, -Math.sin(turn) * lean, 'XYZ')).setPosition(Math.sin(turn) * lean * 0.16, -0.04, Math.cos(turn) * lean * 0.16);
    for (const part of [g, tip]) {
      part.applyMatrix4(m); part.computeVertexNormals();
      const p = part.getAttribute('position'), n = part.getAttribute('normal');
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); at.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); flat.push(v.x, v.y, v.z); }
      part.dispose();
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(flat, 3));
  return out;
}

export class StarFx {
  readonly group = new THREE.Group();
  private at = row(STARS); private when = row(STARS); // place, radius; when it lands, seed, how it falls, unused
  private lightAt = row(LIGHTS); private lightK = row(LIGHTS); // place, size; left, seed
  private next = 0; private until = -99;
  private now = { value: 0 }; private strong = { value: 0 }; private soft = { value: 1 };
  private falls: THREE.Mesh[] = []; private lights: THREE.Mesh[] = []; private dust: THREE.Mesh;

  constructor(pipe: Pipeline) {
    this.when.array.fill(-99);
    const quad = new THREE.PlaneGeometry(1, 1), own = { uNow: this.now, uStrong: this.strong, uSoft: this.soft };
    const mesh = (base: THREE.BufferGeometry, n: number, rows: Record<string, THREE.InstancedBufferAttribute>, order: number, vert: string, frag: string, extra: Record<string, THREE.IUniform> = {}) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [k, a] of Object.entries({ ...base.attributes, ...rows })) g.setAttribute(k, a as THREE.BufferAttribute);
      g.instanceCount = n;
      const m = new THREE.Mesh(g, additive(pipe, `uniform float uTime, uNow, uStrong; ${vert}`, `uniform float uNow, uStrong, uSoft; ${OPAL} ${OVER} ${frag}`, { ...own, ...extra }));
      m.frustumCulled = false; m.renderOrder = order;
      this.group.add(m);
      return m;
    };
    const star = { aAt: this.at, aWhen: this.when }, light = { aAt: this.lightAt, aK: this.lightK };

    // the fall. The whole path is one ribbon that stands still: each point of it lights up as the star passes, then breaks into glitter that hangs and sinks
    this.falls.push(mesh(quad, STARS, star, 4, /* glsl */ `attribute vec4 aAt, aWhen; varying vec2 vQ; varying float vTo; flat varying vec4 vK;
      void main(){ float t=uNow-aWhen.x, on=step(${(-LONG / SPEED).toFixed(3)},t)*step(t,${LINGERS.toFixed(2)}); vK=vec4(aWhen.y,aWhen.z,aAt.w,t); vTo=-t*${SPEED.toFixed(1)}; // metres still to go
        vec3 way=vec3(${WAY.toArray().map((n) => n.toFixed(4)).join(',')}); float y=(position.y+0.5)*${(LONG + 1).toFixed(1)}-1.0, wide=(aWhen.z<0.5?1.0:0.72)*(1.0+0.22*max(0.0,aAt.w-1.5));
        vec4 a=viewMatrix*vec4(aAt.xyz+vec3(0.,0.2,0.)+way*y,1.), b=viewMatrix*vec4(way,0.); vec2 d=normalize(b.xy); vQ=vec2(position.x*2.2,y); a.xy+=vec2(-d.y,d.x)*vQ.x*wide*on; gl_Position=projectionMatrix*a; if(on<0.5) gl_Position=vec4(2.,2.,2.,1.); }`,
      /* glsl */ `varying vec2 vQ; varying float vTo; flat varying vec4 vK;
      void main(){ float x=vQ.x, y=vQ.y, seed=vK.x, to=max(vTo,0.0), behind=y-to, age=behind/${SPEED.toFixed(1)}+max(0.0,-vTo)/${SPEED.toFixed(1)};
        if(behind<-0.9) discard;
        float high=vK.y>0.5&&vK.y<1.5?1.0:0.0, dies=mix(1.0,smoothstep(0.0,9.0,y),high), born=smoothstep(${LONG.toFixed(1)},${(LONG - 9).toFixed(1)},y);
        float run=max(age,0.0), n=texture2D(uNoise, vec2(x*0.22+seed*7.0,y*0.035+uNow*0.05)).r, m=texture2D(uNoise, vec2(x*0.5-seed*3.0,y*0.09)).g;
        float bend=(n-0.5)*run*1.1, w=0.05+0.12*smoothstep(0.0,0.5,run)+0.08*run; // the trail widens and wavers as it ages
        float core=exp(-pow(x/0.07,2.0))*exp(-run*12.0), veil=exp(-pow((x+bend)/w,2.0))*exp(-run*2.3)*(0.35+1.1*m);
        // glitter: a grid of specks, each with its own moment, drifting down
        vec2 g=vec2(x*5.0+bend*3.0,y*3.2+run*2.2), c=floor(g), f=fract(g)-0.5; vec2 h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)))+seed*40.0)*43758.5453);
        float speck=smoothstep(0.24,0.0,length(f-(h-0.5)*0.5))*step(0.66,h.x)*(0.5+0.5*sin(uNow*(9.0+h.y*9.0)+h.x*40.0))*exp(-run*1.5)*smoothstep(0.02,0.12,run)*exp(-pow((x+bend)/(w*2.2+0.05),2.0));
        float d=length(vec2(x,behind*0.8)), alive=1.0-smoothstep(-0.2,1.6,-vTo), head=(exp(-d*d*24.0)*3.4+exp(-d*3.4)*0.8*smoothstep(1.1,0.4,d))*alive*step(0.0,y+0.6);
        float ahead=smoothstep(-0.12,0.05,behind);
        vec3 col=vec3(0.92,0.97,1.06)*core*2.3*ahead+opal(0.10+seed*0.5+run*0.75+y*0.008)*(veil*1.5*ahead+speck*3.2)+vec3(0.86,0.96,1.05)*head;
        gl_FragColor=vec4(col*dies*born*smoothstep(1.1,0.8,abs(x))*(vK.y>0.5?0.62:1.0)*softDepth(0.35),1.0); }`));

    // where it meets the ground: rings of light like a drop in still water, long soft rays, and frost-fine cracks that cool. In the deep only a glow spreading in the mist
    this.falls.push(mesh(quad, STARS, star, 1, /* glsl */ `attribute vec4 aAt, aWhen; varying vec2 vQ; flat varying vec4 vK;
      void main(){ float t=uNow-aWhen.x, deep=step(1.5,aWhen.z), on=step(0.0,t)*step(t,2.6)*(1.0-step(0.5,aWhen.z)*(1.0-deep)); vK=vec4(aWhen.y,deep,aAt.w,t); vQ=position.xy*2.0;
        vec3 p=aAt.xyz+vec3(vQ.x,0.,vQ.y)*mix(aAt.w*1.7,7.0,deep)+vec3(0.,0.17,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(on<0.5) gl_Position=vec4(2.,2.,2.,1.); }`,
      /* glsl */ `varying vec2 vQ; flat varying vec4 vK;
      void main(){ float t=vK.w, r=length(vQ)*1.7, a=atan(vQ.y,vQ.x)/6.28318; vec3 col;
        if(vK.y>0.5){ float q=length(vQ), k=exp(-t*1.5)*smoothstep(0.0,0.25,t); col=opal(vK.x)*exp(-q*q*(5.0-1.3*t))*smoothstep(1.0,0.6,q)*k*0.5; }
        else { if(r>1.68) discard; float n=texture2D(uNoise, vQ*0.9+vK.x).r, m=texture2D(uNoise, vQ*2.1-vK.x).g, k=min(1.0,t/0.75), fall=1.0-k;
          float R=1.55*(1.0-pow(fall,3.0)), R2=1.25*(1.0-pow(1.0-min(1.0,max(0.0,t-0.16)/0.9),3.0));
          float ring=exp(-pow((r-R)/(0.03+0.10*k),2.0))*fall*fall+0.5*exp(-pow((r-R2)/(0.03+0.07*k),2.0))*pow(1.0-min(1.0,t/1.05),2.0);
          float ray=pow(texture2D(uNoise, vec2(a*6.0+vK.x,0.61)).r,2.6)*smoothstep(R+0.1,R*0.3,r)*smoothstep(0.03,0.35,r)*fall*fall*3.6;
          float cool=exp(-t*1.25)*smoothstep(2.6,1.7,t), vein=smoothstep(0.045,0.0,abs(n*0.6+m*0.4-0.5))*smoothstep(1.05,0.15,r), bed=exp(-r*r*2.6);
          col=(vec3(0.80,0.95,1.05)*ring*1.35+opal(vK.x+a*0.5)*ray)*uSoft+opal(vK.x*0.7+r*0.35)*(vein*cool*2.0+bed*cool*0.28)+vec3(0.85,0.95,1.05)*exp(-r*r*10.0)*pow(fall,4.0)*(vK.z>3.0?0.7:1.5)*uSoft; }
        gl_FragColor=vec4(col*(vK.y>0.5?softDepth(3.0):over()),1.0); }`));

    // the same warning, seen through a tree crown or a roof that hides the ground: nothing falls unannounced
    this.falls.push(mesh(quad, STARS, star, 7, /* glsl */ `attribute vec4 aAt, aWhen; uniform float uWarn[2]; varying vec2 vQ; varying float vC;
      void main(){ float w=aAt.w>3.0?uWarn[1]:uWarn[0], c=1.0+(uNow-aWhen.x)/w, on=step(0.0,c)*step(c,1.0)*(1.0-step(0.5,aWhen.z)); vC=c; vQ=position.xy*2.1;
        gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.,vQ.y)*aAt.w+vec3(0.,0.1,0.),1.); if(on<0.5) gl_Position=vec4(2.,2.,2.,1.); }`,
      /* glsl */ `uniform vec3 uColor; varying vec2 vQ; varying float vC;
      void main(){ float r=length(vQ), hid=smoothstep(0.9,1.5,viewZ(gl_FragCoord.z)-viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)); if(hid<=0.0||r>1.02) discard;
        float px=fwidth(r)+0.004, line=smoothstep(0.045+px,0.02,abs(r-0.97)), fill=smoothstep(px,-px,r-vC);
        gl_FragColor=vec4(uColor*(line*1.7+fill*0.30)*hid*smoothstep(0.0,0.1,vC),1.0); }`, { uColor: { value: HOSTILE }, uWarn: this.warns }));

    // starlight on the ground: its splinters
    this.lights.push(mesh(splinters(), LIGHTS, light, 2, /* glsl */ `attribute vec4 aAt, aK; varying vec3 vN, vV, vP; varying float vS, vOn;
      void main(){ float turn=aK.y*6.283+uNow*0.12, c=cos(turn), s=sin(turn), k=aAt.w*(0.45+0.55*smoothstep(0.0,0.35,aK.x)); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=R*position*k*2.1;
        vN=(viewMatrix*vec4(R*normal,0.)).xyz; vP=position; vS=aK.y; vOn=smoothstep(0.0,0.10,aK.x); vec4 v=viewMatrix*vec4(aAt.xyz+p,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec3 vN, vV, vP; varying float vS, vOn;
      void main(){ vec3 n=normalize(vN), e=normalize(-vV); float face=dot(n,e); if(face<=0.0) discard; float rim=pow(1.0-face,2.5), lit=0.35+0.65*max(0.0,dot(n,normalize(vec3(-0.45,0.75,0.5)))), up=clamp(vP.y/0.6,0.0,1.0);
        vec3 c=opal(vS+n.x*0.22+n.y*0.15)*(0.18+0.72*lit*lit)*(1.15-0.35*up)+vec3(0.80,0.96,1.05)*(rim*0.55+pow(lit,9.0)*0.8);
        float k=vOn*softDepth(0.04); gl_FragColor=vec4(c*k,0.86*k); }`));
    (this.lights[0].material as THREE.ShaderMaterial).blendDst = THREE.OneMinusSrcAlphaFactor;
    // the pool it casts, and a breath of light that stands over it as tall as it has time left
    this.lights.push(mesh(quad, LIGHTS, light, 1, /* glsl */ `attribute vec4 aAt, aK; varying vec2 vQ; varying vec2 vK;
      void main(){ vQ=position.xy*2.0; vK=aK.xy; gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.,vQ.y)*aAt.w*2.0+vec3(0.,0.14,0.),1.); }`,
      /* glsl */ `varying vec2 vQ; varying vec2 vK;
      void main(){ float r=length(vQ); if(r>1.0) discard; float n=texture2D(uNoise, vQ*0.5+vec2(uNow*0.03,vK.y)).r, w=fract(uNow*0.45+vK.y);
        gl_FragColor=vec4((opal(vK.y+r*0.3)*(exp(-r*r*4.0)*0.30+exp(-pow((r-w)/0.05,2.0))*(1.0-w)*(1.0-w)*0.35)*(0.6+0.8*n))*smoothstep(1.0,0.7,r)*smoothstep(0.0,0.2,vK.x)*over(),1.0); }`));
    this.lights.push(mesh(quad, LIGHTS, light, 3, /* glsl */ `attribute vec4 aAt, aK; varying vec2 vQ; varying vec2 vK;
      void main(){ vQ=vec2(position.x*2.0,position.y+0.5); vK=aK.xy; vec4 v=viewMatrix*vec4(aAt.xyz+vec3(0.,vQ.y*3.4*(0.25+0.75*aK.x)*aAt.w,0.),1.); v.x+=vQ.x*0.62*aAt.w; v.z+=0.25; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying vec2 vK;
      void main(){ float x=vQ.x, y=vQ.y, n=texture2D(uNoise, vec2(x*0.22+vK.y,y*0.3-uNow*0.22)).r, w=mix(0.30,0.10,y), beam=exp(-pow(x/w,2.0))*pow(1.0-y,1.4)*(0.3+1.0*n);
        vec2 g=vec2(x*3.0,y*7.0-uNow*0.9), c=floor(g), f=fract(g)-0.5; vec2 h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)))+vK.y*40.0)*43758.5453);
        float mote=smoothstep(0.20,0.0,length(f-(h-0.5)*0.6))*step(0.62,h.x)*(1.0-y)*smoothstep(0.0,0.1,y);
        gl_FragColor=vec4((opal(vK.y+y*0.5)*beam*0.55+vec3(0.8,0.97,1.0)*mote*1.1)*smoothstep(1.0,0.6,abs(x))*smoothstep(0.0,0.15,vK.x)*softDepth(0.2),1.0); }`));

    // stardust that sinks through the air for as long as the storm is here
    const r = rng(909), dust = new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: DUST * 4 }, () => r())), 4);
    this.dust = mesh(quad, DUST, { aR: dust }, 3, /* glsl */ `attribute vec4 aR; uniform vec3 uHero; varying vec2 vQ; varying vec2 vK;
      void main(){ vQ=position.xy*2.0; vec3 B=vec3(34.,11.,28.), p=aR.xyz*B+vec3(uNow*0.42,-uNow*(0.35+0.4*aR.w),uNow*0.22)+0.4*sin(uNow*0.5+aR.wxy*20.), o=vec3(uHero.x,-0.5,uHero.z)-B*vec3(0.5,0.,0.5); p=mod(p-o,B)+o;
        float on=step(aR.w,uStrong), glint=pow(0.5+0.5*sin(uNow*(1.2+2.0*aR.x)+aR.y*50.0),3.0); vK=vec2((0.25+glint)*on*smoothstep(uStrong,uStrong-0.12,aR.w-0.12),aR.z); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(0.05+0.09*aR.x*aR.x)*(0.7+0.6*glint); gl_Position=projectionMatrix*v; if(on<0.5) gl_Position=vec4(2.,2.,2.,1.); }`,
      /* glsl */ `varying vec2 vQ; varying vec2 vK;
      void main(){ float r=length(vQ), cross_=exp(-abs(vQ.x)*14.0)*exp(-abs(vQ.y)*2.5)+exp(-abs(vQ.y)*14.0)*exp(-abs(vQ.x)*2.5); if(r>1.0) discard;
        gl_FragColor=vec4((opal(vK.y)*exp(-r*r*7.0)*0.8+vec3(0.85,0.97,1.0)*cross_*0.7)*vK.x*smoothstep(1.0,0.6,r)*softDepth(0.2),1.0); }`, { uHero: U.uHero });
    this.clear();
  }

  /** Seconds a small and a great star are announced, for the warnings seen through trees. */
  private warns = { value: [1, 1] };
  announce(small: number, great: number) { this.warns.value = [small, great]; }

  add(s: Star) {
    const i = this.next;
    this.next = (i + 1) % STARS;
    this.at.setXYZW(i, s.at.x, s.at.y, s.at.z, s.radius);
    this.when.setXYZW(i, s.lands, (i * 0.618034 + 0.13) % 1, s.fall, 0);
    this.at.needsUpdate = this.when.needsUpdate = true;
    this.until = Math.max(this.until, s.lands + 2.7);
  }

  /** `now` is the storm's own clock, `strong` 0 to 1 how much of it is here, `calm` the setting for fewer flashes. */
  update(now: number, strong: number, lights: readonly Light[], calm: boolean) {
    this.now.value = now; this.strong.value = strong; this.soft.value = calm ? 0.35 : 1;
    const n = Math.min(LIGHTS, lights.length);
    for (let i = 0; i < n; i++) { const { at, size, left, seed } = lights[i]; this.lightAt.setXYZW(i, at.x, at.y, at.z, size); this.lightK.setXYZW(i, left, seed, 0, 0); }
    if (n) this.lightAt.needsUpdate = this.lightK.needsUpdate = true;
    for (const m of this.lights) { m.visible = n > 0; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n; }
    for (const m of this.falls) m.visible = now < this.until;
    this.dust.visible = strong > 0;
    this.group.visible = true;
  }

  /** Everything gone, at once. */
  clear() { this.when.array.fill(-99); this.when.needsUpdate = true; this.until = -99; this.group.visible = false; }
}
