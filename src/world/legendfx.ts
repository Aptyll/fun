import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { painted } from './fx';

// Pictures for the powers of legendary gear. Everything is a flat card in one shared buffer, filled again each frame by
// src/loot/legends.ts, so all of it together is a single draw call, and none at all while nothing is happening.

export const enum Card { Sun, Pool, Ring, Swallow, Leaf, Line, Lamp, Shell }
const MOST = 240;

export interface CardLook {
  /** Swallow: where it flies to. Line: its other end. */ to?: THREE.Vector3;
  /** 0 to 1 and beyond. */ strength?: number;
  /** Sun: how hard it flares. Ring: 0 to 1 as it opens. Shell: how much of it is built. Leaf: 0 autumn red to 1 gold. */ part?: number;
  /** Tells cards of one kind apart. */ seed?: number;
  /** Leaf: how far it has turned. Swallow: wing beat. */ turn?: number;
}

export class LegendFx {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private geo = new THREE.InstancedBufferGeometry();
  private rows: THREE.InstancedBufferAttribute[] = [];

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    for (const name of ['aAt', 'aTo', 'aK']) { // place and size; other end and kind; strength, part, seed, turn
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.geo.setAttribute(name, a);
      this.rows.push(a);
    }
    this.mesh = new THREE.Mesh(this.geo, painted(pipe, VERT, FRAG));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  begin() { this.n = 0; }

  put(kind: Card, at: THREE.Vector3, size: number, o: CardLook = {}) {
    if (this.n === MOST) return;
    const i = this.n++, [a, b, c] = this.rows, to = o.to ?? at;
    a.setXYZW(i, at.x, at.y, at.z, size);
    b.setXYZW(i, to.x, to.y, to.z, kind);
    c.setXYZW(i, o.strength ?? 1, o.part ?? 0, o.seed ?? 0, o.turn ?? 0);
  }

  end() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (this.n) for (const a of this.rows) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}

const VERT = /* glsl */ `
attribute vec4 aAt, aTo, aK; varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying float vLen;
void main(){
  vKind = int(aTo.w+0.5); vK = aK; vQ = position.xy*2.0; vLen = 1.0; float s = aAt.w; vec4 v;
  if (vKind == ${Card.Pool} || vKind == ${Card.Ring}) v = viewMatrix*vec4(aAt.xyz+vec3(vQ.x,0.0,-vQ.y)*s, 1.0);
  else if (vKind == ${Card.Line}) {
    vec4 a = viewMatrix*vec4(aAt.xyz,1.0), b = viewMatrix*vec4(aTo.xyz,1.0); vec2 d = b.xy-a.xy; vLen = length(b.xyz-a.xyz);
    d = length(d) > 1e-3 ? normalize(d) : vec2(1.0,0.0); v = mix(a, b, position.x+0.5); v.xy += vec2(-d.y,d.x)*vQ.y*s;
  } else {
    v = viewMatrix*vec4(aAt.xyz,1.0); vec2 q = vQ;
    if (vKind == ${Card.Swallow}) { vec2 d = (viewMatrix*vec4(aTo.xyz-aAt.xyz,0.0)).xy; d = length(d) > 1e-3 ? normalize(d) : vec2(1.0,0.0); q = mat2(d.x,d.y,-d.y,d.x)*q; }
    if (vKind == ${Card.Leaf}) { float a = aK.z*40.0+aK.w, c = cos(a), n = sin(a); q.y *= 0.35+0.65*abs(sin(aK.w*1.7+aK.z*9.0)); q = mat2(c,n,-n,c)*q; }
    v.xy += q*s;
  }
  gl_Position = projectionMatrix*v;
}`;

const FRAG = /* glsl */ `
float sq(float x){ return x*x; } // pow() of a negative number is undefined
varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying float vLen;
void main(){
  float r = length(vQ), S = vK.x, P = vK.y; vec4 o = vec4(0.0);
  vec3 ember = vec3(1.0,0.30,0.05), gold = vec3(1.0,0.60,0.16), pale = vec3(1.0,0.90,0.66), amber = vec3(1.0,0.36,0.05);
  if (vKind == ${Card.Sun}) {
    // a painted sun: a face with brushed tones, and tongues of fire turning slowly round it
    float a = atan(vQ.y,vQ.x)*0.15915, n = texture2D(uNoise, vec2(a*3.0+uTime*0.03, r*0.35-uTime*0.12+vK.z)).r, m = texture2D(uNoise, vQ*0.55+vec2(uTime*0.05,vK.z)).g, R = 0.32+0.05*P;
    float disc = smoothstep(R+0.012, R-0.012, r), reach = R+(0.10+0.36*P)*(0.45+1.1*n)*(0.65+0.35*cos(a*6.28318*9.0+uTime*0.8)), ray = smoothstep(0.0, 0.05, reach-r)*(1.0-disc);
    float h = mix(0.72-0.95*(r-R)/max(reach-R,0.05)*0.55, 0.80+0.25*(m-0.5)-0.18*smoothstep(0.5*R,R,r), disc);
    o = (vec4(burn(h, amber), 0.9)*max(disc, ray) + vec4(ember*exp(-max(r-R,0.0)*7.0)*smoothstep(1.0,0.6,r)*(0.35+0.6*P)*(1.0-disc), 0.0))*softDepth(0.25);
  } else if (vKind == ${Card.Pool}) {
    float n = texture2D(uNoise, vQ*0.22+vK.z+uTime*0.01).r, rim = exp(-sq((r-0.94)/0.018))*(0.4+0.8*n);
    float shade = smoothstep(0.40,0.62,texture2D(uNoise, vQ*0.34+vec2(sin(uTime*0.7)*0.012,vK.z)).g); // sun through leaves, for the oak
    o = vec4(gold*(exp(-r*r*3.2)*mix(0.15,0.12+0.60*shade,P)*smoothstep(1.0,0.8,r) + rim*(0.35+0.35*P)), 0.0)*softDepth(0.08);
  } else if (vKind == ${Card.Ring}) {
    // the ringing of a bell: three waves with firm fronts, each dragging brushed streaks behind it
    float f = 1.0-P, a = atan(vQ.y,vQ.x)*0.15915, n = texture2D(uNoise, vec2(a*4.0, vK.z+r*0.12)).r, m = texture2D(uNoise, vec2(a*11.0, vK.z+r*0.2)).g, h = 0.0, on = 0.0;
    for (int i = 0; i < 3; i++) {
      float d = 0.95*P-float(i)*0.17*(0.4+0.6*P)-r+(n-0.5)*0.035, lip = smoothstep(0.0,0.012,d)*exp(-max(d,0.0)*34.0), drag = step(0.0,d)*exp(-max(d,0.0)*11.0)*smoothstep(0.38,0.66,m*0.6+n*0.45), w = 1.0-0.28*float(i);
      float k = clamp(lip+0.8*drag,0.0,1.0)*w; if (k > on) { on = k; h = (0.36+0.42*lip+0.12*drag)*w; }
    }
    o = vec4(burn(h, amber), 0.7)*on*smoothstep(0.0,0.22,f)*smoothstep(0.03,0.10,r)*softDepth(0.08);
  } else if (vKind == ${Card.Swallow}) {
    float beat = 0.62+0.38*sin(vK.w), y = abs(vQ.y)/beat, x = vQ.x;
    float wing = smoothstep(0.05,0.0,abs(x-(0.22+0.25*y-1.05*y*y))-0.15*(1.0-y))*step(y,1.0);
    float body = smoothstep(0.04,0.0,length(vec2(max(abs(x-0.08)-0.26,0.0),vQ.y))-0.075*(1.0-0.5*abs(x)));
    float tail = smoothstep(0.05,0.0,abs(abs(vQ.y)-(-0.30-x)*0.38)-0.035)*step(x,-0.2)*step(-0.85,x), k = max(max(wing,body),tail);
    o = vec4(mix(gold,pale,body)*k*2.1 + ember*exp(-r*r*3.5)*smoothstep(1.0,0.7,r)*0.55, k*0.85)*softDepth(0.12);
  } else if (vKind == ${Card.Leaf}) {
    float x = vQ.x, w = 0.52*(1.0-x*x)*(1.0-0.35*x)*(0.90+0.10*cos(x*26.0)), a = smoothstep(0.05,-0.05,abs(vQ.y)-w), vein = smoothstep(0.07,0.0,abs(vQ.y));
    vec3 c = mix(mix(vec3(0.75,0.10,0.03), vec3(1.0,0.34,0.05), fract(vK.z*7.7)), mix(vec3(0.95,0.44,0.08), vec3(1.0,0.72,0.24), fract(vK.z*7.7)), P);
    o = vec4(c*(0.95+0.45*vQ.y+0.4*vein)*(1.0+0.5*P), 1.0)*a*softDepth(0.06);
  } else if (vKind == ${Card.Line}) {
    // a rope of fire strung between two points, with licks along it and bright beads running through
    float x = vQ.x*0.5+0.5, u = x*vLen, n = texture2D(uNoise, vec2(u*0.16-uTime*0.42, vQ.y*0.10+vK.z)).r, m = texture2D(uNoise, vec2(u*0.45-uTime*0.8, vK.z+0.4)).g;
    float hold = smoothstep(0.0,0.06,x)*smoothstep(1.0,0.94,x), y = abs(vQ.y+(n-0.5)*0.75*hold), w = 0.16+0.55*m*m*hold, in_ = clamp(1.0-y/w,0.0,1.0), run = exp(-sq((fract(x*max(1.0,floor(vLen*0.5))-uTime*0.9)-0.5)*7.0));
    o = (vec4(burn(0.30+0.50*in_+0.25*run*in_, amber), 0.85)*smoothstep(0.0,0.22,in_) + vec4(ember*exp(-y*y*7.0)*(1.0-abs(vQ.y))*0.35, 0.0))*softDepth(0.10);
  } else if (vKind == ${Card.Lamp}) {
    vec3 d = tongue(uTime*1.1+vK.z*7.0, vQ*0.5+vec2(0.5,0.62));
    o = (vec4(burn(d.r+0.10*d.g, amber)*(0.8+0.4*d.b), 0.85)*smoothstep(0.05,0.35,d.g)*step(max(abs(vQ.x),abs(vQ.y)),0.99) + vec4(amber*exp(-r*r*5.0)*smoothstep(1.0,0.7,r)*0.45, 0.0))*softDepth(0.12);
  } else {
    // a shell of leaded glass: a ball seen from outside, built from the ground up
    if (r > 1.0) discard;
    vec3 n = vec3(vQ, sqrt(1.0-r*r)); vec2 g = vec2(atan(n.x,n.z)*2.8648, asin(clamp(n.y*0.75+n.z*0.62,-1.0,1.0))*2.4), e = abs(fract(g)-0.5);
    float lead = smoothstep(0.44,0.49,max(e.x,e.y)), edge = pow(r,7.0), up = smoothstep(P*2.4-1.02,P*2.4-1.35,vQ.y), whole = step(0.999,P);
    float glint = pow(max(0.0,dot(n,normalize(vec3(-0.5,0.7,0.5)))),40.0), sweep = exp(-sq((vQ.x+vQ.y-3.0+6.0*fract(uTime*0.22))*4.0))*whole;
    float k = (edge*0.9+lead*0.28+glint*0.9*whole+sweep*0.30)*smoothstep(1.0,0.97,r)*(0.35+0.65*whole);
    o = vec4(mix(gold,pale,glint+sweep)*k*1.5, k*0.22)*up;
  }
  gl_FragColor = o*S;
}`;
