import * as THREE from 'three';
import { settings } from '../game/settings';
import { U } from '../render/material';
import { mixer } from '../audio/mixer';
import { sounds } from '../audio/sounds';
import type { Pipeline } from '../render/pipeline';
import { Marks } from './marks';
import { rng } from './layout';

// Combat and loot effects. Everything is drawn in the glow layer, after the mist.
// All motion runs on the GPU from a birth time, so the CPU only touches a buffer when something new happens,
// and a system with nothing alive is hidden and costs nothing.

export type Rarity = 'common' | 'magic' | 'rare' | 'legendary';
export type Surface = 'metal' | 'stone' | 'leaf' | 'ember' | 'arcane' | 'wood' | 'clay' | 'ice' | 'lily' | 'petal';

/** One table for loot colours, so beams, name labels and icons always agree. `beam` is metres, 0 for none. */
export const RARITY: Record<Rarity, { css: string; color: THREE.Color; beam: number; tier: number }> = {
  common: { css: '#e9dfd2', color: new THREE.Color(0.80, 0.74, 0.66), beam: 0, tier: 0 },
  magic: { css: '#7fb2ff', color: new THREE.Color(0.08, 0.32, 1.0), beam: 3.4, tier: 1 },
  rare: { css: '#c79bff', color: new THREE.Color(0.46, 0.10, 1.0), beam: 4.8, tier: 2 },
  legendary: { css: '#ffc14d', color: new THREE.Color(1.0, 0.33, 0.03), beam: 7.4, tier: 3 },
};

interface SurfaceLook { hot: THREE.Color; sparks: number; chips: number; dust: number; embers: number; chip: THREE.Color; smoke: THREE.Color }
const SURFACE: Record<Surface, SurfaceLook> = {
  metal: { hot: new THREE.Color(1.0, 0.36, 0.07), sparks: 26, chips: 0, dust: 2, embers: 7, chip: new THREE.Color(0.1, 0.1, 0.1), smoke: new THREE.Color(0.20, 0.15, 0.15) },
  stone: { hot: new THREE.Color(1.0, 0.45, 0.16), sparks: 12, chips: 12, dust: 6, embers: 3, chip: new THREE.Color(0.22, 0.14, 0.12), smoke: new THREE.Color(0.44, 0.30, 0.25) },
  leaf: { hot: new THREE.Color(1.0, 0.42, 0.10), sparks: 5, chips: 20, dust: 3, embers: 4, chip: new THREE.Color(0.55, 0.20, 0.05), smoke: new THREE.Color(0.40, 0.28, 0.17) },
  wood: { hot: new THREE.Color(1.0, 0.52, 0.20), sparks: 3, chips: 22, dust: 6, embers: 2, chip: new THREE.Color(0.36, 0.19, 0.09), smoke: new THREE.Color(0.46, 0.33, 0.22) },
  clay: { hot: new THREE.Color(1.0, 0.62, 0.36), sparks: 3, chips: 20, dust: 5, embers: 1, chip: new THREE.Color(0.10, 0.30, 0.31), smoke: new THREE.Color(0.48, 0.36, 0.30) },
  ember: { hot: new THREE.Color(1.0, 0.30, 0.05), sparks: 14, chips: 0, dust: 2, embers: 16, chip: new THREE.Color(0.1, 0.1, 0.1), smoke: new THREE.Color(0.20, 0.13, 0.13) },
  ice: { hot: new THREE.Color(0.42, 0.74, 1.0), sparks: 9, chips: 16, dust: 8, embers: 2, chip: new THREE.Color(0.42, 0.66, 0.80), smoke: new THREE.Color(0.62, 0.70, 0.84) },
  lily: { hot: new THREE.Color(0.62, 1.0, 0.52), sparks: 5, chips: 18, dust: 3, embers: 3, chip: new THREE.Color(0.20, 0.46, 0.20), smoke: new THREE.Color(0.34, 0.50, 0.52) },
  petal: { hot: new THREE.Color(1.0, 0.80, 0.42), sparks: 6, chips: 22, dust: 2, embers: 6, chip: new THREE.Color(0.52, 0.52, 0.86), smoke: new THREE.Color(0.44, 0.44, 0.66) },
  arcane: { hot: new THREE.Color(0.46, 0.16, 1.0), sparks: 16, chips: 0, dust: 3, embers: 16, chip: new THREE.Color(0.1, 0.1, 0.1), smoke: new THREE.Color(0.17, 0.10, 0.27) },
};

const HEAD = /* glsl */ `
uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime;
float viewZ(float d){ float n=uNF.x,f=uNF.y; return n*f/(f-d*(f-n)); }
float worldZ(){ return viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r); }
float softDepth(float fade){ return clamp((worldZ()-viewZ(gl_FragCoord.z))/fade, 0.0, 1.0); }
`;

/** Glow with an optional body: rgb is added, alpha hides what is behind, so effects still read over bright ground. */
function glow(pipe: Pipeline, vert: string, frag: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise },
    vertexShader: `uniform float uTime;\n${vert}`, fragmentShader: HEAD + frag,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  });
}

/**
 * Light on the world without a real light: brightens what is already drawn, by distance to the surface in the depth buffer.
 * It costs only the pixels it covers, where a real point light would cost every pixel of every material, always.
 */
function splash(pipe: Pipeline, vert: string): THREE.ShaderMaterial {
  const m = glow(pipe, vert, /* glsl */ `
    varying vec3 vC, vCol, vRay; varying float vR;
    void main(){
      vec3 p = vRay*(worldZ()/-vRay.z) - vC;
      float f = max(0.0, 1.0 - dot(p,p)/(vR*vR));
      gl_FragColor = vec4(vCol*f*f, 1.0);
    }`);
  m.blendSrc = THREE.DstColorFactor;
  m.blendDst = THREE.OneFactor;
  return m;
}
/** Shared end of a splash vertex shader: a view-facing quad just in front of the lit sphere. */
const SPLASH_QUAD = /* glsl */ `
  vR = r; vC = (viewMatrix*vec4(c,1.0)).xyz; vec3 q = vC*(1.0 - r/length(vC)); q.xy += position.xy*2.1*r; vRay = q; gl_Position = projectionMatrix*vec4(q,1.0);`;

/** Instanced quads whose data lives in vec4 attributes. */
class Quads {
  readonly geo = new THREE.InstancedBufferGeometry();
  readonly mesh: THREE.Mesh;
  constructor(readonly attrs: Record<string, THREE.InstancedBufferAttribute>, mat: THREE.Material, order: number) {
    const pl = new THREE.PlaneGeometry(1, 1);
    this.geo.index = pl.index;
    this.geo.setAttribute('position', pl.getAttribute('position'));
    for (const [n, a] of Object.entries(attrs)) this.geo.setAttribute(n, a);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
  }
}
const vec4s = (n: number, per = 1) => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4, false, per);
  a.setUsage(THREE.DynamicDrawUsage);
  return a;
};

// ---------------------------------------------------------------- particles

const enum Kind { Spark, Ember, Flash, Slash, Ring, Puff, GroundRing, Chip }
const SPRITES = 1024, SPLASHES = 24;

const SPRITE_VERT = /* glsl */ `
attribute vec4 aPos, aVel, aCol, aMisc; // position+birth, velocity+life, colour+kind, size+seed+floor+drag
varying vec2 vUv; varying vec4 vCol; varying float vK, vSeed; flat varying int vKind;
const float G = 13.0;
/** Flight with drag sideways, gravity down, and one soft bounce on the floor. */
vec3 fly(float t, out vec3 v){
  float dr = aMisc.w, e = exp(-dr*t); vec3 p = aPos.xyz + aVel.xyz*(1.0-e)/dr; v = aVel.xyz*e;
  float h = max(aPos.y - aMisc.z, 0.0), tc = (aVel.y + sqrt(aVel.y*aVel.y + 2.0*G*h))/G;
  if (t < tc) { p.y = aPos.y + aVel.y*t - 0.5*G*t*t; v.y = aVel.y - G*t; }
  else { float u = t-tc, b = (G*tc-aVel.y)*0.38, y = b*u - 0.5*G*u*u; p.y = aMisc.z + max(y,0.0); v.y = y > 0.0 ? b-G*u : 0.0; }
  return p;
}
void main(){
  float t = uTime - aPos.w, k = t/aVel.w; vKind = int(aCol.w + 0.5); vUv = position.xy*2.0; vK = k; vSeed = aMisc.y; vCol = vec4(aCol.rgb, 1.0);
  if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float s = aMisc.x; vec3 v; vec2 q = position.xy; vec4 p;
  if (vKind == ${Kind.Spark}) {
    p = viewMatrix*vec4(fly(t, v), 1.0); vec3 w = (viewMatrix*vec4(v,0.0)).xyz; float sp = length(w.xy);
    vec2 ax = sp > 1e-3 ? w.xy/sp : vec2(1.0,0.0);
    p.xy += ax*(q.x-0.5)*(s*1.6 + sp*0.055) + vec2(-ax.y,ax.x)*q.y*s*(1.0-k*0.6);
  } else if (vKind == ${Kind.Chip}) {
    p = viewMatrix*vec4(fly(t, v), 1.0); float a = aMisc.y*40.0 + t*(9.0+aMisc.y*14.0)*(v.y == 0.0 ? 0.0 : 1.0);
    float c = cos(a), n = sin(a); p.xy += mat2(c,n,-n,c)*(q*vec2(1.0,0.55+0.4*aMisc.y))*s*(1.0-smoothstep(0.75,1.0,k));
  } else if (vKind == ${Kind.Ember}) {
    vec3 c = aPos.xyz + aVel.xyz*(1.0-exp(-aMisc.w*t))/aMisc.w; c.y += t*t*0.35; c.xz += 0.16*t*vec2(sin(t*5.0+aMisc.y*40.0), cos(t*4.1+aMisc.y*63.0));
    p = viewMatrix*vec4(c,1.0); p.xy += q*s*(1.0-k);
  } else if (vKind == ${Kind.GroundRing}) {
    p = viewMatrix*vec4(aPos.xyz + vec3(q.x,0.0,-q.y)*s*2.0, 1.0);
  } else {
    vec3 c = aPos.xyz;
    if (vKind == ${Kind.Puff}) c += aVel.xyz*(1.0-exp(-aMisc.w*t))/aMisc.w;
    p = viewMatrix*vec4(c,1.0);
    if (vKind != ${Kind.Puff}) p.xyz += normalize(-p.xyz)*0.7; // clear of the surface that was hit
    vec2 ax = vec2(1.0,0.0);
    if (vKind == ${Kind.Slash}) { vec2 w = (viewMatrix*vec4(aVel.xyz,0.0)).xy; ax = length(w) > 1e-3 ? normalize(w) : ax; q *= vec2(1.0+0.5*k, 0.20*(1.0-k*0.7)); }
    if (vKind == ${Kind.Flash}) { float a = aMisc.y*6.2831; ax = vec2(cos(a),sin(a)); q *= 0.65+0.5*sqrt(k); }
    if (vKind == ${Kind.Puff}) { float a = aMisc.y*6.2831 + (aMisc.y-0.5)*k*1.6; ax = vec2(cos(a),sin(a)); q *= 0.45+0.9*sqrt(k); }
    p.xy += mat2(ax.x,ax.y,-ax.y,ax.x)*q*s;
  }
  gl_Position = projectionMatrix*p;
}`;

const SPRITE_FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vCol; varying float vK, vSeed; flat varying int vKind;
void main(){
  float r = length(vUv), k = vK, f = 1.0-k; vec3 c = vCol.rgb, hot = sqrt(c); vec4 o = vec4(0.0);
  if (vKind == ${Kind.Spark}) {
    float w = smoothstep(1.0,0.15,abs(vUv.y))*smoothstep(-1.0,0.7,vUv.x)*smoothstep(1.0,0.8,vUv.x);
    o.rgb = mix(c, hot, w*f)*w*7.0*pow(f,0.8)*softDepth(0.06);
  } else if (vKind == ${Kind.Ember}) {
    o.rgb = mix(c,hot,0.3)*smoothstep(1.0,0.1,r)*5.0*f*(0.65+0.35*sin(uTime*21.0+vSeed*60.0))*softDepth(0.08);
  } else if (vKind == ${Kind.Chip}) {
    float a = step(abs(vUv.x)+abs(vUv.y)*0.55, 1.0)*softDepth(0.03);
    o = vec4(c*(0.55+0.9*step(0.1,vUv.y+vUv.x*0.4)), 1.0)*a;
  } else if (vKind == ${Kind.Flash}) {
    float a = atan(vUv.y,vUv.x), n = 5.0, spike = pow(0.5+0.5*cos(a*n), 14.0) + 0.65*pow(0.5+0.5*cos(a*(n+2.0)+vSeed*30.0), 22.0);
    float star = spike*pow(max(0.0,1.0-r),1.7) + exp(-r*r*26.0)*1.5;
    o.rgb = (mix(c,hot,exp(-r*5.0))*star*4.6 + c*pow(max(0.0,1.0-r),3.0)*0.7)*f*f*softDepth(0.3);
  } else if (vKind == ${Kind.Slash}) {
    float w = pow(max(0.0,1.0-vUv.x*vUv.x),1.5), y = abs(vUv.y)/max(w,1e-3), b = smoothstep(1.0,0.0,y);
    o = vec4(mix(c,hot,b*b*f)*b*b*5.0, b*0.35)*w*f*softDepth(0.25);
  } else if (vKind == ${Kind.Ring}) {
    float R = 0.25+0.68*(1.0-pow(f,3.0)), n = texture2D(uNoise, vec2(atan(vUv.y,vUv.x)*0.32, vSeed)).r, w = 0.075*f+0.012;
    float d = (r-R)/w; o.rgb = c*exp(-d*d)*smoothstep(k*0.75,k*0.75+0.3,n+0.12)*1.3*f*softDepth(0.25);
  } else if (vKind == ${Kind.GroundRing}) {
    float R = 0.12+0.82*(1.0-pow(f,3.0)), n = texture2D(uNoise, vec2(atan(vUv.y,vUv.x)*0.48, vSeed)).r;
    float d = (r-R)/(0.10*f+0.012); o.rgb = (mix(c,hot,0.3)*exp(-d*d)*2.6 + c*smoothstep(R,0.0,r)*0.30)*smoothstep(k*0.7,k*0.7+0.35,n+0.15)*f*softDepth(0.10);
  } else {
    float n = texture2D(uNoise, vUv*0.16+vSeed*7.0+vec2(0.0,-k*0.05)).r*0.65 + texture2D(uNoise, vUv*0.42+vSeed*3.0).g*0.35;
    float a = smoothstep(1.0,0.25,r)*smoothstep(0.22+k*0.42,0.60+k*0.42,n+0.30*(1.0-r))*f*smoothstep(0.0,0.06,k)*0.45*softDepth(0.45);
    o = vec4(c*(0.75+0.55*n+0.35*vUv.y), 1.0)*a;
  }
  gl_FragColor = o;
}`;

// ---------------------------------------------------------------- sword trail

export interface TrailLook {
  /** Light at the cutting edge. */ edge: THREE.Color;
  /** Colour the sweep cools to. */ tail: THREE.Color;
  /** Seconds a slice of the sweep stays visible. */ life: number;
}

const SAMPLES = 64, SUB = 4, GAP = 1 / 240;

const EMBER: TrailLook = { edge: new THREE.Color(1.0, 0.40, 0.10), tail: new THREE.Color(1.0, 0.11, 0.02), life: 0.24 };

/**
 * Ribbon swept by a blade. Each frame, `add` one or more blade positions in time order, then `update`.
 * A smooth curve is drawn through them, so a fast swing stays round at low frame rates.
 */
export class SwordTrail {
  readonly mesh: THREE.Mesh;
  private s: { b: THREE.Vector3; t: THREE.Vector3; born: number; k: number; dist: number; cut: boolean }[] = [];
  private pos = new THREE.BufferAttribute(new Float32Array(SAMPLES * SUB * 6), 3);
  private dat = new THREE.BufferAttribute(new Float32Array(SAMPLES * SUB * 8), 4);
  private idx = new THREE.BufferAttribute(new Uint16Array(SAMPLES * SUB * 6), 1);
  private live = false;

  constructor(pipe: Pipeline, readonly look: TrailLook = EMBER) {
    const g = new THREE.BufferGeometry();
    for (const a of [this.pos, this.dat, this.idx]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aD', this.dat);
    g.setIndex(this.idx);
    const m = glow(pipe, /* glsl */ `attribute vec4 aD; varying vec4 vD; void main(){ vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, /* glsl */ `
      varying vec4 vD; uniform vec3 uEdge, uTail; uniform float uLife; // across (0 guard, 1 tip), birth, strength, distance swept
      void main(){
        float v = vD.x, a = clamp((uTime-vD.y)/uLife, 0.0, 1.0), f = 1.0-a;
        // streaks run along the sweep; the tail breaks up along them
        float n1 = texture2D(uNoise, vec2(vD.w*0.045, v*0.85)).g, n2 = texture2D(uNoise, vec2(vD.w*0.11+0.37, v*2.3)).r;
        float streak = smoothstep(0.30, 0.78, n1*0.6+n2*0.4);
        float inner = mix(0.12, 0.86, pow(a,0.75)); // sweep narrows toward the tip as it ages, giving a crescent
        float body = smoothstep(inner, 1.0, v)*smoothstep(1.0, 0.975, v);
        float worn = smoothstep(a*0.95-0.12, a*0.95+0.22, n1*0.55+n2*0.35+v*0.18);
        float edge = smoothstep(0.86, 0.965, v)*smoothstep(1.0, 0.985, v);
        float head = exp(-a*9.0);
        vec3 c = mix(uTail, uEdge, clamp(f*f*0.8+edge*0.3*f, 0.0, 1.0));
        vec3 col = c*body*(0.35+1.7*streak)*f*1.5 + mix(c, sqrt(uEdge), f*f)*edge*pow(f,1.2)*(1.6+3.2*head) + uEdge*head*body*0.9;
        float k = vD.z*worn*softDepth(0.12);
        gl_FragColor = vec4(col*k, clamp(body*(0.25+0.5*streak)*f*0.6, 0.0, 0.6)*k);
      }`);
    Object.assign(m.uniforms, { uEdge: { value: look.edge }, uTail: { value: look.tail }, uLife: { value: look.life } });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
  }

  /** `base` and `tip` are world positions; `power` is 0 while the blade is not cutting. */
  add(time: number, base: THREE.Vector3, tip: THREE.Vector3, power: number) {
    const s = this.s, on = power > 0.02;
    if (!on && !this.live) return;
    let last = s[s.length - 1];
    if (this.live && s.length > 1 && !last.cut && last.born - s[s.length - 2].born < GAP) { s.pop(); last = s[s.length - 1]; } // high frame rates: move the newest slice instead
    if (s.length === SAMPLES) s.shift();
    s.push({ b: base.clone(), t: tip.clone(), born: time, k: power, dist: this.live && last ? last.dist + last.t.distanceTo(tip) : Math.random() * 20, cut: !this.live });
    this.live = on;
  }

  update(time: number) {
    const s = this.s;
    while (s.length && (time - s[0].born > this.look.life || s[0].born > time + 1e-3)) s.shift();
    if (!s.length) this.live = false;
    if (s.length || this.mesh.visible) this.build();
  }

  clear() { this.s.length = 0; this.live = false; this.mesh.visible = false; }

  private build() {
    const s = this.s, P = this.pos.array, D = this.dat.array, I = this.idx.array;
    let v = 0, n = 0;
    // Catmull-Rom weights; missing neighbours at the ends are extrapolated so the head keeps its curve
    const mix = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const put = (i: number, t: number) => {
      const B = s[i], C = s[i + 1], A = !B.cut && i > 0 ? s[i - 1] : null, E = i + 2 < s.length && !s[i + 2].cut ? s[i + 2] : null;
      for (const key of ['b', 't'] as const) {
        for (const ax of ['x', 'y', 'z'] as const) {
          const b = B[key][ax], c = C[key][ax];
          let a = A?.[key][ax], e = E?.[key][ax];
          a ??= e === undefined ? 2 * b - c : 3 * b - 3 * c + e;
          e ??= A ? A[key][ax] - 3 * b + 3 * c : 2 * c - b;
          P[v * 3 + (ax === 'x' ? 0 : ax === 'y' ? 1 : 2)] = mix(a, b, c, e, t);
        }
        D[v * 4] = key === 't' ? 1 : 0;
        D[v * 4 + 1] = B.born + (C.born - B.born) * t;
        D[v * 4 + 2] = B.k + (C.k - B.k) * t;
        D[v * 4 + 3] = B.dist + (C.dist - B.dist) * t;
        v++;
      }
    };
    for (let i = 0; i + 1 < s.length; i++) {
      if (s[i + 1].cut) continue;
      const joined = i > 0 && !s[i].cut;
      for (let k = joined ? 1 : 0; k <= SUB; k++) {
        if (v + 2 > SAMPLES * SUB * 2) break;
        put(i, k / SUB);
        if (k > 0) { I.set([v - 4, v - 3, v - 2, v - 2, v - 3, v - 1], n); n += 6; }
      }
    }
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.geometry.setDrawRange(0, n);
    for (const [a, len] of [[this.pos, v * 3], [this.dat, v * 4], [this.idx, n]] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, len);
      a.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------- loot

const DROPS = 48, MOTES = 9, FLIGHT = 0.52;

// where the item is now: thrown from aFrom at aFrom.w, resting at aAt from aAt.w on
const DROP_HEAD = /* glsl */ `
attribute vec4 aFrom, aAt, aCol, aSt; // start+time thrown, rest+time landed, colour+beam height, seed+tier+time taken+focus
float air(){ return clamp((uTime-aFrom.w)/max(aAt.w-aFrom.w,1e-3), 0.0, 1.0); }
vec3 item(){ float k = air(); vec3 p = mix(aFrom.xyz, aAt.xyz, k); p.y += 4.0*k*(1.0-k)*1.5; return p; }
float gone(){ return clamp((uTime-aSt.z)/0.35, 0.0, 1.0); }
`;

const BEAM_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vUv; varying vec4 vCol; varying vec4 vS;
void main(){
  float t = uTime-aAt.w, g = gone(), H = aCol.w; vUv = vec2(position.x*2.0, position.y+0.5); vCol = aCol; vS = vec4(aSt.xyw, g);
  if (t < 0.0 || H <= 0.0 || g >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float rise = 1.0-exp(-t*9.0); H *= rise*(1.0+0.35*exp(-t*5.0)*sin(min(t*9.0,3.1416)));
  vec3 toCam = cameraPosition-aAt.xyz, side = normalize(vec3(toCam.z,0.0,-toCam.x));
  float w = (0.42+0.14*aSt.y)*(1.0+1.6*exp(-t*6.0)+0.25*aSt.w)*(1.0-g);
  vec3 p = aAt.xyz + side*vUv.x*w + vec3(0.0, vUv.y*H*(1.0+g*0.6), 0.0);
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const BEAM_FRAG = /* glsl */ `varying vec2 vUv; varying vec4 vCol; varying vec4 vS;
void main(){
  float x = abs(vUv.x), y = vUv.y, seed = vS.x*9.0, tier = vS.y, f = pow(1.0-y, 1.7);
  float n = texture2D(uNoise, vec2(vUv.x*0.16+seed, y*0.10-uTime*0.10)).g, m = texture2D(uNoise, vec2(vUv.x*0.42+seed*1.7, y*0.05-uTime*0.16)).r;
  float streak = smoothstep(0.40,0.85,n)*0.8 + smoothstep(0.52,0.92,m)*1.3;
  float wide = exp(-x*x*6.0)*(1.0-x*x), core = exp(-x*x*(170.0-24.0*tier))*(0.85+0.15*sin(uTime*2.6+seed*20.0));
  vec3 c = vCol.rgb, hot = mix(c, vec3(1.0,0.92,0.84), 0.42);
  vec3 o = c*wide*(0.45+streak*(0.9+0.25*tier))*f*2.3 + hot*core*f*(1.9+0.5*tier) + c*exp(-y*13.0)*wide*1.5;
  float k = softDepth(0.25)*(1.0-vS.w)*(1.0+0.45*vS.z);
  gl_FragColor = vec4(o*k, clamp(wide*f*0.60+core*f*0.3,0.0,0.75)*k);
}`;

const SEAL_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vUv; varying vec4 vCol; varying vec4 vS; varying float vT;
void main(){ vT = uTime-aAt.w; vUv = position.xy*2.0; vCol = aCol; vS = vec4(aSt.xyw, gone());
  if (vT < 0.0 || vS.w >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float s = 0.62+0.26*aSt.y; vec3 p = aAt.xyz + vec3(position.x,0.0,-position.y)*2.0*s; p.y += 0.09;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const SEAL_FRAG = /* glsl */ `varying vec2 vUv; varying vec4 vCol; varying vec4 vS; varying float vT;
void main(){
  float r = length(vUv), a = atan(vUv.y,vUv.x)/6.28318, tier = vS.y, seed = vS.x, on = 1.0-exp(-vT*5.0);
  float n = texture2D(uNoise, vec2(r*0.10-uTime*0.02+seed, a*2.0)).r;
  float pool = exp(-r*r*7.0)*0.9;
  float R = 0.80-0.12*exp(-vT*7.0), ring = exp(-pow((r-R)/0.022,2.0))*(0.35+0.65*smoothstep(0.35,0.65,n));
  float arcs = exp(-pow((r-0.62)/0.018,2.0))*step(fract(a*(2.0+tier)+uTime*0.07),0.62);
  float rays = pow(0.5+0.5*cos((a+uTime*0.018+seed)*6.28318*8.0),10.0)*smoothstep(0.98,0.10,r)*(0.6+0.4*sin(uTime*1.7+seed*30.0));
  float v = pool + step(0.5,tier)*ring*0.9 + step(1.5,tier)*arcs*0.9 + step(2.5,tier)*rays*0.75;
  gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0,0.95,0.88), 0.12*pool)*v*(1.5+0.35*tier)*on*(1.0-vS.w)*(1.0+0.5*vS.z)*softDepth(0.05), 0.0);
}`;

const MOTE_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vUv; varying vec4 vCol; varying float vA;
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){
  int id = gl_InstanceID % ${MOTES}; float s = aSt.x*91.7+float(id)*7.31, g = gone(), t = uTime-aAt.w; vUv = position.xy*2.0; vCol = aCol; vA = 0.0;
  if (g >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vec4 v; float sz;
  if (id == 0) { // glint on the item itself, brightest while it is in the air
    vec3 p = item(); p.y += 0.12; v = viewMatrix*vec4(p,1.0); v.xyz += normalize(-v.xyz)*0.35;
    float tw = pow(0.5+0.5*sin(uTime*1.9+aSt.x*50.0),6.0); vA = t < 0.0 ? 1.0 : 0.22+0.6*tw+0.8*exp(-t*6.0); sz = t < 0.0 ? 0.75 : 0.40+0.25*tw; vA = -vA*(1.0-g);
  } else {
    if (t < 0.0 || float(id) > aSt.y*3.0-1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
    float k = fract(h(s)+uTime*(0.20+0.22*h(s+1.0))), a = h(s+2.0)*6.283+uTime*0.7*(h(s+3.0)-0.5), rad = (0.16+0.42*h(s+4.0))*(1.0-0.5*k);
    vec3 p = aAt.xyz + vec3(cos(a)*rad, 0.1+k*(1.0+0.42*aCol.w), sin(a)*rad); v = viewMatrix*vec4(p,1.0); sz = 0.05+0.05*h(s+5.0);
    vA = smoothstep(0.0,0.12,k)*(1.0-k)*(1.0-g)*smoothstep(0.0,0.5,t);
  }
  v.xy += position.xy*sz*2.0; gl_Position = projectionMatrix*v;
}`;
const MOTE_FRAG = /* glsl */ `varying vec2 vUv; varying vec4 vCol; varying float vA;
void main(){ float r = length(vUv); vec3 hot = mix(vCol.rgb, vec3(1.0,0.96,0.9), 0.6);
  vec2 q = abs(vUv); float star = max(0.0,1.0-r)*(0.035/(q.x+0.035)+0.035/(q.y+0.035)) + exp(-r*r*16.0)*0.8;
  gl_FragColor = vec4(vA < 0.0 ? mix(vCol.rgb,hot,star)*star*-vA*3.2*softDepth(0.2) : hot*smoothstep(1.0,0.1,r)*vA*3.4*softDepth(0.1), 0.0); }`;

const DROP_LIGHT = /* glsl */ `${DROP_HEAD} varying vec3 vC, vCol, vRay; varying float vR;
void main(){
  float t = uTime-aAt.w, g = gone(), r = 1.5+0.55*aSt.y; if (g >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vCol = aCol.rgb*(0.55+0.55*aSt.y)*(t < 0.0 ? 0.6 : 1.0+1.7*exp(-t*5.0)+0.4*aSt.w)*(0.93+0.07*sin(uTime*2.6+aSt.x*20.0))*(1.0-g);
  vec3 c = item()+vec3(0.0,0.45,0.0); ${SPLASH_QUAD}
}`;

/** One item on the ground. Keep it to place a name label, and call `take` on pickup. */
export interface LootDrop {
  readonly rarity: Rarity;
  /** Where the item rests. */ readonly at: THREE.Vector3;
  /** False while the item is still flying out. */ landed(): boolean;
  /** 0 to 1: brightens the beam, for example as the hero comes close. */ focus: number;
  /** Folds the beam away and, if given a target, draws sparks to it. */ take(to?: THREE.Vector3): void;
}
interface Drop extends LootDrop { from: THREE.Vector3; thrown: number; down: number; seed: number; taken: number; burst: boolean; ember: number }

// ---------------------------------------------------------------- facade

const LIGHT_PUSH = 3.4, HEAVY_PUSH = 9.5; // m/s given to the camera

export interface ImpactOptions {
  /** Direction the blow travels; sparks fly on along it. */ dir?: THREE.Vector3;
  surface?: Surface;
  /** 1 is a normal hit; about 1.8 for a heavy or critical one. */ power?: number;
  /** Colour of the flash and sparks, in place of the surface's own. */ tint?: THREE.Color;
  /** Ground height below the hit, where sparks bounce. */ floor?: number;
}

export class CombatFx {
  /** Small camera offset from hits. Add it to the camera position; it settles by itself. */
  readonly kick = new THREE.Vector3();
  private kickVel = new THREE.Vector3();
  private time = 0;
  private r = rng(77);
  private trails: SwordTrail[] = [];
  private marks: Marks;

  private sp = { aPos: vec4s(SPRITES), aVel: vec4s(SPRITES), aCol: vec4s(SPRITES), aMisc: vec4s(SPRITES) };
  private li = { aPos: vec4s(SPLASHES), aVel: vec4s(SPLASHES) };
  private dr = { aFrom: vec4s(DROPS), aAt: vec4s(DROPS), aCol: vec4s(DROPS), aSt: vec4s(DROPS) };
  private mo = { aFrom: vec4s(DROPS, MOTES), aAt: vec4s(DROPS, MOTES), aCol: vec4s(DROPS, MOTES), aSt: vec4s(DROPS, MOTES) };
  private sprites: Quads; private lights: Quads; private dropQuads: Quads[]; private motes: Quads;
  private nextSprite = 0; private nextLight = 0; private spriteEnd = -1; private lightEnd = -1;
  private drops: Drop[] = [];

  constructor(private pipe: Pipeline, private fx: THREE.Scene) {
    this.marks = new Marks(fx);
    this.lights = new Quads(this.li, splash(pipe, /* glsl */ `attribute vec4 aPos, aVel; varying vec3 vC, vCol, vRay; varying float vR; // position+birth, colour+life
      void main(){ float k = (uTime-aPos.w)/abs(aVel.w); if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        float r = 2.9; vec3 c = aPos.xyz; vCol = aVel.rgb*pow(1.0-k,2.0); ${SPLASH_QUAD} }`), -2);
    this.sprites = new Quads(this.sp, glow(pipe, SPRITE_VERT, SPRITE_FRAG), 4);
    this.dropQuads = [
      new Quads(this.dr, splash(pipe, DROP_LIGHT), -1),
      new Quads(this.dr, glow(pipe, SEAL_VERT, SEAL_FRAG), 1),
      new Quads(this.dr, glow(pipe, BEAM_VERT, BEAM_FRAG), 2),
    ];
    this.motes = new Quads(this.mo, glow(pipe, MOTE_VERT, MOTE_FRAG), 2);
    fx.add(this.lights.mesh, this.sprites.mesh, this.motes.mesh, ...this.dropQuads.map((q) => q.mesh));
  }

  /** Makes a trail for one blade; the caller feeds it with `add` and `update` every frame. */
  trail(look: Partial<TrailLook> = {}): SwordTrail {
    const t = new SwordTrail(this.pipe, { ...EMBER, ...look });
    this.trails.push(t);
    this.fx.add(t.mesh);
    return t;
  }

  /** Flash, cut mark, sparks and debris where a blow lands. */
  impact(at: THREE.Vector3, o: ImpactOptions = {}) {
    const look = SURFACE[o.surface ?? 'metal'], S = o.tint ? { ...look, hot: o.tint } : look, pw = o.power ?? 1, floor = o.floor ?? at.y - 1, r = this.r;
    const dir = (o.dir ?? new THREE.Vector3(0, 0, 1)).clone().normalize(), v = new THREE.Vector3(), p = new THREE.Vector3();
    const heavy = pw > 1.4, amt = Math.sqrt(pw);
    const cone = (spread: number, speed: number, up: number) => v.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(spread).add(dir).normalize().multiplyScalar(speed).setY(v.y + up);
    // back to front: smoke, debris, sparks, then light
    for (let i = 0; i < S.dust * amt; i++) this.sprite(Kind.Puff, p.copy(at).addScaledVector(cone(1.4, 0.2, 0), 1), cone(1.2, 1.7 * amt, 0.5), 0.5 + r() * 0.5, S.smoke, (0.8 + r() * 0.7) * amt, floor, 4);
    for (let i = 0; i < S.chips * amt; i++) this.sprite(Kind.Chip, at, cone(1.1, 2.5 + r() * 4 * amt, 1.5 + r() * 2.5), 0.55 + r() * 0.5, S.chip, 0.05 + r() * r() * 0.14, floor, 1.6);
    for (let i = 0; i < S.sparks * amt; i++) this.sprite(Kind.Spark, at, cone(0.85, (4 + r() * r() * 13) * amt, r() * 3), 0.22 + r() * 0.42, S.hot, 0.035 + r() * 0.03, floor, 3.4);
    for (let i = 0; i < S.embers * amt; i++) this.sprite(Kind.Ember, at, cone(1.5, 1 + r() * 2.4, 0.6), 0.6 + r() * 0.7, S.hot, 0.06 + r() * 0.06, floor, 2.6);
    this.sprite(Kind.Ring, at, v.set(0, 0, 0), 0.22, S.hot, 1.5 * amt, floor, 1);
    this.sprite(Kind.Slash, at, dir, 0.17, S.hot, 1.9 * amt, floor, 1);
    if (!settings.calm) this.sprite(Kind.Flash, at, v.set(0, 0, 0), 0.13, S.hot, 1.9 * amt, floor, 1);
    if (heavy) this.sprite(Kind.GroundRing, p.set(at.x, floor + 0.06, at.z), v.set(0, 0, 0), 0.42, S.hot, 1.6 * amt, floor, 1);
    this.light(at, S.hot, 3 * amt, 0.24);
    if (!settings.calm) { // about 2.5 pixels for a normal blow and 7 for a heavy one at 1080p; blows that land together share one push
      const most = Math.max(this.kickVel.length(), heavy ? HEAVY_PUSH : LIGHT_PUSH);
      this.kickVel.addScaledVector(dir, heavy ? HEAVY_PUSH : LIGHT_PUSH).clampLength(0, most);
    }
  }

  /** A blow slips past: a thin ring of light and a few embers, with no flash, so it never looks like a hit. */
  slip(at: THREE.Vector3, floor: number) {
    const c = SURFACE.ember.hot, v = new THREE.Vector3(), r = this.r;
    this.sprite(Kind.Ring, at, v, 0.3, c, 2.6, floor, 1);
    this.sprite(Kind.GroundRing, v.set(at.x, floor + 0.06, at.z).clone(), v.set(0, 0, 0), 0.36, c, 1.5, floor, 1);
    for (let i = 0; i < 14; i++) { const a = r() * 6.283; this.sprite(Kind.Ember, at, v.set(Math.cos(a) * 2.6, 0.4 + r(), Math.sin(a) * 2.6), 0.4 + r() * 0.4, c, 0.07 + r() * 0.05, floor, 3); }
  }

  /** Embers rising from a spot, for things that burn. `count` can be a fraction: it becomes a chance. */
  embers(at: THREE.Vector3, count: number, o: { spread?: number; speed?: number; color?: THREE.Color; light?: number; size?: number; to?: THREE.Vector3 } = {}) {
    const r = this.r, c = o.color ?? SURFACE.ember.hot, spread = o.spread ?? 0.3, speed = o.speed ?? 0.8, p = new THREE.Vector3(), v = new THREE.Vector3();
    for (let n = Math.floor(count + r()); n > 0; n--) {
      const life = 0.35 + r() * 0.5;
      p.copy(at).add(v.set(r() - 0.5, 0, r() - 0.5).multiplyScalar(2 * spread));
      if (o.to) p.lerp(o.to, r()).y += r() * 0.15; // strung along a line instead
      this.sprite(Kind.Ember, p, v.set(r() - 0.5, 0.5 + r(), r() - 0.5).multiplyScalar(speed * 1.6), life, c, (0.10 + r() * 0.10) * (o.size ?? 1), at.y, 1.6);
    }
    if (o.light) this.light(p.copy(at).setY(at.y + 0.5), c, o.light, 0.35);
  }

  /** A ring of fire racing outward over the ground. */
  nova(at: THREE.Vector3, radius: number) {
    const v = new THREE.Vector3(), c = SURFACE.ember.hot, soft = c.clone().multiplyScalar(0.3), floor = at.y;
    this.sprite(Kind.GroundRing, v.copy(at).setY(floor + 0.08), new THREE.Vector3(), 0.45, soft, radius * 1.05, floor, 1);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * 6.283 + this.r() * 0.2, life = 0.3 + this.r() * 0.3, go = radius / life * 1.1;
      this.sprite(Kind.Ember, at.clone().setY(floor + 0.35), v.set(Math.cos(a) * go, 0.6 + this.r(), Math.sin(a) * go), life, c, 0.16 + this.r() * 0.12, floor, 1.5);
    }
    this.light(at.clone().setY(floor + 0.6), c, 1.6, 0.4);
  }

  /** Dust thrown outward along the ground: footfalls, landings, heavy blows. `reach` is roughly how far it rolls, in metres. */
  billow(at: THREE.Vector3, reach: number, amount = 10, color = SURFACE.stone.smoke) {
    const v = new THREE.Vector3(), p = new THREE.Vector3(), r = this.r;
    for (let i = 0; i < amount; i++) {
      const a = ((i + r()) / amount) * 6.283, s = reach * (1.6 + r() * 2);
      this.sprite(Kind.Puff, p.set(at.x + Math.cos(a) * reach * 0.25, at.y + 0.2 + r() * 0.3, at.z + Math.sin(a) * reach * 0.25), v.set(Math.cos(a) * s, 0.5 + r() * 0.8, Math.sin(a) * s), 0.7 + r() * 0.7, color, (0.6 + r() * 0.5) * Math.sqrt(reach), at.y, 3.2);
    }
  }

  /** One puff of smoke or steam drifting along `v`. */
  puff(at: THREE.Vector3, v: THREE.Vector3, life: number, size: number, color: THREE.Color) { this.sprite(Kind.Puff, at, v, life, color, size, at.y - 9, 1.2); }

  /** Pushes the camera for a moment, for heavy things that hit the ground rather than a target. */
  jolt(v: THREE.Vector3) { if (!settings.calm) this.kickVel.add(v); }

  /** A happy burst for finds: a fountain of sparks, drifting motes, a ring on the floor and light on everything near. */
  burst(at: THREE.Vector3, color: THREE.Color, power = 1, floor = at.y) {
    const r = this.r, v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 26 * power; i++) {
      const a = r() * 6.283, s = 0.6 + r() * 2.2;
      this.sprite(Kind.Spark, at, v.set(Math.cos(a) * s, 4 + r() * 5, Math.sin(a) * s), 0.6 + r() * 0.6, color, 0.035 + r() * 0.025, floor, 1.2);
    }
    for (let i = 0; i < 22 * power; i++) this.sprite(Kind.Ember, p.copy(at).add(v.set(r() - 0.5, r() * 0.3, r() - 0.5)), v.set((r() - 0.5) * 2.4, 0.8 + r() * 2.2, (r() - 0.5) * 2.4), 0.9 + r() * 1.1, color, 0.07 + r() * 0.07, floor, 1.8);
    this.sprite(Kind.GroundRing, p.set(at.x, floor + 0.07, at.z), v.set(0, 0, 0), 0.6, color, 1.9 * power, floor, 1);
    if (!settings.calm) this.sprite(Kind.Flash, at, v, 0.18, color, 2.0 * power, floor, 1);
    this.light(at, color, 3.2 * power, 0.9);
  }

  /** Soft dust, without the flash and sparks of a blow. */
  dust(at: THREE.Vector3, surface: Surface, amount: number, floor = at.y) {
    const r = this.r, v = new THREE.Vector3(), p = new THREE.Vector3(), S = SURFACE[surface];
    for (let i = 0; i < amount; i++) {
      const a = r() * 6.283, s = 0.5 + r() * 1.6;
      this.sprite(Kind.Puff, p.copy(at).add(v.set((r() - 0.5) * 0.5, r() * 0.4, (r() - 0.5) * 0.5)), v.set(Math.cos(a) * s, 0.5 + r() * 0.8, Math.sin(a) * s), 0.7 + r() * 0.6, S.smoke, 0.9 + r() * 0.8, floor, 3);
    }
  }

  /** Motes of light that fly from one place to another, to show what a switch belongs to. */
  stream(from: THREE.Vector3, to: THREE.Vector3, color: THREE.Color) {
    const r = this.r, v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      p.copy(from).add(v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.7));
      const life = 0.7 + r() * 0.7, drag = 1.4;
      v.copy(to).sub(p).multiplyScalar(drag / (1 - Math.exp(-drag * life)));
      this.sprite(Kind.Ember, p, v, life, color, 0.13 + r() * 0.1, to.y - 1, drag);
    }
  }

  /** Throws an item from a kill to where it will rest, then raises its beam. */
  loot(from: THREE.Vector3, at: THREE.Vector3, rarity: Rarity): LootDrop {
    if (this.drops.length === DROPS) this.drops.splice(Math.max(0, this.drops.findIndex((d) => RARITY[d.rarity].tier === 0)), 1); // oldest common goes first
    const down = this.time + FLIGHT;
    const d: Drop = {
      rarity, from: from.clone(), at: at.clone(), thrown: this.time, down, seed: this.r(), taken: 1e9, burst: false, ember: 0, focus: 0,
      landed: () => this.time >= down,
      take: (to) => {
        if (d.taken < 1e9) return;
        d.taken = this.time;
        sounds.play(`loot.take.${rarity}`, { at: d.at });
        const c = RARITY[rarity].color, n = 6 + RARITY[rarity].tier * 4, v = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          p.copy(d.at).add(v.set(this.r() - 0.5, this.r() * 1.2, this.r() - 0.5));
          const life = 0.28 + this.r() * 0.3;
          if (to) v.copy(to).sub(p).multiplyScalar(2.2 / (1 - Math.exp(-2.2 * life))); else v.set(0, 2, 0);
          this.sprite(Kind.Ember, p, v, life, c, 0.10 + this.r() * 0.08, d.at.y, 2.2);
        }
      },
    };
    this.drops.push(d);
    sounds.play('loot.toss', { at: from });
    return d;
  }

  /** Removes everything at once, for example when a level changes. */
  clear() {
    this.drops.length = 0;
    this.spriteEnd = this.lightEnd = -1;
    this.sp.aVel.array.fill(0); this.sp.aVel.needsUpdate = true;
    this.trails.forEach((t) => t.clear());
    this.kick.set(0, 0, 0); this.kickVel.set(0, 0, 0);
  }

  update(dt: number, time: number) {
    this.time = time;
    // critically damped spring
    const w = 26;
    this.kickVel.addScaledVector(this.kick, -w * w * dt).multiplyScalar(Math.exp(-2 * w * dt));
    this.kick.addScaledVector(this.kickVel, dt);

    this.drops = this.drops.filter((d) => time - d.taken < 0.4);
    const n = this.drops.length;
    this.marks.clear();
    for (const d of this.drops) if (time >= d.down && d.taken > time) this.marks.add('diamond', d.at.x, d.at.y + 0.1, d.at.z + 0.75, RARITY[d.rarity].tier); // in front of it, clear of its name
    this.marks.show();
    this.drops.forEach((d, i) => {
      const { color: c, beam, tier } = RARITY[d.rarity];
      const rows = { aFrom: [d.from.x, d.from.y, d.from.z, d.thrown], aAt: [d.at.x, d.at.y, d.at.z, d.down], aCol: [c.r, c.g, c.b, beam], aSt: [d.seed, tier, d.taken, d.focus] };
      for (const [k, v] of Object.entries(rows) as [keyof typeof rows, number[]][]) { this.dr[k].array.set(v, i * 4); this.mo[k].array.set(v, i * 4); }
      if (time < d.down) {
        const k = (time - d.thrown) / FLIGHT;
        for (d.ember += dt * (18 + tier * 14); d.ember > 1; d.ember--) {
          TMP.lerpVectors(d.from, d.at, k).y += 6 * k * (1 - k);
          this.sprite(Kind.Ember, TMP, TMP2.set(this.r() - 0.5, this.r() * 0.4, this.r() - 0.5), 0.3 + this.r() * 0.3, c, 0.09 + 0.05 * this.r(), d.at.y, 2);
        }
      } else if (!d.burst) {
        d.burst = true;
        sounds.play(`loot.land.${d.rarity}`, { at: d.at });
        if (d.rarity === 'legendary') mixer.duck('music', 3, 1.6);
        this.sprite(Kind.GroundRing, TMP.copy(d.at).setY(d.at.y + 0.07), TMP2.set(0, 0, 0), 0.4 + tier * 0.1, c, 0.7 + tier * 0.55, d.at.y, 1);
        for (let i = 0; i < tier * 7; i++) {
          const a = this.r() * 6.283, s = 1.5 + this.r() * 2.5;
          this.sprite(Kind.Spark, d.at, TMP2.set(Math.cos(a) * s, 2.5 + this.r() * 4, Math.sin(a) * s), 0.4 + this.r() * 0.4, c, 0.035 + this.r() * 0.02, d.at.y, 1.5);
        }
      }
    });
    if (n) for (const set of [this.dr, this.mo]) for (const a of Object.values(set)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    for (const q of this.dropQuads) { q.mesh.visible = n > 0; q.geo.instanceCount = n; }
    this.motes.mesh.visible = n > 0;
    this.motes.geo.instanceCount = n * MOTES;
    this.sprites.mesh.visible = time < this.spriteEnd;
    this.lights.mesh.visible = time < this.lightEnd;
    this.sprites.geo.instanceCount = SPRITES;
    this.lights.geo.instanceCount = SPLASHES;
  }

  private sprite(kind: Kind, p: THREE.Vector3, v: THREE.Vector3, life: number, c: THREE.Color, size: number, floor: number, drag: number) {
    const i = this.nextSprite, S = this.sp;
    this.nextSprite = (i + 1) % SPRITES;
    S.aPos.setXYZW(i, p.x, p.y, p.z, this.time);
    S.aVel.setXYZW(i, v.x, v.y, v.z, life);
    S.aCol.setXYZW(i, c.r, c.g, c.b, kind);
    S.aMisc.setXYZW(i, size, this.r(), floor + 0.02, drag);
    for (const a of Object.values(S)) a.needsUpdate = true;
    this.spriteEnd = Math.max(this.spriteEnd, this.time + life);
  }

  private light(p: THREE.Vector3, c: THREE.Color, power: number, life: number) {
    if (settings.calm) { power *= 0.35; life *= 1.8; } // a soft swell instead of a flash
    const i = this.nextLight;
    this.nextLight = (i + 1) % SPLASHES;
    this.li.aPos.setXYZW(i, p.x, p.y, p.z, this.time);
    this.li.aVel.setXYZW(i, c.r * power, c.g * power, c.b * power, life);
    this.li.aPos.needsUpdate = this.li.aVel.needsUpdate = true;
    this.lightEnd = Math.max(this.lightEnd, this.time + life);
  }
}
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3();
