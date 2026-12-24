import * as THREE from 'three';
import { settings } from '../game/settings';
import { U } from '../render/material';
import { mixer } from '../audio/mixer';
import { sounds } from '../audio/sounds';
import type { Pipeline } from '../render/pipeline';
import { Marks } from './marks';
import { CELLS, PAINT, PAINT_GLSL } from './paint';
import { stillAir } from '../render/draft';
import { calmRoad, LASTS, shakeRoad } from './quake';
import { Scars } from './scars';
import { rng } from './layout';
import { TouchFx, type TouchKind } from './touchfx';
import type { Fighter } from '../game/combat';
import { floorAt } from '../game/ground';

// Combat and loot effects. Everything is drawn in the glow layer, after the mist.
// All motion runs on the GPU from a birth time, so the CPU only touches a buffer when something new happens,
// and a system with nothing alive is hidden and costs nothing.

export type Rarity = 'common' | 'magic' | 'rare' | 'legendary';
export type Surface = 'metal' | 'stone' | 'leaf' | 'ember' | 'arcane' | 'wood' | 'clay' | 'ice' | 'lily' | 'petal';

/**
 * One table for finds, so light, name labels and icons always agree. `beam` is the height of the light behind it in metres, 0 for none. `flight` seconds in
 * the air and `arc` metres it is thrown up: the better the find, the longer it can be followed.
 */
export const RARITY: Record<Rarity, { css: string; color: THREE.Color; beam: number; tier: number; flight: number; arc: number }> = {
  common: { css: '#e9dfd2', color: new THREE.Color(0.80, 0.74, 0.66), beam: 0, tier: 0, flight: 0.46, arc: 1.2 },
  magic: { css: '#7fb2ff', color: new THREE.Color(0.08, 0.32, 1.0), beam: 0, tier: 1, flight: 0.5, arc: 1.5 },
  rare: { css: '#c79bff', color: new THREE.Color(0.36, 0.10, 1.0), beam: 4.8, tier: 2, flight: 0.6, arc: 1.9 },
  legendary: { css: '#ffc14d', color: new THREE.Color(1.0, 0.33, 0.03), beam: 7.4, tier: 3, flight: 0.8, arc: 2.8 },
};
/** Seconds between a legendary find's landing and the light that opens behind it. */
const BREATH = 0.45;

/** `fire`: painted bursts of flame. `shards`: glowing splinters. `leaves`: drift down and lie still. `chips` are cut stone, wood or clay in the `chip` colour. */
interface SurfaceLook { hot: THREE.Color; sparks: number; embers: number; chips: number; leaves: number; shards: number; fire: number; dust: number; chip: THREE.Color; smoke: THREE.Color }
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const MEND = new THREE.Color(1.5, 0.22, 0.2); // red like the health glass, and unlike the pink of danger
const SURFACE: Record<Surface, SurfaceLook> = {
  metal: { hot: C(1.0, 0.27, 0.035), sparks: 24, embers: 5, chips: 0, leaves: 0, shards: 0, fire: 2, dust: 1, chip: C(0.1, 0.1, 0.1), smoke: C(0.22, 0.135, 0.11) },
  stone: { hot: C(1.0, 0.30, 0.05), sparks: 9, embers: 3, chips: 14, leaves: 0, shards: 0, fire: 1, dust: 4, chip: C(0.36, 0.26, 0.24), smoke: C(0.42, 0.29, 0.25) },
  leaf: { hot: C(1.0, 0.27, 0.035), sparks: 6, embers: 5, chips: 0, leaves: 11, shards: 0, fire: 1, dust: 1, chip: C(0.62, 0.15, 0.025), smoke: C(0.40, 0.25, 0.15) },
  wood: { hot: C(1.0, 0.34, 0.07), sparks: 3, embers: 2, chips: 20, leaves: 0, shards: 0, fire: 0, dust: 4, chip: C(0.42, 0.22, 0.10), smoke: C(0.46, 0.33, 0.22) },
  clay: { hot: C(1.0, 0.45, 0.16), sparks: 3, embers: 1, chips: 18, leaves: 0, shards: 0, fire: 0, dust: 4, chip: C(0.12, 0.34, 0.35), smoke: C(0.48, 0.36, 0.30) },
  ember: { hot: C(1.0, 0.24, 0.03), sparks: 12, embers: 14, chips: 0, leaves: 0, shards: 0, fire: 2, dust: 1, chip: C(0.1, 0.1, 0.1), smoke: C(0.20, 0.12, 0.12) },
  ice: { hot: C(0.20, 0.52, 1.0), sparks: 8, embers: 2, chips: 6, leaves: 0, shards: 9, fire: 0, dust: 4, chip: C(0.46, 0.70, 0.86), smoke: C(0.60, 0.70, 0.86) },
  lily: { hot: C(0.40, 1.0, 0.26), sparks: 5, embers: 3, chips: 0, leaves: 13, shards: 0, fire: 0, dust: 2, chip: C(0.17, 0.44, 0.16), smoke: C(0.32, 0.48, 0.48) },
  petal: { hot: C(1.0, 0.58, 0.18), sparks: 5, embers: 6, chips: 0, leaves: 15, shards: 0, fire: 0, dust: 1, chip: C(0.50, 0.48, 0.88), smoke: C(0.42, 0.42, 0.64) },
  arcane: { hot: C(0.40, 0.13, 1.0), sparks: 9, embers: 10, chips: 0, leaves: 0, shards: 9, fire: 1, dust: 1, chip: C(0.1, 0.1, 0.1), smoke: C(0.20, 0.13, 0.32) },
};

/** What a heavy blow throws up from the ground of each map: fallen leaves or petals, or lumps of snow and sand, and the dust between them. */
interface Litter { leaf: THREE.Color | null; lump: THREE.Color; dust: THREE.Color }
const LITTER: Record<string, Litter> = {
  autumn: { leaf: C(0.66, 0.17, 0.03), lump: C(0.36, 0.26, 0.24), dust: C(0.44, 0.29, 0.21) },
  bellfrost: { leaf: null, lump: C(0.82, 0.88, 1.0), dust: C(0.74, 0.82, 0.98) },
  moonwater: { leaf: C(0.52, 0.50, 0.42), lump: C(0.34, 0.36, 0.38), dust: C(0.30, 0.34, 0.36) },
  reach: { leaf: null, lump: C(0.72, 0.42, 0.20), dust: C(0.74, 0.47, 0.25) },
  glasswood: { leaf: C(0.60, 0.30, 0.05), lump: C(0.34, 0.24, 0.40), dust: C(0.30, 0.22, 0.34) },
};

const HEAD = /* glsl */ `
uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uAirlit;
${PAINT_GLSL}
float viewZ(float d){ float n=uNF.x,f=uNF.y; return n*f/(f-d*(f-n)); }
float worldZ(){ return viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r); }
float softDepth(float fade){ return clamp((worldZ()-viewZ(gl_FragCoord.z))/fade, 0.0, 1.0); }
`;

/** Glow with an optional body: rgb is added, alpha hides what is behind, so effects still read over bright ground. */
function glow(pipe: Pipeline, vert: string, frag: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uPaint: PAINT, uAirlit: U.uAirlit },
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

const enum Kind { Spark, Ember, Flash, Slash, Ring, Puff, GroundRing, Chip, Fire, Flame, Leaf, Shard, Thrust }
const SPRITES = 1536, SPLASHES = 24;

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
  } else if (vKind == ${Kind.Shard}) {
    p = viewMatrix*vec4(fly(t, v), 1.0); float a = aMisc.y*40.0 + t*(6.0+aMisc.y*9.0)*(v.y == 0.0 ? 0.0 : 1.0), c = cos(a), n = sin(a);
    p.xy += mat2(c,n,-n,c)*(q*vec2(0.42,1.5))*s*(1.0-smoothstep(0.6,1.0,k));
  } else if (vKind == ${Kind.Leaf}) { // thrown up, then it sails down and lies still
    float m = aMisc.y, e = 1.0-exp(-aMisc.w*t); vec3 c = aPos.xyz + aVel.xyz*e/aMisc.w; float fall = max(0.0, t-0.18)*(0.8+0.7*fract(m*7.3)), air = c.y-fall-aMisc.z;
    float on = step(0.0, air), sail = min(t, (c.y-aMisc.z)/(0.8+0.7*fract(m*7.3))+0.18)*(2.6+2.0*m)+m*40.0; c.y = aMisc.z+max(air,0.0); c.xz += 0.28*vec2(sin(sail), cos(sail*0.8))*smoothstep(0.0,0.5,t);
    float a = m*50.0 + sail*0.7, n = sin(a), o = cos(a); q.y *= mix(0.62, 0.30+0.70*abs(sin(sail*1.4)), on); vSeed = m;
    p = viewMatrix*vec4(c,1.0); p.xy += mat2(o,n,-n,o)*q*s*(1.0-smoothstep(0.8,1.0,k));
  } else if (vKind == ${Kind.Flame}) {
    vec3 c = aPos.xyz + aVel.xyz*(1.0-exp(-aMisc.w*t))/aMisc.w; float b = smoothstep(0.0,0.14,k)*(1.0-0.45*k*k), m = aMisc.y;
    p = viewMatrix*vec4(c,1.0); q.x *= m > 0.5 ? -0.86 : 0.86; p.xy += vec2(q.x*(0.75+0.25*b), (q.y+0.34)*b*(0.85+0.3*fract(m*9.0)))*s;
  } else if (vKind == ${Kind.Thrust}) { // a lance of light from aPos along aVel, drawn on the plane that faces the camera
    vec3 a = (viewMatrix*vec4(aPos.xyz,1.0)).xyz, b = (viewMatrix*vec4(aPos.xyz+aVel.xyz,1.0)).xyz; vec2 d = normalize(b.xy-a.xy+1e-5);
    p = vec4(mix(a, b, (q.x+0.5)*min(1.0, 0.65+k*4.0)), 1.0); p.xy += vec2(-d.y,d.x)*q.y*s; p.xyz += normalize(-p.xyz)*0.4;
  } else if (vKind == ${Kind.Ember}) {
    vec3 c = aPos.xyz + aVel.xyz*(1.0-exp(-aMisc.w*t))/aMisc.w; c.y += t*t*0.35; c.xz += 0.16*t*vec2(sin(t*5.0+aMisc.y*40.0), cos(t*4.1+aMisc.y*63.0));
    p = viewMatrix*vec4(c,1.0); p.xy += q*s*(1.0-k);
  } else if (vKind == ${Kind.GroundRing}) {
    p = viewMatrix*vec4(aPos.xyz + vec3(q.x,0.0,-q.y)*s*2.0, 1.0);
  } else {
    vec3 c = aPos.xyz;
    if (vKind == ${Kind.Puff} || vKind == ${Kind.Fire}) c += aVel.xyz*(1.0-exp(-aMisc.w*t))/aMisc.w;
    p = viewMatrix*vec4(c,1.0);
    if (vKind != ${Kind.Puff}) p.xyz += normalize(-p.xyz)*0.7; // clear of the surface that was hit
    vec2 ax = vec2(1.0,0.0);
    if (vKind == ${Kind.Slash}) { vec2 w = (viewMatrix*vec4(aVel.xyz,0.0)).xy; ax = length(w) > 1e-3 ? normalize(w) : ax; q *= vec2(0.95+0.45*k, 0.26); }
    if (vKind == ${Kind.Flash}) { float a = aMisc.y*6.2831; vec2 w = (viewMatrix*vec4(aVel.xyz,0.0)).xy; ax = length(w) > 1e-3 ? normalize(w) : vec2(cos(a),sin(a)); q *= 0.65+0.5*sqrt(k); }
    if (vKind == ${Kind.Puff}) { float a = (aMisc.y-0.5)*(1.8+k); ax = vec2(cos(a),sin(a)); q *= 0.75+0.75*sqrt(k); } // turned a little only: its light comes from above
    if (vKind == ${Kind.Fire}) { float a = (aMisc.y-0.5)*1.8; ax = vec2(cos(a),sin(a)); }
    p.xy += mat2(ax.x,ax.y,-ax.y,ax.x)*q*s;
  }
  gl_Position = projectionMatrix*p;
}`;

const SPRITE_FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vCol; varying float vK, vSeed; flat varying int vKind;
void main(){
  float r = length(vUv), k = vK, f = 1.0-k; vec3 c = vCol.rgb, hot = sqrt(c); vec4 o = vec4(0.0);
  float first = vSeed > 0.5 ? ${CELLS.burst}.0 : ${CELLS.burst2}.0; vec2 uv = vUv*0.5+0.5;
  if (vKind == ${Kind.Fire}) {
    vec3 d = play(first, k*0.94+0.05, uv); vec3 ash = vec3(0.150,0.088,0.070)*(0.35+1.5*d.b)*mix(uAirlit, vec3(1.0), 0.35);
    float cool = smoothstep(0.28,0.10,d.r);
    o = vec4(mix(burn(d.r*0.84, c)*(0.72+0.56*d.b), ash, cool), 1.0)*d.g*mix(1.0, 0.50*smoothstep(1.0,0.45,k), cool)*softDepth(0.35);
  } else if (vKind == ${Kind.Flame}) {
    vec3 d = tongue(uTime*1.25+vSeed*7.0, uv); float a = smoothstep(k*k*0.9, k*k*0.9+0.22, d.g);
    o = vec4(burn(d.r*(1.0-0.45*k)+0.10*a, c)*(0.75+0.5*d.b), 0.85)*a*softDepth(0.12);
  } else if (vKind == ${Kind.Spark}) {
    float w = smoothstep(1.0,0.15,abs(vUv.y))*smoothstep(-1.0,0.7,vUv.x)*smoothstep(1.0,0.8,vUv.x), h = w*(0.35+0.75*pow(f,0.7))*(0.55+0.45*smoothstep(-0.8,0.9,vUv.x));
    o = vec4(burn(h, c)*1.5, 0.8)*smoothstep(0.05,0.3,w)*smoothstep(0.0,0.25,f)*softDepth(0.06);
  } else if (vKind == ${Kind.Ember}) {
    float w = smoothstep(1.0,0.1,r), tw = 0.75+0.25*sin(uTime*21.0+vSeed*60.0);
    o = vec4(burn(w*(0.45+0.55*f)*tw, c)*1.4, 0.5*w)*smoothstep(0.0,0.35,w)*min(1.0,f*2.5)*softDepth(0.08);
  } else if (vKind == ${Kind.Chip}) {
    // a cut stone or splinter: three flat faces under one light
    float m = vSeed*17.0, cut = max(abs(vUv.x)*0.92+vUv.y*(0.35+0.3*fract(m)), max(abs(vUv.y)*0.95-vUv.x*0.25, -vUv.y*0.6+vUv.x*0.8)); if (cut > 0.85) discard;
    float face = vUv.y > vUv.x*0.6+0.12 ? 1.5 : vUv.x > 0.05 ? 0.42 : 0.85;
    o = vec4(c*face*mix(uAirlit, vec3(1.0), 0.25), 1.0)*softDepth(0.03);
  } else if (vKind == ${Kind.Shard}) {
    float d = abs(vUv.x)*(1.0+0.5*vUv.y)+abs(vUv.y); if (d > 1.0) discard;
    float side = vUv.x > 0.0 ? 0.42 : 0.68, rim = smoothstep(0.72,0.95,d);
    o = vec4(burn((side+0.30*rim)*(0.75+0.25*f), c), 0.92)*softDepth(0.04);
  } else if (vKind == ${Kind.Leaf}) {
    float x = vUv.x, w = 0.56*(1.0-x*x)*(1.0-0.35*x)*(0.88+0.12*cos(x*24.0)), a = smoothstep(0.10,-0.04,abs(vUv.y)-w), vein = smoothstep(0.10,0.0,abs(vUv.y));
    vec3 leaf = c*mix(vec3(0.62,0.50,0.55), vec3(1.25,1.65,1.35), fract(vSeed*13.7)); // each its own shade
    o = vec4(leaf*(vUv.y > 0.0 ? 1.15 : 0.72)*(1.0+0.5*vein)*mix(uAirlit, vec3(1.0), 0.2), 1.0)*a*softDepth(0.04);
  } else if (vKind == ${Kind.Flash}) {
    // fire torn open by a blow: one long ray the way it went, a shorter one to each side and a stub behind, never two alike
    float a = atan(vUv.y,vUv.x), edge = 0.0;
    for (int i = 0; i < 4; i++) {
      float m = fract(vSeed*(7.3+5.1*float(i))), at = i==0 ? 0.24*(m-0.5) : i==1 ? 0.65+0.55*m : i==2 ? -0.75-0.70*m : 2.7+0.9*m, len = i==0 ? 1.0 : i==3 ? 0.26+0.16*m : 0.42+0.30*m;
      float off = abs(atan(sin(a-at),cos(a-at))); edge = max(edge, len/(1.0+off*(9.0+7.0*m)*len)); // straight edges that meet in a point
    }
    edge *= 0.55+0.45*sqrt(f); float h = clamp((edge-r)/max(edge,0.05), 0.0, 1.0);
    o = vec4(burn(0.34+0.62*h*h, c)*1.15, 0.85)*smoothstep(0.0,0.08,h)*f*softDepth(0.3) + vec4(c*pow(max(0.0,1.0-r),3.0)*0.35*f, 0.0);
  } else if (vKind == ${Kind.Slash} || vKind == ${Kind.Thrust}) {
    // one stroke of a dry brush: bright along the middle, ragged at its ends
    float thrust = vKind == ${Kind.Thrust} ? 1.0 : 0.0, x = vUv.x, y = vUv.y, n = texture2D(uNoise, vec2(x*0.30+vSeed*5.0, y*0.45+vSeed)).r, m = texture2D(uNoise, vec2(x*0.12+vSeed*3.0, y*1.6)).g;
    float side = vSeed > 0.5 ? -1.0 : 1.0, g = clamp(x*0.5+0.5, 0.0, 1.0); y -= mix((x*x-0.35)*side*0.9, 0.0, thrust); // bent like the cut that made it
    float w = mix(1.75*pow(g,1.7)*pow(1.0-g,0.55), // thin where it came from, full near its end
      pow(smoothstep(-1.0,0.35,x),2.0)*sqrt(clamp((1.0-x)/0.65,0.0,1.0))*0.8, thrust)*(1.0-k*k*0.8); y += (n-0.5)*0.25*(1.0-thrust);
    float in_ = clamp(1.0-abs(y)/max(w*0.62,1e-3), 0.0, 1.0), dry = smoothstep(k*1.05-0.25, k*1.05, m*0.75+in_*0.45);
    float lead = smoothstep(-0.2,0.85,y*side/max(w*0.62,1e-3)), heat = mix(0.24+0.22*in_+0.62*lead*lead*g, 0.30+in_*(0.72-0.35*k), thrust); // only the leading edge is nearly white
    o = vec4(burn(heat-k*0.25, c), 0.85)*smoothstep(0.0,0.14,in_)*dry*softDepth(0.25);
  } else if (vKind == ${Kind.Ring}) {
    float R = 0.25+0.68*(1.0-pow(f,3.0)), n = texture2D(uNoise, vec2(atan(vUv.y,vUv.x)*0.32, vSeed)).r, w = 0.075*f+0.012;
    float d = (r-R)/w; o = vec4(burn(0.75*exp(-d*d)+0.1,c),0.4)*exp(-d*d)*smoothstep(k*0.75,k*0.75+0.3,n+0.12)*f*softDepth(0.25);
  } else if (vKind == ${Kind.GroundRing}) {
    // a wave of pressure: a firm lip in front, brushed streaks dragged behind it
    float R = 0.10+0.84*(1.0-pow(f,3.0)), an = atan(vUv.y,vUv.x)*0.15915, n = texture2D(uNoise, vec2(an*3.0, vSeed+r*0.10)).r, m = texture2D(uNoise, vec2(an*9.0, vSeed+r*0.16)).g;
    float d = R-r+(n-0.5)*0.07, lip = smoothstep(0.0,0.02,d)*exp(-max(d,0.0)*(16.0+20.0*k)), drag = step(0.0,d)*exp(-max(d,0.0)*4.5)*smoothstep(0.35,0.75,m*0.6+n*0.5);
    float a = clamp(lip+0.75*drag,0.0,1.0)*smoothstep(k*0.9-0.25,k*0.9+0.1,n*0.7+m*0.4)*f;
    o = vec4(burn(0.30+0.55*lip+0.2*drag-0.25*k, c), 0.55)*a*softDepth(0.10);
  } else { // smoke and dust: the later drawings of a burst, without its heat
    vec3 d = play(first, 0.36+0.40*k, uv); float n = texture2D(uNoise, vUv*0.22+vSeed*7.0).r, a = d.g*smoothstep(0.0,0.10,k)*smoothstep(1.0,0.25,k+(n-0.5)*0.5)*0.48*softDepth(0.45);
    o = vec4(c*c/max(c.r,max(c.g,c.b))*(0.40+1.35*d.b)*(1.0+0.30*vUv.y)*mix(uAirlit, vec3(dot(uAirlit, vec3(0.333))), 0.7), 1.0)*a; // keeps the colour of the ground it came from
  }
  gl_FragColor = o;
}`;

// ---------------------------------------------------------------- sword trail

export interface TrailLook {
  /** Light at the cutting edge. */ edge: THREE.Color;
  /** Colour the sweep cools to. */ tail: THREE.Color;
  /** Seconds a slice of the sweep stays visible. */ life: number;
  /** Where the sweep begins along the blade: 0 at the guard, near 1 only at the point. */ wide: number;
}

const SAMPLES = 64, SUB = 4, GAP = 1 / 240;

const FIRE = new THREE.Color(1.0, 0.27, 0.035), COAL = new THREE.Color(0.95, 0.09, 0.015);
/** How each kind of blade cuts the air. */
export const TRAILS = {
  greatsword: { edge: FIRE, tail: COAL, life: 0.24, wide: 0.22 },
  /** Heavy: the whole blade drags fire, and it hangs. */
  cleaver: { edge: new THREE.Color(1.0, 0.20, 0.03), tail: new THREE.Color(0.75, 0.06, 0.02), life: 0.34, wide: 0.05 },
  /** Quick: a bright line and gone. */
  longblade: { edge: new THREE.Color(1.0, 0.40, 0.09), tail: FIRE, life: 0.15, wide: 0.62 },
} satisfies Record<string, TrailLook>;
const EMBER: TrailLook = TRAILS.greatsword;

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
  private paint: Record<string, THREE.IUniform>;

  constructor(pipe: Pipeline, public look: TrailLook = EMBER) {
    const g = new THREE.BufferGeometry();
    for (const a of [this.pos, this.dat, this.idx]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aD', this.dat);
    g.setIndex(this.idx);
    const m = glow(pipe, /* glsl */ `attribute vec4 aD; varying vec4 vD; void main(){ vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, /* glsl */ `
      varying vec4 vD; uniform vec3 uEdge, uTail; uniform float uLife, uWide; // across (0 guard, 1 tip), birth, strength, distance swept
      void main(){
        float v = vD.x, a = clamp((uTime-vD.y)/uLife, 0.0, 1.0), f = 1.0-a;
        // brush strokes run along the sweep, and its inner side breaks into licks of fire that trail behind
        float n1 = texture2D(uNoise, vec2(vD.w*0.05, v*0.95)).g, n2 = texture2D(uNoise, vec2(vD.w*0.16+0.37, v*2.1)).r, lick = texture2D(uNoise, vec2(vD.w*0.20-uTime*0.5, v*0.35-uTime*0.7)).r;
        float inner = mix(uWide, 0.93, pow(a,0.62)) + (lick-0.5)*(0.30+0.45*a), in_ = (v-inner)/max(1.0-inner,0.08);
        float shape = smoothstep(0.0, 0.16, in_)*smoothstep(1.0, 0.985, v)*smoothstep(a*1.05-0.30, a*1.05, n1*0.6+n2*0.3+v*0.25);
        float edge = smoothstep(0.90, 0.955, v), h = 0.16 + 0.44*f*in_ + (n1*0.6+n2*0.4-0.5)*0.62*(1.0-edge) + edge*(0.42*f+0.12) - a*0.20 + exp(-a*10.0)*0.16;
        h = mix(h, floor(h*7.0+0.5)/7.0, 0.45); // steps of tone, as if laid down with a brush
        h *= 0.80; // the sweep stays a step darker than what it hits: the blow is the bright moment, not the air before it
        float k = vD.z*shape*softDepth(0.12);
        gl_FragColor = vec4(burn(h, mix(uTail, uEdge, f))*(0.68+0.22*edge), clamp(0.32+0.38*in_*f+0.3*edge, 0.0, 0.85)*mix(0.72,1.0,edge))*k;
      }`);
    Object.assign(m.uniforms, { uEdge: { value: look.edge }, uTail: { value: look.tail }, uLife: { value: look.life }, uWide: { value: look.wide } });
    this.paint = m.uniforms;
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

  /** Another blade is in hand. */
  restyle(look: TrailLook) { this.look = look; this.paint.uEdge.value = look.edge; this.paint.uTail.value = look.tail; this.paint.uLife.value = look.life; this.paint.uWide.value = look.wide; }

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

// The find comes first: all its light stands behind it as seen by the camera, and nothing bright is ever drawn across it.
const DROPS = 48, MOTES = 9;

// where the item is now: thrown from aFrom at aFrom.w, resting at aAt from aAt.w on
const DROP_HEAD = /* glsl */ `
attribute vec4 aFrom, aAt, aCol, aSt; // start+time thrown, rest+time landed, colour+beam height, seed+tier+time taken+focus
const float ARC[4] = float[4](${Object.values(RARITY).map((o) => o.arc.toFixed(2)).join(', ')});
vec3 item(float late){ float k = clamp((uTime-late-aFrom.w)/max(aAt.w-aFrom.w,1e-3), 0.0, 1.0); vec3 p = mix(aFrom.xyz, aAt.xyz, k); p.y += 4.0*k*(1.0-k)*ARC[int(aSt.y+0.5)]; return p; }
float gone(){ return clamp((uTime-aSt.z)/0.35, 0.0, 1.0); }
float awake(){ return uTime-aAt.w-(aSt.y > 2.5 ? ${BREATH.toFixed(2)} : 0.06); } // seconds since its light opened
vec3 behind(){ return normalize(vec3(aAt.x-cameraPosition.x, 0.0, aAt.z-cameraPosition.z)); }
`;

const BEAM_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vUv; varying vec4 vCol; varying vec4 vS; varying float vT;
void main(){
  float t = awake(), g = gone(), H = aCol.w, open = aSt.y > 2.5 ? exp(-t*2.6) : 0.4*exp(-t*5.0); vUv = vec2(position.x*2.0, position.y+0.5); vCol = aCol; vS = vec4(aSt.xyw, g); vT = open;
  if (t < 0.0 || H <= 0.0 || g >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  H *= 1.0-exp(-t*7.0);
  vec3 b = behind(), side = vec3(-b.z,0.0,b.x);
  float w = (aSt.y > 2.5 ? 0.62 : 0.40)*(1.0+1.3*open+0.2*aSt.w)*(1.0-g);
  vec3 p = aAt.xyz + b*0.62 + side*vUv.x*w + vec3(0.0, vUv.y*H*(1.0+g*0.6), 0.0);
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const BEAM_FRAG = /* glsl */ `varying vec2 vUv; varying vec4 vCol; varying vec4 vS; varying float vT;
void main(){
  float x = abs(vUv.x), y = vUv.y, seed = vS.x*9.0, f = pow(1.0-y, 1.4);
  float n = texture2D(uNoise, vec2(vUv.x*0.16+seed, y*0.10-uTime*0.10)).g, m = texture2D(uNoise, vec2(vUv.x*0.42+seed*1.7, y*0.05-uTime*0.16)).r;
  float streak = smoothstep(0.40,0.85,n)*0.8 + smoothstep(0.52,0.92,m)*1.2;
  float wide = exp(-x*x*5.0)*(1.0-x*x), core = exp(-x*x*90.0)*(0.88+0.12*sin(uTime*2.6+seed*20.0));
  vec3 c = vCol.rgb, hot = mix(c, vec3(1.0,0.92,0.84), 0.16);
  vec3 o = (c*wide*(0.40+0.75*streak) + hot*core*0.95)*f*(1.0+1.5*vT);
  float k = softDepth(0.25)*(1.0-vS.w)*(1.0+0.35*vS.z);
  gl_FragColor = vec4(o*k, clamp((wide*0.62+core*0.25)*f,0.0,0.75)*k); // it covers a little of what is behind it, so its colour also holds in full sun
}`;

const SEAL_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vP, vB; varying vec4 vCol; varying vec4 vS; varying float vT, vDown;
void main(){ vT = awake(); vDown = uTime-aAt.w; vCol = aCol; vS = vec4(aSt.xyw, gone()); vB = behind().xz;
  float R = aSt.y > 2.5 ? 3.4 : 1.3; vP = vec2(position.x,-position.y)*2.0*R; vec3 p = aAt.xyz + vec3(vP.x,0.09,vP.y);
  gl_Position = aSt.y < 0.5 || vS.w >= 1.0 || (vT < 0.0 && aSt.y < 2.5) ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const SEAL_FRAG = /* glsl */ `varying vec2 vP, vB; varying vec4 vCol; varying vec4 vS; varying float vT, vDown;
void main(){ // in metres. Light on the ground beside and behind the find; under it the ground stays as it is
  float r = length(vP), tier = vS.y, on = 1.0-exp(-max(vT,0.0)*5.0), back = 0.35+0.65*smoothstep(-0.5,0.9,dot(vP/max(r,1e-3),vB));
  float a = atan(vP.y,vP.x)/6.28318, n = texture2D(uNoise, vec2(a*3.0+vS.x, r*0.12-uTime*0.02)).r, m = texture2D(uNoise, vP*0.22+vS.x*3.0).g;
  float pool = smoothstep(0.10,0.55,r)*exp(-r*r*(tier > 2.5 ? 0.75 : 1.7))*back*(0.75+0.5*m)*(tier < 1.5 ? 0.85*smoothstep(0.25,0.6,m+0.35*n) : 0.42);
  float rim = step(1.5,tier)*exp(-pow((r-0.86-0.06*n)/0.022,2.0))*smoothstep(0.38,0.62,n)*back*0.55;
  // light runs out over the ground in a few long, uneven tongues, then draws back
  float grown = 1.0-exp(-max(vT,0.0)*4.0), tongue = texture2D(uNoise, vec2(a+vS.x*7.0, 0.31)).r, far = (0.7+3.4*smoothstep(0.42,0.75,tongue))*grown;
  float rays = step(2.5,tier)*smoothstep(0.40,0.72,tongue)*(0.45+0.9*m)*smoothstep(0.3,0.8,r)*pow(clamp(1.0-r/max(far,0.01),0.0,1.0),1.3)*back*1.7*exp(-max(vT,0.0)*1.5);
  float hush = tier > 2.5 ? smoothstep(-0.28,0.02,vDown)*mix(0.14,0.42,smoothstep(1.7,0.5,vDown))*smoothstep(3.3,0.5,r) : 0.0; // the ground around holds its breath
  hush = max(hush, 0.30*on*smoothstep(1.0,0.25,r)); // and a little shade under every find, so white mail stands out on snow
  gl_FragColor = vec4(vCol.rgb*(pool+rim+rays)*on*(1.0+0.5*vS.z), hush)*(1.0-vS.w)*softDepth(0.05);
}`;

const MOTE_VERT = /* glsl */ `${DROP_HEAD} varying vec2 vUv; varying vec4 vCol; varying float vA;
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){
  int id = gl_InstanceID % ${MOTES}; float s = aSt.x*91.7+float(id)*7.31, g = gone(), down = uTime-aAt.w, t = awake(), tier = aSt.y; vUv = position.xy*2.0; vCol = aCol; vA = 0.0;
  vec4 v; float sz; gl_Position = vec4(2.0,2.0,2.0,1.0);
  if (g >= 1.0 || tier < 0.5) return;
  if (down < 0.0) { // in the air: a tail of light that follows the find
    if (id > 5) return;
    float i = float(id)+1.0; v = viewMatrix*vec4(item(0.022*i)+vec3(0.0,0.15,0.0),1.0); v.xyz += normalize(v.xyz)*0.35; sz = (0.15+0.05*tier)*(1.0-0.12*i); vA = 0.55*(1.0-i/7.0)*smoothstep(0.0,0.05,uTime-aFrom.w-0.022*i);
  } else if (tier < 1.5) { // now and then a glint runs along its edge
    float u = fract((down-0.25)/2.1)*2.1/0.42; if (id > 0 || u > 1.0 || down < 0.25) return;
    v = viewMatrix*vec4(aAt.xyz+vec3(0.0,0.30,0.0),1.0); v.xy += vec2(-0.55+1.1*u, 0.10+0.12*u); v.xyz += normalize(-v.xyz)*0.5; sz = 0.34*sin(u*3.1416); vA = -0.8*sin(u*3.1416)*(1.0-g);
  } else {
    if (t < 0.0 || float(id) > tier*2.0) return;
    float k = fract(h(s)+uTime*(0.16+0.16*h(s+1.0))), a = h(s+2.0)*6.283+uTime*0.7*(h(s+3.0)-0.5), rad = (0.16+0.30*h(s+4.0))*(1.0-0.5*k);
    v = viewMatrix*vec4(aAt.xyz + behind()*0.62 + vec3(cos(a)*rad, 0.1+k*(1.0+0.42*aCol.w), sin(a)*rad),1.0); sz = 0.04+0.04*h(s+5.0);
    vA = smoothstep(0.0,0.12,k)*(1.0-k)*(1.0-g)*smoothstep(0.0,0.5,t);
  }
  v.xy += position.xy*sz*2.0; gl_Position = projectionMatrix*v;
}`;
const MOTE_FRAG = /* glsl */ `varying vec2 vUv; varying vec4 vCol; varying float vA;
void main(){ float r = length(vUv); vec3 hot = mix(vCol.rgb, vec3(1.0,0.96,0.9), 0.4);
  vec2 q = abs(vUv); float star = max(0.0,1.0-r)*(0.03/(q.x+0.03)*smoothstep(0.5,0.0,q.x+q.y*0.25)+0.03/(q.y+0.03)) + exp(-r*r*30.0)*0.6;
  gl_FragColor = vec4(vA < 0.0 ? mix(vCol.rgb,vec3(1.0,0.96,0.9),min(1.0,star))*star*-vA*2.4 : hot*smoothstep(1.0,0.1,r)*vA*2.4*softDepth(0.1), 0.0); }`;

const DROP_LIGHT = /* glsl */ `${DROP_HEAD} varying vec3 vC, vCol, vRay; varying float vR;
void main(){ // from behind and above, so it draws the edge of the find and not its face
  float down = uTime-aAt.w, t = awake(), g = gone(), r = 1.4+0.45*aSt.y; if (g >= 1.0 || aSt.y < 0.5) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vCol = aCol.rgb*vec3(aSt.y > 1.5 && aSt.y < 2.5 ? 0.55 : 1.0, 1.0, 1.0)*(aSt.y > 2.5 ? 0.85 : 0.30)*(down < 0.0 ? 0.5 : t < 0.0 ? 0.0 : (1.0-exp(-t*8.0))*(1.0+1.3*exp(-t*3.0)+0.4*aSt.w))*(0.95+0.05*sin(uTime*2.6+aSt.x*20.0))*(1.0-g);
  vec3 c = item(0.0)+behind()*0.75+vec3(0.0,0.55,0.0); ${SPLASH_QUAD}
}`;

/** One item on the ground. Keep it to place a name label, and call `take` on pickup. */
export interface LootDrop {
  readonly rarity: Rarity;
  /** Where the item rests. */ readonly at: THREE.Vector3;
  /** False while the item is still flying out. */ landed(): boolean;
  /** 0 to 1: brightens the beam, for example as the hero comes close. */ focus: number;
  /** Folds the beam away and, if given a target, draws sparks to it. */ take(to?: THREE.Vector3): void;
}
interface Drop extends LootDrop { from: THREE.Vector3; thrown: number; down: number; seed: number; taken: number; burst: boolean; open: boolean; ember: number }

// ---------------------------------------------------------------- facade

const LIGHT_PUSH = 3.4, HEAVY_PUSH = 9.5; // m/s given to the camera

export interface ImpactOptions {
  /** Direction the blow travels; sparks fly on along it. */ dir?: THREE.Vector3;
  surface?: Surface;
  /** 1 is a normal hit; about 1.8 for a heavy or critical one. */ power?: number;
  /** Colour of the flash, fire and sparks, in place of the surface's own. */ tint?: THREE.Color;
  /** Ground height below the hit, where sparks bounce. */ floor?: number;
  /** The player has no part in it, so the camera stays still. */ apart?: boolean;
}

export class CombatFx {
  /** Small camera offset from hits. Add it to the camera position; it settles by itself. */
  readonly kick = new THREE.Vector3();
  private kickVel = new THREE.Vector3();
  private time = 0;
  private r = rng(77);
  private trails: SwordTrail[] = [];
  private marks: Marks;
  private scars: Scars;
  private touches: TouchFx;
  private litter = LITTER.autumn;

  private sp = { aPos: vec4s(SPRITES), aVel: vec4s(SPRITES), aCol: vec4s(SPRITES), aMisc: vec4s(SPRITES) };
  private li = { aPos: vec4s(SPLASHES), aVel: vec4s(SPLASHES) };
  private dr = { aFrom: vec4s(DROPS), aAt: vec4s(DROPS), aCol: vec4s(DROPS), aSt: vec4s(DROPS) };
  private mo = { aFrom: vec4s(DROPS, MOTES), aAt: vec4s(DROPS, MOTES), aCol: vec4s(DROPS, MOTES), aSt: vec4s(DROPS, MOTES) };
  private sprites: Quads; private lights: Quads; private dropQuads: Quads[]; private motes: Quads;
  private nextSprite = 0; private nextLight = 0; private spriteEnd = -1; private lightEnd = -1;
  private drops: Drop[] = [];
  private ruling = { born: -9, life: 1, strength: 0 };
  private crowd = { at: -9, n: 0 }; // blows of this instant

  constructor(private pipe: Pipeline, private fx: THREE.Object3D) {
    this.marks = new Marks(fx);
    this.scars = new Scars(pipe, fx);
    this.touches = new TouchFx(pipe, this);
    fx.add(this.touches.mesh);
    this.lights = new Quads(this.li, splash(pipe, /* glsl */ `attribute vec4 aPos, aVel; varying vec3 vC, vCol, vRay; varying float vR; // position+birth, colour+life
      void main(){ float k = (uTime-aPos.w)/abs(aVel.w); if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        float r = 4.4; vec3 c = aPos.xyz; vCol = aVel.rgb*0.6*pow(1.0-k,1.6); ${SPLASH_QUAD} }`), -2);
    this.sprites = new Quads(this.sp, glow(pipe, SPRITE_VERT, SPRITE_FRAG), 4);
    this.dropQuads = [
      new Quads(this.dr, splash(pipe, DROP_LIGHT), -1),
      new Quads(this.dr, glow(pipe, SEAL_VERT, SEAL_FRAG), 1),
      new Quads(this.dr, glow(pipe, BEAM_VERT, BEAM_FRAG), 2),
    ];
    this.motes = new Quads(this.mo, glow(pipe, MOTE_VERT, MOTE_FRAG), 2);
    fx.add(this.lights.mesh, this.sprites.mesh, this.motes.mesh, ...this.dropQuads.map((q) => q.mesh));
  }

  /** Which map the fight is on, so blows throw up its own leaves, snow or sand. */
  visit(map: string) { this.litter = LITTER[map] ?? LITTER.autumn; }

  /** Makes a trail for one blade; the caller feeds it with `add` and `update` every frame. */
  trail(look: Partial<TrailLook> = {}): SwordTrail {
    const t = new SwordTrail(this.pipe, { ...EMBER, ...look });
    this.trails.push(t);
    this.fx.add(t.mesh);
    return t;
  }

  /** Blows that land in the same instant share one glare: the first is bright, the next ones add less and less, so a sweep through a crowd never whites out the hero. */
  private share() {
    if (this.time - this.crowd.at > 0.07 || this.time < this.crowd.at) this.crowd = { at: this.time, n: 0 };
    return 1 / (1 + 1.4 * this.crowd.n++);
  }

  /** Flash, cut mark, sparks and debris where a blow lands. */
  impact(at: THREE.Vector3, o: ImpactOptions = {}) {
    const look = SURFACE[o.surface ?? 'metal'], S = o.tint ? { ...look, hot: o.tint } : look, pw = o.power ?? 1, floor = o.floor ?? at.y - 1, r = this.r;
    const dir = (o.dir ?? new THREE.Vector3(0, 0, 1)).clone().normalize(), v = new THREE.Vector3(), p = new THREE.Vector3();
    const heavy = pw > 1.4, small = pw < 0.5, amt = Math.sqrt(pw), glare = small ? 1 : this.share();
    const cone = (spread: number, speed: number, up: number) => v.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(spread).add(dir).normalize().multiplyScalar(speed).setY(v.y + up);
    const smoke = S.smoke.clone().lerp(this.litter.dust, 0.65); // mostly what lies on the ground here
    // back to front: smoke, fire, debris, sparks, then the light of the blow
    if (!small) for (let i = 0; i < S.dust * amt; i++) this.sprite(Kind.Puff, p.copy(at).addScaledVector(cone(1.4, 0.25, 0), 1), cone(1.2, 1.7 * amt, 0.5), 0.55 + r() * 0.5, smoke, (1.0 + r() * 0.7) * amt, floor, 4);
    if (!small) for (let i = 0; i < Math.round(S.fire * (heavy ? 1.5 : 1) * (0.35 + 0.65 * glare)); i++) this.sprite(Kind.Fire, p.copy(at).addScaledVector(cone(1.0, 0.15 + 0.3 * i * r(), 0), 1), cone(0.9, 1.4 * amt, 0.6), (heavy ? 0.55 : 0.38) + r() * 0.15, S.hot, (1.25 - 0.18 * i + r() * 0.3) * amt, floor, 4);
    for (let i = 0; i < S.chips * amt; i++) this.sprite(Kind.Chip, at, cone(1.1, 2.5 + r() * 4 * amt, 1.5 + r() * 2.5), 0.6 + r() * 0.6, S.chip, 0.07 + r() * r() * 0.17, floor, 1.6);
    for (let i = 0; i < S.leaves * amt; i++) this.sprite(Kind.Leaf, at, cone(1.3, 2 + r() * 5 * amt, 1 + r() * 2), 1.4 + r() * 1.2, S.chip, 0.15 + r() * 0.10, floor, 3.2);
    for (let i = 0; i < S.shards * amt; i++) this.sprite(Kind.Shard, at, cone(1.2, 2.5 + r() * 4 * amt, 1.5 + r() * 2.5), 0.6 + r() * 0.6, S.hot, 0.13 + r() * 0.16, floor, 1.6);
    for (let i = 0; i < S.sparks * amt; i++) this.sprite(Kind.Spark, at, cone(0.75, (4 + r() * r() * 14) * amt, r() * 3), 0.2 + r() * 0.36, S.hot, 0.045 + r() * 0.035, floor, 3.4);
    for (let i = 0; i < S.embers * amt; i++) this.sprite(Kind.Ember, at, cone(1.5, 1 + r() * 2.4, 0.6), 0.6 + r() * 0.7, S.hot, 0.07 + r() * 0.07, floor, 2.6);
    if (!small) this.sprite(Kind.Slash, at, dir, heavy ? 0.16 : 0.12, S.hot, (heavy ? 1.75 : 1.45) * amt * (0.6 + 0.4 * glare), floor, 1);
    if (heavy && glare > 0.4 && !settings.calm) this.sprite(Kind.Flash, at, dir, 0.16, S.hot, 1.5 * amt * Math.sqrt(glare), floor, 1);
    this.light(at, S.hot, 1.1 * amt * glare, 0.26);
    if (!settings.calm && !o.apart) { // about 2.5 pixels for a normal blow and 7 for a heavy one at 1080p; blows that land together share one push
      const most = Math.max(this.kickVel.length(), heavy ? HEAVY_PUSH : LIGHT_PUSH);
      this.kickVel.addScaledVector(dir, heavy ? HEAVY_PUSH : LIGHT_PUSH).clampLength(0, most);
    }
  }

  /** A heavy blow meets the ground: it cracks and glows, fire bursts from the middle, and what lies around is thrown outward. `size` 1 covers about two metres. `cold`: stone on earth, without fire and light. */
  slam(at: THREE.Vector3, size = 1, c = SURFACE.ember.hot, cold = false) {
    const { r, litter: L } = this, v = new THREE.Vector3(), p = new THREE.Vector3(), none = new THREE.Vector3(), floor = at.y;
    const out = (a: number, d: number, up = 0.1) => p.set(at.x + Math.cos(a) * d, floor + up, at.z + Math.sin(a) * d);
    this.scars.add(this.time, at, 2.3 * size, c, r(), cold ? 0 : 1, 5);
    for (let i = 0; i < 11; i++) { // a ring of dust rolls away
      const a = ((i + r()) / 11) * 6.283, go = (4.6 + r() * 2.2) * size;
      this.sprite(Kind.Puff, out(a, 0.7 * size, 0.25), v.set(Math.cos(a) * go, 0.5 + r() * 0.7, Math.sin(a) * go), 0.75 + r() * 0.5, L.dust, (1.2 + r() * 0.7) * size, floor, 3.6);
    }
    if (!cold) this.sprite(Kind.GroundRing, out(0, 0, 0.08), none, 0.5, c, 2.5 * size, floor, 1);
    for (let i = 0; i < (cold ? 0 : 7); i++) { // tongues of fire leap from the cracks, the tallest in the middle
      const a = i * 2.4 + r(), d = i ? (0.45 + 0.75 * r()) * size : 0;
      this.sprite(Kind.Flame, out(a, d, 0.02), v.set(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6), 0.45 + r() * 0.35, c, (i ? 1.0 + r() * 0.6 : 2.1) * size, floor, 3);
    }
    for (let i = 0; i < (cold ? 0 : 4); i++) { const a = i * 1.7 + r(); this.sprite(Kind.Fire, out(a, i ? 0.55 * size : 0, 0.45), v.set(Math.cos(a) * 1.2, 1.4 + r(), Math.sin(a) * 1.2), 0.5 + r() * 0.2, c, (i ? 1.4 + r() * 0.4 : 2.0) * size, floor, 3); }
    for (let i = 0; i < 26 * size; i++) {
      const a = r() * 6.283, go = 2 + r() * 5.5;
      v.set(Math.cos(a) * go, 3 + r() * 4.5, Math.sin(a) * go);
      if (L.leaf && i % 3) this.sprite(Kind.Leaf, out(a, (0.4 + r()) * size), v, 1.7 + r() * 1.4, L.leaf, 0.16 + r() * 0.11, floor, 2.6);
      else this.sprite(Kind.Chip, out(a, 0.5 * size), v, 0.8 + r() * 0.6, L.lump, 0.09 + r() * r() * 0.24, floor, 1.2);
    }
    if (cold) return;
    for (let i = 0; i < 24; i++) { const a = r() * 6.283, go = 2 + r() * 6; this.sprite(Kind.Spark, out(a, 0.2, 0.2), v.set(Math.cos(a) * go, 3 + r() * 6, Math.sin(a) * go), 0.35 + r() * 0.45, c, 0.05 + r() * 0.03, floor, 1.6); }
    const glare = this.share();
    if (glare > 0.3 && !settings.calm) this.sprite(Kind.Flash, out(0, 0, 0.35), none, 0.17, c, 2.6 * size * Math.sqrt(glare), floor, 1);
    this.rule(at, c, 1, 0.55);
  }

  /**
   * The ground gives way under something enormous: it cracks for `reach` metres, the paving jumps and stays crooked, a low wall of dust rolls out,
   * and stones and leaves jump. No fire and no glow: the colours of warnings and of the hero's own blows stay theirs.
   */
  quake(at: THREE.Vector3, reach: number, dust = this.litter.dust) {
    const { r, litter: L } = this, v = new THREE.Vector3(), p = new THREE.Vector3(), floor = at.y;
    const out = (a: number, d: number, up: number) => p.set(at.x + Math.cos(a) * d, floor + up, at.z + Math.sin(a) * d);
    this.scars.add(this.time, at, reach * 1.05, L.dust, r(), 0, LASTS);
    shakeRoad(this.time, at, reach);
    const puffs = Math.round(9 + reach * 5);
    for (let i = 0; i < puffs; i++) { // starts at the edge of the fist, so the blow itself stays in sight
      const a = ((i + r()) / puffs) * 6.283, go = (2.6 + r() * 1.6) * reach;
      this.sprite(Kind.Puff, out(a, reach * 0.45, 0.2), v.set(Math.cos(a) * go, 0.3 + r() * 0.6, Math.sin(a) * go), 0.8 + r() * 0.6, dust, (0.8 + r() * 0.6) * Math.sqrt(reach), floor, 3.8);
    }
    for (let i = 0; i < 14 * reach; i++) {
      const a = r() * 6.283, near = r(), go = 1 + near * 3.2, up = 5.5 - near * 3 + r() * 1.5; // the closer to the middle, the higher
      v.set(Math.cos(a) * go, up, Math.sin(a) * go);
      if (L.leaf && i % 2) this.sprite(Kind.Leaf, out(a, (0.4 + near) * reach * 0.8, 0.1), v, 1.5 + r() * 1.2, L.leaf, 0.15 + r() * 0.1, floor, 2.6);
      else this.sprite(Kind.Chip, out(a, (0.35 + near * 0.6) * reach, 0.1), v, 0.8 + r() * 0.5, L.lump, 0.09 + r() * r() * 0.26, floor, 1.2);
    }
  }

  /** One leaf that comes loose at `at` and drifts down to `floor`, in the colour of the map. */
  leaf(at: THREE.Vector3, floor: number) { const { r } = this; this.sprite(Kind.Leaf, at, TMP.set(r() * 1.6 - 1.4, 0.4 + r() * 0.8, r() * 1.4 - 0.4), 2.2 + r() * 1.6, this.litter.leaf ?? this.litter.lump, 0.17 + r() * 0.09, floor, 2.4); }

  /** One tongue of painted fire standing at `at`. `drift` carries it along. */
  flame(at: THREE.Vector3, size: number, life: number, o: { drift?: THREE.Vector3; color?: THREE.Color } = {}) {
    this.sprite(Kind.Flame, at, o.drift ?? new THREE.Vector3(), life, o.color ?? SURFACE.ember.hot, size, at.y, 3);
  }

  /** Soot left on the ground, with cracks that glow at first when `heat` is above 0. */
  scorch(at: THREE.Vector3, radius: number, heat = 0, life = 4, color = SURFACE.ember.hot) { this.scars.add(this.time, at, radius, color, this.r(), heat, life); }

  /** A thrust: a needle of light, thin at `from` and pointed at `to`. */
  thrust(from: THREE.Vector3, to: THREE.Vector3, floor: number) {
    const d = to.clone().sub(from), c = TRAILS.longblade.edge, r = this.r, v = new THREE.Vector3();
    this.sprite(Kind.Thrust, from, d, 0.2, c, 0.42, floor, 1);
    d.normalize();
    for (let i = 0; i < 9; i++) this.sprite(Kind.Spark, to, v.copy(d).multiplyScalar(3 + r() * 7).add(TMP.set(r() - 0.5, r() * 0.7, r() - 0.5).multiplyScalar(4)), 0.18 + r() * 0.22, c, 0.04 + r() * 0.02, floor, 3);
  }

  /** What an ability left on an enemy, and what another ability makes of it. See touchfx.ts. */
  touch(f: Fighter, kind: TouchKind | null, seconds?: number) { this.touches.touch(f, kind, seconds); }
  followup(kind: TouchKind, x: number, z: number, reach: number, dx?: number, dz?: number) { this.touches.followup(kind, x, z, reach, dx, dz, floorAt(x, z)); }

  /** Fire breaks out of one spot and leaps outward to `radius`: a burst in the middle, jets of flame, scorched ground. `full` false is the same with a third of the pieces. */
  eruption(at: THREE.Vector3, radius: number, full: boolean, c = SURFACE.ember.hot) {
    const { r } = this, p = new THREE.Vector3(), v = new THREE.Vector3(), jets = full ? 14 : 7, turn = r() * 6.283;
    this.sprite(Kind.GroundRing, p.copy(at).setY(at.y + 0.08), v.set(0, 0, 0), 0.42, c, radius * 1.05, at.y, 1);
    for (let i = 0; i < (full ? 3 : 1); i++) this.sprite(Kind.Fire, p.set(at.x + (r() - 0.5) * 0.7, at.y + 0.7 + i * 0.35, at.z + (r() - 0.5) * 0.7), v.set((r() - 0.5) * 2, 2, (r() - 0.5) * 2), 0.5 + r() * 0.15, c, 2.3 - 0.4 * i, at.y, 3);
    for (let i = 0; i < jets; i++) { const a = turn + (i / jets) * 6.283, go = radius * 3.1 * (i % 2 ? 0.7 : 1); this.sprite(Kind.Flame, p.copy(at).setY(at.y + 0.04), v.set(Math.cos(a) * go, 0, Math.sin(a) * go), 0.42 + r() * 0.2, c, 1.2 + r() * 0.5, at.y, 3); }
    if (full) for (let i = 0; i < 16; i++) { const a = r() * 6.283, go = 3 + r() * 5; this.sprite(Kind.Spark, p.copy(at).setY(at.y + 0.6), v.set(Math.cos(a) * go, 3 + r() * 4, Math.sin(a) * go), 0.4 + r() * 0.4, c, 0.06, at.y, 1.6); }
    this.scorch(p.copy(at), Math.min(1.8, radius * 0.6), 0.8, 2.6, c);
    if (full) this.rule(at, c, 0.9, 0.5); else this.light(p.copy(at).setY(at.y + 0.7), c, 1.8 * this.share(), 0.4);
  }

  /** Something that bound snaps: splinters of light fly the way it gives. */
  snap(at: THREE.Vector3, dir: THREE.Vector3, count: number, c: THREE.Color, floor: number) {
    const { r } = this, p = new THREE.Vector3(), v = new THREE.Vector3(), a = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < count; i++) { const w = a + (r() - 0.5) * 1.5, go = 4 + r() * 8; this.sprite(Kind.Shard, p.set(at.x + (r() - 0.5) * 0.6, at.y + (r() - 0.5) * 0.8, at.z + (r() - 0.5) * 0.6), v.set(Math.sin(w) * go, 1.5 + r() * 3, Math.cos(w) * go), 0.5 + r() * 0.4, c, 0.16 + r() * 0.16, floor, 2.2); }
    this.spikes(p.set(at.x, floor, at.z), 2.6, 3, c, a, 0.45);
    this.sprite(Kind.Ring, p.copy(at), v.set(0, 0, 0), 0.26, c, 2.0, floor, 1);
    this.light(at, c, 1.3 * this.share(), 0.28);
  }

  /** A thin ring that runs over the ground. */
  ripple(at: THREE.Vector3, radius: number, c: THREE.Color) { this.sprite(Kind.GroundRing, TMP2.copy(at).setY(at.y + 0.08), TMP.set(0, 0, 0), 0.45, c, radius, at.y, 1); }

  /** One stroke of light from one point to another, `wide` metres across. */
  strand(from: THREE.Vector3, to: THREE.Vector3, wide: number, life: number, color = SURFACE.ember.hot) { this.sprite(Kind.Thrust, from, TMP.copy(to).sub(from), life, color, wide, from.y, 1); }

  /** Spears of light that shoot out over the ground from one point, up to `radius` metres. `way` and `arc` narrow them to one side. */
  spikes(at: THREE.Vector3, radius: number, count: number, color = SURFACE.ember.hot, way = 0, arc = Math.PI) {
    const { r } = this, from = new THREE.Vector3(), to = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = way + ((i + 0.5 + (r() - 0.5) * 0.5) / count - 0.5) * 2 * arc, far = radius * (i % 2 ? 0.72 : 1) * (0.9 + 0.1 * r());
      from.set(at.x + Math.sin(a) * 0.3, at.y + 0.15, at.z + Math.cos(a) * 0.3);
      to.set(at.x + Math.sin(a) * far, at.y + 0.25 + 0.5 * r(), at.z + Math.cos(a) * far);
      this.strand(from, to, 0.34 + 0.09 * radius, 0.2 + 0.1 * r(), color);
    }
  }

  /** Whatever lies on this map's ground is swept up in a circle and thrown outward. */
  stir(at: THREE.Vector3, radius: number, amount: number) {
    const { r, litter: L } = this, p = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < amount; i++) {
      const a = r() * 6.283, d = radius * (0.35 + 0.4 * r()), go = radius * (1.4 + r()), side = go * 0.7;
      p.set(at.x + Math.cos(a) * d, at.y + 0.1 + r() * 0.3, at.z + Math.sin(a) * d);
      v.set(Math.cos(a) * go - Math.sin(a) * side, 1.6 + r() * 2.4, Math.sin(a) * go + Math.cos(a) * side);
      if (L.leaf) this.sprite(Kind.Leaf, p, v, 1.4 + r() * 1.2, L.leaf, 0.16 + r() * 0.11, at.y, 2.6);
      else this.sprite(Kind.Chip, p, v, 0.6 + r() * 0.5, L.lump, 0.07 + r() * r() * 0.16, at.y, 1.6);
      if (i % 4 === 0) this.sprite(Kind.Puff, p, v.setY(0.4).multiplyScalar(0.6), 0.6 + r() * 0.4, L.dust, 0.9 + r() * 0.6, at.y, 3);
    }
  }

  /**
   * An enemy falls apart. Everything it was made of leaves along `dir` in a narrow fan, around one last flash that is over in a blink. Without a direction it flies apart evenly.
   * `size` is its height in metres, `force` how hard it was struck, 1 for a plain blow.
   */
  shatter(at: THREE.Vector3, surface: Surface, dir: THREE.Vector3, size: number, floor: number, force = 1) {
    const S = SURFACE[surface], { r } = this, v = new THREE.Vector3(), p = new THREE.Vector3(), k = Math.min(1.7, 0.55 + 0.45 * size), living = S.leaves > 0;
    const way = Math.atan2(dir.x, dir.z), fan = Math.hypot(dir.x, dir.z) > 0.1 ? 0.5 : Math.PI, X = Math.sin(way), Z = Math.cos(way), one = fan < 3;
    const fly = (go: number, up: number, wide = 1) => { const a = way + (r() + r() - 1) * fan * wide, s = go * force * (0.35 + 0.65 * r()); return v.set(Math.sin(a) * s, up * (0.5 + 0.7 * r()), Math.cos(a) * s); };
    const about = () => p.set(at.x + (r() - 0.5) * k * 0.6, at.y + (r() - 0.5) * k * 0.6, at.z + (r() - 0.5) * k * 0.6);
    const smoke = living ? this.litter.dust : S.smoke.clone().lerp(this.litter.dust, 0.65);
    for (let i = 0; i < 6; i++) this.sprite(Kind.Puff, about(), fly(5.5, 0.7), 0.5 + r() * 0.4, smoke, (1.0 + r() * 0.6) * k, floor, 3.4);
    for (let i = 0; i < 2; i++) this.sprite(Kind.Fire, about(), fly(3, 0.9, 0.5), 0.24 + r() * 0.1, S.hot, (1.5 - 0.3 * i) * k, floor, 4);
    for (let i = 0; i < S.leaves * 5.5 * k; i++) this.sprite(Kind.Leaf, about(), fly(12, 3.6), 2.8 + r() * 1.6, S.chip, 0.2 + r() * 0.17, floor, 2.6);
    for (let i = 0; i < S.chips * 1.6 * k; i++) this.sprite(Kind.Chip, about(), fly(7, 4), 0.8 + r() * 0.6, S.chip, 0.10 + r() * r() * 0.24, floor, 1.6);
    for (let i = 0; i < S.shards * 2.6 * k; i++) this.sprite(Kind.Shard, about(), fly(7.5, 4), 0.8 + r() * 0.5, S.hot, 0.16 + r() * 0.24, floor, 1.6);
    for (let i = 0; i < S.sparks * 1.1; i++) this.sprite(Kind.Spark, about(), fly(15, 4, 0.8), 0.22 + r() * 0.3, S.hot, 0.05 + r() * 0.03, floor, 2.2);
    for (let i = 0; i < 6 * k; i++) this.sprite(Kind.Ember, about(), fly(4, 1.4), 0.5 + r() * 0.5, S.hot, 0.08 + r() * 0.07, floor, 2.2);
    const glare = this.share();
    if (one) for (const [aside, far, wide] of glare < 0.4 ? [] : [[0.04, 2.3, 0.5], [-0.25 - 0.2 * r(), 1.3, 0.3], [0.25 + 0.2 * r(), 0.7 + 0.5 * r(), 0.26]]) { // one long ray and two short ones, the way the blow went
      const a = way + aside, d = far * k * force;
      this.strand(p.set(at.x, at.y - 0.1, at.z), TMP2.set(at.x + Math.sin(a) * d, at.y + 0.1, at.z + Math.cos(a) * d), wide, 0.13, S.hot);
    }
    else this.sprite(Kind.GroundRing, p.set(at.x, floor + 0.07, at.z), v.set(0, 0, 0), 0.4, S.hot, 1.7 * k, floor, 1);
    if (glare > 0.3 && !settings.calm) this.sprite(Kind.Flash, at, v.set(X, 0, Z), 0.15, S.hot, 2.4 * k * Math.sqrt(glare), floor, 1);
    if (!living) this.scars.add(this.time, p.set(at.x + (one ? X * 0.4 : 0), floor, at.z + (one ? Z * 0.4 : 0)), 0.95 * k, S.hot, r(), 0.6, 2.2);
    this.light(at, S.hot, 2.4 * glare, 0.3);
  }

  /** Metal slides over stone, for one step of `dt` seconds: sparks spray back from under it. */
  scrape(at: THREE.Vector3, way: THREE.Vector3, speed: number, dt: number) {
    const { r } = this, v = TMP, c = SURFACE.metal.hot;
    for (let n = Math.floor(speed * 11 * dt + r()); n > 0; n--) {
      const back = 0.6 + r() * 2.4, side = (r() - 0.5) * 3.4;
      this.sprite(Kind.Spark, TMP2.set(at.x + (r() - 0.5) * 0.7, at.y, at.z + (r() - 0.5) * 0.7), v.set(-way.x * back + way.z * side, 0.8 + r() * 1.8, -way.z * back - way.x * side), 0.18 + r() * 0.25, c, 0.04 + r() * 0.025, at.y - 0.1, 2);
    }
  }

  /** An enemy's balance breaks: gold light bursts out of it along the blow, and a ring runs over the ground. `size` is about its width in metres. */
  sunder(at: THREE.Vector3, dir: THREE.Vector3, size: number, floor: number) {
    const c = SURFACE.ember.hot, r = this.r, v = new THREE.Vector3(), none = new THREE.Vector3(), way = Math.atan2(dir.x, dir.z);
    this.sprite(Kind.Ring, at, none, 0.34, c, 2.3 * size, floor, 1);
    this.sprite(Kind.GroundRing, v.set(at.x, floor + 0.07, at.z).clone(), none, 0.5, c, 1.9 * size, floor, 1);
    for (let i = 0; i < 26; i++) { // a fan of sparks out of the far side
      const a = way + (r() - 0.5) * 1.9, go = 5 + r() * 8;
      this.sprite(Kind.Spark, at, v.set(Math.sin(a) * go, 1.5 + r() * 5, Math.cos(a) * go), 0.35 + r() * 0.4, c, 0.05 + r() * 0.03, floor, 1.8);
    }
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, go = 2 + r() * 3; this.sprite(Kind.Shard, at, v.set(Math.cos(a) * go, 3 + r() * 3, Math.sin(a) * go), 0.7 + r() * 0.5, c, (0.12 + r() * 0.12) * size, floor, 1.2); }
    if (!settings.calm) this.sprite(Kind.Flash, at, none, 0.16, c, 1.9 * size, floor, 1);
    this.rule(v.set(at.x, floor, at.z), c, 1, 0.55);
    this.jolt(v.copy(dir).setY(0).multiplyScalar(1.6).setY(-1.2));
  }

  /** A blow slips past: a thin ring of light and a few embers, with no flash, so it never looks like a hit. */
  slip(at: THREE.Vector3, floor: number, c = SURFACE.ember.hot) {
    const v = new THREE.Vector3(), r = this.r;
    this.sprite(Kind.Ring, at, v, 0.3, c, 2.6, floor, 1);
    this.sprite(Kind.GroundRing, v.set(at.x, floor + 0.06, at.z).clone(), v.set(0, 0, 0), 0.36, c, 1.5, floor, 1);
    for (let i = 0; i < 14; i++) { const a = r() * 6.283; this.sprite(Kind.Ember, at, v.set(Math.cos(a) * 2.6, 0.4 + r(), Math.sin(a) * 2.6), 0.4 + r() * 0.4, c, 0.07 + r() * 0.05, floor, 3); }
  }

  /** A dodge at the last moment: a second, wider ring and a crown of sparks. It comes on top of `slip`. */
  narrow(at: THREE.Vector3, floor: number) {
    const c = SURFACE.ember.hot, v = new THREE.Vector3(), none = new THREE.Vector3(), r = this.r;
    this.sprite(Kind.Flash, at, none, 0.14, c, 1.5, floor, 1);
    this.sprite(Kind.GroundRing, v.set(at.x, floor + 0.07, at.z).clone(), none, 0.55, c, 2.9, floor, 1);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + r() * 0.2; this.sprite(Kind.Spark, at, v.set(Math.cos(a) * 7, 1 + r() * 1.5, Math.sin(a) * 7), 0.3 + r() * 0.15, c, 0.045, floor, 2.4); }
  }

  /** Health won in a fight, flying from the enemy to the hero. */
  mend(from: THREE.Vector3, to: THREE.Vector3) {
    const r = this.r, v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 12; i++) {
      p.copy(from).add(v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5));
      const life = 0.45 + r() * 0.35, drag = 1.4;
      v.copy(to).sub(p).multiplyScalar(drag / (1 - Math.exp(-drag * life)));
      this.sprite(Kind.Ember, p, v, life, MEND, 0.14 + r() * 0.07, to.y - 1, drag);
    }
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
  nova(at: THREE.Vector3, radius: number, c = SURFACE.ember.hot) {
    const v = new THREE.Vector3(), floor = at.y;
    this.sprite(Kind.GroundRing, v.copy(at).setY(floor + 0.08), new THREE.Vector3(), 0.45, c, radius * 1.05, floor, 1);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * 6.283 + this.r() * 0.2, life = 0.3 + this.r() * 0.3, go = radius / life * 1.1;
      this.sprite(Kind.Ember, at.clone().setY(floor + 0.35), v.set(Math.cos(a) * go, 0.6 + this.r(), Math.sin(a) * go), life, c, 0.16 + this.r() * 0.12, floor, 1.5);
    }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + this.r() * 0.2, go = radius * 2.6; this.sprite(Kind.Flame, at.clone().setY(floor + 0.04), v.set(Math.cos(a) * go, 0, Math.sin(a) * go), 0.45 + this.r() * 0.2, c, 0.8 + this.r() * 0.4, floor, 2.6); }
    this.light(at.clone().setY(floor + 0.6), c, 1.6, 0.4);
  }

  /** Dust thrown outward along the ground: footfalls, landings, heavy blows. `reach` is roughly how far it rolls, in metres. */
  billow(at: THREE.Vector3, reach: number, amount = 10, color = this.litter.dust) {
    const v = new THREE.Vector3(), p = new THREE.Vector3(), r = this.r;
    for (let i = 0; i < amount; i++) {
      const a = ((i + r()) / amount) * 6.283, s = reach * (1.6 + r() * 2);
      this.sprite(Kind.Puff, p.set(at.x + Math.cos(a) * reach * 0.25, at.y + 0.2 + r() * 0.3, at.z + Math.sin(a) * reach * 0.25), v.set(Math.cos(a) * s, 0.5 + r() * 0.8, Math.sin(a) * s), 0.7 + r() * 0.7, color, (0.6 + r() * 0.5) * Math.sqrt(reach), at.y, 3.2);
    }
  }

  /** One puff of smoke or steam drifting along `v`. */
  puff(at: THREE.Vector3, v: THREE.Vector3, life: number, size: number, color: THREE.Color) { this.sprite(Kind.Puff, at, v, life, color, size, at.y - 9, 1.2); }

  /** One glowing mote that drifts away. */
  mote(at: THREE.Vector3, v: THREE.Vector3, color: THREE.Color) { this.sprite(Kind.Ember, at, v, 0.7 + this.r() * 0.5, color, 0.15 + this.r() * 0.1, at.y - 9, 1.2); }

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
      this.sprite(Kind.Puff, p.copy(at).add(v.set((r() - 0.5) * 0.5, r() * 0.4, (r() - 0.5) * 0.5)), v.set(Math.cos(a) * s, 0.5 + r() * 0.8, Math.sin(a) * s), 0.7 + r() * 0.6, S.smoke.clone().lerp(this.litter.dust, 0.65), 0.9 + r() * 0.8, floor, 3);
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

  /** A find meets the ground: dust and grit in the colours of this land, more of it the more it weighs. */
  private thud(at: THREE.Vector3, tier: number) {
    const { r, litter: L } = this, p = new THREE.Vector3(), v = new THREE.Vector3(), big = tier === 3, n = [3, 3, 5, 9][tier];
    for (let i = 0; i < n; i++) { const a = ((i + r()) / n) * 6.283, go = (big ? 4.4 : 1.5) + r(); this.sprite(Kind.Puff, p.set(at.x + Math.cos(a) * 0.35, at.y + 0.12, at.z + Math.sin(a) * 0.35), v.set(Math.cos(a) * go, 0.3 + r() * 0.5, Math.sin(a) * go), 0.5 + r() * 0.4, L.dust, (big ? 0.85 : 0.5) + r() * 0.35, at.y, 3.2); }
    for (let i = 0; i < n * 2; i++) { const a = r() * 6.283, go = 0.8 + r() * (big ? 3.2 : 1.2); this.sprite(L.leaf && i % 2 ? Kind.Leaf : Kind.Chip, p.set(at.x + Math.cos(a) * 0.3, at.y + 0.1, at.z + Math.sin(a) * 0.3), v.set(Math.cos(a) * go, (big ? 3 : 1.4) + r() * 2, Math.sin(a) * go), 0.6 + r() * 0.6, L.leaf && i % 2 ? L.leaf : L.lump, 0.06 + r() * (big ? 0.12 : 0.05), at.y, 1.6); }
    if (big && !settings.calm) this.kickVel.y -= LIGHT_PUSH * 1.3;
  }

  /** Throws an item from a kill to where it will rest, then opens the light behind it. */
  loot(from: THREE.Vector3, at: THREE.Vector3, rarity: Rarity): LootDrop {
    if (this.drops.length === DROPS) this.drops.splice(Math.max(0, this.drops.findIndex((d) => RARITY[d.rarity].tier === 0)), 1); // oldest common goes first
    const down = this.time + RARITY[rarity].flight;
    const d: Drop = {
      rarity, from: from.clone(), at: at.clone(), thrown: this.time, down, seed: this.r(), taken: 1e9, burst: false, open: false, ember: 0, focus: 0,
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
    this.scars.clear();
    this.ruling.strength = 0;
    calmRoad(); stillAir();
    this.touches.clear();
    this.kick.set(0, 0, 0); this.kickVel.set(0, 0, 0);
  }

  update(dt: number, time: number) {
    this.time = time;
    this.scars.update(time);
    this.touches.update(time);
    const lit = (time - this.ruling.born) / this.ruling.life;
    this.pipe.blow.w = lit >= 0 && lit < 1 ? this.ruling.strength * (1 - lit) ** 1.5 : 0;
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
      const { color: c, beam, tier, flight, arc } = RARITY[d.rarity];
      const rows = { aFrom: [d.from.x, d.from.y, d.from.z, d.thrown], aAt: [d.at.x, d.at.y, d.at.z, d.down], aCol: [c.r, c.g, c.b, beam], aSt: [d.seed, tier, d.taken, d.focus] };
      for (const [k, v] of Object.entries(rows) as [keyof typeof rows, number[]][]) { this.dr[k].array.set(v, i * 4); this.mo[k].array.set(v, i * 4); }
      if (time < d.down) {
        const k = (time - d.thrown) / flight;
        for (d.ember += dt * tier * 16; d.ember > 1; d.ember--) {
          TMP.lerpVectors(d.from, d.at, k).y += 4 * arc * k * (1 - k);
          this.sprite(Kind.Ember, TMP, TMP2.set(this.r() - 0.5, this.r() * 0.4, this.r() - 0.5), 0.3 + this.r() * 0.3, c, 0.09 + 0.05 * this.r(), d.at.y, 2);
        }
      } else if (!d.burst) {
        d.burst = true;
        sounds.play(`loot.land.${d.rarity}`, { at: d.at });
        if (d.rarity === 'legendary') mixer.duck('music', 3, 1.6);
        this.thud(d.at, tier);
      }
      if (!d.open && time >= d.down + (tier === 3 ? BREATH : 0) && d.taken > time) {
        d.open = true;
        for (let i = 0; i < tier * 6; i++) {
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

  /** The light of a strong blow: for a moment it lights ground and bodies from where it landed, and the rest of the picture steps back. The newest blow takes over. */
  private rule(at: THREE.Vector3, c: THREE.Color, strength: number, life: number) {
    if (settings.calm) { strength *= 0.35; life *= 1.8; }
    const most = Math.max(c.r, c.g, c.b, 1e-3);
    this.pipe.blow.set(at.x, at.y + 0.7, at.z, 0);
    this.pipe.blowColor.copy(c).multiplyScalar(1 / most).lerp(PALE, 0.3);
    this.ruling = { born: this.time, life, strength };
  }

  private light(p: THREE.Vector3, c: THREE.Color, power: number, life: number) {
    if (settings.calm) { power *= 0.35; life *= 1.8; } // a soft swell instead of a flash
    // each light multiplies what is drawn, so quick blows on one spot would bleach it: a new one is weaker by what still burns there
    let burning = 0;
    for (let j = 0; j < SPLASHES; j++) {
      const { aPos: at, aVel: v } = this.li, k = (this.time - at.getW(j)) / Math.abs(v.getW(j));
      if (k >= 0 && k < 1) burning += Math.max(v.getX(j), v.getY(j), v.getZ(j)) * (1 - k) ** 1.6 * Math.max(0, 1 - Math.hypot(at.getX(j) - p.x, at.getZ(j) - p.z) / 4.4);
    }
    power /= 1 + burning * 0.8;
    const i = this.nextLight;
    this.nextLight = (i + 1) % SPLASHES;
    this.li.aPos.setXYZW(i, p.x, p.y, p.z, this.time);
    this.li.aVel.setXYZW(i, c.r * power, c.g * power, c.b * power, life);
    this.li.aPos.needsUpdate = this.li.aVel.needsUpdate = true;
    this.lightEnd = Math.max(this.lightEnd, this.time + life);
  }
}
const PALE = new THREE.Color(1, 0.86, 0.66), TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3();
