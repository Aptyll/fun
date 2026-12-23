import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from './fx';

// Pictures for the powers of gear made in one place, filled again each frame by src/loot/makepowers.ts. Built like legendfx.ts:
// flat cards in one shared buffer, so all of it is one draw call, and none while nothing happens.
// Colours stay warm or white: blue belongs to the teleporter and pink to enemies.

export const enum Art { Crescent, Shard, Flake, Drift, Tide, Cog, Beam, Sun, Leaf }
const MOST = 260;

export interface ArtLook {
  /** Beam: its other end. */ to?: THREE.Vector3;
  strength?: number;
  /** Tide: 0 to 1 as it rolls out. Drift: how deep it lies. Sun: how high it has climbed. */ part?: number;
  /** How far it is drawn towards the eye, for things that stick in a body. */ near?: number;
  seed?: number;
  /** Radians it is turned, or for a crescent its heading. */ turn?: number;
}

export class MakeFx {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private geo = new THREE.InstancedBufferGeometry();
  private rows: THREE.InstancedBufferAttribute[] = [];

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    for (const name of ['aAt', 'aTo', 'aK']) { // place and size; other end and picture; strength, part, seed, turn
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.geo.setAttribute(name, a);
      this.rows.push(a);
    }
    const mat = additive(pipe, VERT, FRAG);
    mat.blendDst = THREE.OneMinusSrcAlphaFactor; // alpha hides what is behind, so white still reads over sunlit stone
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  begin() { this.n = 0; }

  put(kind: Art, at: THREE.Vector3, size: number, o: ArtLook = {}) {
    if (this.n === MOST) return;
    const i = this.n++, [a, b, c] = this.rows, to = o.to ?? at;
    a.setXYZW(i, at.x, at.y, at.z, size);
    if (o.to) b.setXYZW(i, to.x, to.y, to.z, kind); else b.setXYZW(i, o.near ?? 0, 0, 0, kind);
    c.setXYZW(i, o.strength ?? 1, o.part ?? 0, o.seed ?? 0, o.turn ?? 0);
  }

  end() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (this.n) for (const a of this.rows) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}

const VERT = /* glsl */ `
attribute vec4 aAt, aTo, aK; varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying vec3 vW;
void main(){
  vKind = int(aTo.w+0.5); vK = aK; vQ = position.xy*2.0; float s = aAt.w; vec4 v; vW = aAt.xyz;
  if (vKind == ${Art.Drift} || vKind == ${Art.Tide} || vKind == ${Art.Crescent}) {
    float c = cos(aK.w), n = sin(aK.w); vec2 q = vKind == ${Art.Crescent} ? vec2(vQ.x*c+vQ.y*n, vQ.y*c-vQ.x*n) : vec2(vQ.x,-vQ.y); // a crescent's back points along its heading
    vW += vec3(q.x,0.0,q.y)*s; v = viewMatrix*vec4(vW, 1.0);
  } else if (vKind == ${Art.Beam}) {
    vec4 a = viewMatrix*vec4(aAt.xyz,1.0), b = viewMatrix*vec4(aTo.xyz,1.0); vec2 d = b.xy-a.xy;
    d = length(d) > 1e-3 ? normalize(d) : vec2(1.0,0.0); v = mix(a, b, position.x+0.5); v.xy += vec2(-d.y,d.x)*vQ.y*s;
  } else {
    v = viewMatrix*vec4(aAt.xyz,1.0); v.xyz *= 1.0-aTo.x/length(v.xyz); float c = cos(aK.w), n = sin(aK.w); vec2 q = vQ;
    if (vKind == ${Art.Leaf}) q.y *= 0.35+0.65*abs(sin(aK.w*1.7+aK.z*9.0));
    v.xy += mat2(c,n,-n,c)*q*s;
  }
  gl_Position = projectionMatrix*v;
}`;

const FRAG = /* glsl */ `
float sq(float x){ return x*x; }
varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying vec3 vW;
void main(){
  float r = length(vQ), S = vK.x, P = vK.y; vec4 o = vec4(0.0);
  vec3 ember = vec3(1.0,0.30,0.05), gold = vec3(1.0,0.60,0.16), pale = vec3(1.0,0.90,0.66), snow = vec3(0.86,0.88,0.94), moon = vec3(1.0,0.95,0.84);
  if (vKind == ${Art.Crescent}) {
    float inner = length(vQ-vec2(0.0,-0.44)), d = 0.92-r, e = inner-0.93, w = min(d,e); // between two circles
    float body = smoothstep(0.0,0.05,w), rim = exp(-sq((d-0.05)/0.05))*step(0.0,e), halo = exp(-abs(d)*7.0)*smoothstep(-0.10,0.30,e)*smoothstep(1.0,0.90,r);
    float n = texture2D(uNoise, vQ*0.3+vec2(uTime*0.4,vK.z)).r;
    o = vec4(moon*(body*(0.7+0.7*n)+rim*1.8) + gold*halo*0.7, body*0.75+halo*0.15)*softDepth(0.12);
  } else if (vKind == ${Art.Shard}) {
    float x = vQ.x*3.4, y = vQ.y, k = abs(x)+max(abs(y)-0.35,0.0)*1.54, a = smoothstep(1.0,0.90,k)*step(abs(y),1.0);
    float side = x > 0.16+0.35*y ? 0.45 : x > -0.45 ? 1.0 : 0.70, edge = smoothstep(0.72,0.96,k);
    o = vec4(mix(mix(ember,gold,side),pale,side*side*0.75+edge*0.5)*(0.55+0.85*side)*a + gold*exp(-r*r*5.0)*smoothstep(1.0,0.7,r)*0.30, a*0.9)*softDepth(0.08);
  } else if (vKind == ${Art.Flake}) {
    float a = atan(vQ.y,vQ.x), arm = pow(abs(cos(a*3.0)),24.0)*smoothstep(0.95,0.2,r), dotty = exp(-r*r*16.0);
    float k = clamp(arm*0.8+dotty,0.0,1.0); o = vec4(snow*k*1.15, k*0.8)*softDepth(0.05);
  } else if (vKind == ${Art.Drift}) {
    float n = texture2D(uNoise, vW.xz*0.22+vK.z).r, m = texture2D(uNoise, vW.xz*0.75+vK.z*3.0).g, h = P*(1.05-r*r)-(n-0.45)*0.95;
    float a = smoothstep(0.05,0.30,h)*smoothstep(1.0,0.82,r), lit = 0.40+0.26*m+0.30*smoothstep(0.1,0.7,h)+0.22*smoothstep(0.30,0.12,h);
    o = vec4(snow*lit*a, a*0.90)*softDepth(0.05);
  } else if (vKind == ${Art.Tide}) {
    float n = texture2D(uNoise, vec2(atan(vQ.y,vQ.x)*1.592, vK.z+uTime*0.12)).r, R = 0.94*P-(n-0.5)*0.07, d = r-R;
    float crest = exp(-sq(d/0.030)), foam = smoothstep(-0.34,0.0,d)*step(d,0.0), lace = smoothstep(0.46,0.62,texture2D(uNoise, vW.xz*0.55+vec2(0.0,uTime*0.05)).g);
    o = vec4(moon*crest*1.7 + vec3(0.80,0.90,0.82)*foam*(0.20+0.75*lace) + gold*exp(-sq((d+0.05)/0.10))*0.30, crest*0.7+foam*(0.20+0.55*lace))*smoothstep(1.0,0.72,P)*softDepth(0.08);
  } else if (vKind == ${Art.Cog}) {
    float a = atan(vQ.y,vQ.x), t = smoothstep(-0.25,0.25,cos(a*12.0)), R = 0.78+0.13*t, w = smoothstep(R+0.03,R-0.03,r)*smoothstep(0.58,0.64,r);
    float spoke = smoothstep(0.10,0.04,abs(sin(a*2.0))*r)*smoothstep(0.62,0.58,r)*smoothstep(0.16,0.22,r), hub = smoothstep(0.24,0.20,r)*smoothstep(0.10,0.14,r), k = max(max(w,spoke),hub);
    o = vec4(mix(gold,pale,w*0.5)*k*1.5 + ember*exp(-r*r*3.0)*smoothstep(1.0,0.7,r)*0.4, k*0.55)*softDepth(0.10);
  } else if (vKind == ${Art.Beam}) {
    float y = abs(vQ.y), x = vQ.x*0.5+0.5, n = texture2D(uNoise, vec2(vQ.y*0.25+vK.z, x*0.4-uTime*0.6)).r, end = smoothstep(0.0,0.45,x)*smoothstep(1.0,0.97,x);
    o = vec4(pale*exp(-y*y*26.0)*1.9 + gold*exp(-y*y*5.0)*(1.0-y)*(0.5+0.9*n), exp(-y*y*26.0)*0.5)*end*softDepth(0.15);
  } else if (vKind == ${Art.Sun}) {
    float a = atan(vQ.y,vQ.x), R = 0.20+0.14*P, disc = smoothstep(R,R-0.05,r), k = floor(P*9.01), at = fract(0.25-a/6.2832)*9.0; // one ray for each blow, clockwise from the top
    float lit = at < k ? 1.0 : 0.0, ray = smoothstep(0.62,0.30,abs(fract(at)-0.5)*2.0*(r*1.6))*smoothstep(R+0.06,R+0.10,r)*smoothstep(0.80,0.66,r)*lit;
    o = vec4(mix(gold,pale,disc*0.6)*(disc*(0.6+1.2*P)+ray*1.4) + ember*exp(-r*r*4.0)*smoothstep(1.0,0.7,r)*(0.2+0.6*P), max(disc,ray)*0.8)*softDepth(0.15);
  } else {
    float x = vQ.x, w = 0.52*(1.0-x*x)*(1.0-0.35*x)*(0.90+0.10*cos(x*26.0)), a = smoothstep(0.05,-0.05,abs(vQ.y)-w), vein = smoothstep(0.07,0.0,abs(vQ.y));
    vec3 c = mix(vec3(0.85,0.18,0.04), vec3(1.0,0.60,0.16), fract(vK.z*7.7));
    o = vec4(c*(1.25+0.5*vQ.y+0.6*vein), 1.0)*a*softDepth(0.06);
  }
  gl_FragColor = o*S;
}`;
