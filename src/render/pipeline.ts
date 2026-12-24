import * as THREE from 'three';
import type { MistPlan, Mood } from '../maps/map';
import { gather } from '../world/herd';
import { Lens } from './lens';
import { U } from './material';
import { Mist } from './mist';
import { pass, RECON } from './pass';

/** Ground-truth-style ambient occlusion at half size: two horizon slices with a wide and a tight radius. */
const AO = /* glsl */ `
varying vec2 vUv; ${RECON} uniform float uScale;
vec2 snap(vec2 uv){ return (floor(uv/uTexel)+0.5)*uTexel; } // a half-size pixel centre falls between depth texels
void main(){
  vec2 uv = snap(vUv);
  vec3 P = viewPos(uv);
  if (texture2D(tDepth, uv).r >= 1.0) { gl_FragColor = vec4(1.0); return; }
  vec3 dx1 = viewPos(uv+vec2(uTexel.x,0.))-P, dx2 = P-viewPos(uv-vec2(uTexel.x,0.));
  vec3 dy1 = viewPos(uv+vec2(0.,uTexel.y))-P, dy2 = P-viewPos(uv-vec2(0.,uTexel.y));
  vec3 N = normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2, abs(dy1.z)<abs(dy2.z)?dy1:dy2));
  // 4x4 repeating pattern, so the 4x4 filter in the next pass averages it out exactly
  vec2 c4 = mod(floor(gl_FragCoord.xy), 4.0);
  float a0 = (c4.x*4.0 + c4.y)/16.0*6.2831, r0 = fract((c4.x + c4.y*4.0)*7.0/16.0);
  float occ = 0.0;
  vec2 way = vec2(cos(a0), sin(a0));
  for (int i=0;i<14;i++){
    float f = (float(i)+r0)/14.0;
    float R = 1.35*f + 0.05;
    vec2 o = way*R*uScale/(-P.z);
    way = mat2(-0.73736887, 0.67549029, -0.67549029, -0.73736887)*way; // on by the golden angle
    vec3 D = viewPos(snap(uv + o)) - P;
    float l = length(D);
    float w = 1.0 - smoothstep(0.7, 2.0, l);
    occ += max(0.0, dot(N, D/max(l,1e-3)) - 0.12) * w;
  }
  float ao = clamp(1.0 - occ/14.0*2.3, 0.0, 1.0);
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`;

/** Joins colour, occlusion and layered chasm mist. */
const AIR = /* glsl */ `
varying vec2 vUv; ${RECON}
uniform vec4 uStage, uBlow; uniform vec3 uBlowCol; uniform float uFeet; uniform sampler2D tColor, tAO, uNoise; uniform float uTime; uniform vec3 uCam; uniform vec2 uAOTexel;
uniform vec4 uGlow[4]; uniform vec3 uGlowCol[4]; uniform float uAOOn, uMistOn; uniform sampler2D tMist;
uniform vec3 uDeep, uPale, uWarm, uHaze; uniform float uRelief; uniform vec2 uSunSide; uniform vec4 uBanks[3]; uniform float uFog;
float inscatter(vec3 ro, vec3 rd, vec3 c, float t){ // light scattered along the view ray from a point
  vec3 q = ro - c; float b = dot(rd,q), h = 1.0/sqrt(max(dot(q,q)-b*b, 0.25));
  return h*atan(t*h, 1.0 + (t+b)*b*h*h); // the difference of two arc tangents, for the price of one
}
float blur(vec2 a, vec2 b){ return 0.5*log2(max(max(dot(a,a), dot(b,b)), 1e-12)*float(textureSize(uNoise, 0).x*textureSize(uNoise, 0).x)); } // mip level for a texture laid at one tile per metre
float billow(vec2 p, float lod){ // height of a soft sea of cloud. Read blurred: crisp noise looks like foam on water
  return textureLod(uNoise, p*0.0075 + vec2(uTime*0.0009, 0.0), max(lod - 7.0, 0.0) + 3.2).b*0.62 + textureLod(uNoise, p*vec2(0.012, 0.019) - vec2(uTime*0.0014, 0.0), max(lod - 6.0, 0.0) + 3.6).r*0.38;
}
float depthHaze(float y, float dy){ float below = max(0.0, -1.2 - y); return 1.0 - exp(-below*(0.006 + 0.00021*below)/max(-dy, 0.1)); }
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  float d = texture2D(tDepth, vUv).r;
  vec4 vp = uInvProj*vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0); vp /= vp.w;
  vec3 wp = (uInvView*vec4(vp.xyz,1.0)).xyz;
  vec3 rd = normalize(wp-uCam); float t = length(wp-uCam);
  if (d < 1.0 && uAOOn > 0.5) {
    float s=0.0, w=0.0;
    for (int y=-2;y<=1;y++) for (int x=-2;x<=1;x++){
      vec2 u = vUv + (vec2(x,y)+0.5)*uAOTexel;
      float k = 1.0/(0.02+abs(linZ(u)-vp.z)); s += texture2D(tAO,u).r*k; w += k;
    }
    float ao = s/w;
    col *= mix(vec3(0.20,0.11,0.17), vec3(1.0), ao);
  }
  // --- mist ---
  vec3 deep = uDeep, pale = uPale, warm = uWarm;
  // depth haze below the plateau
  // thin near the rim and thicker with depth, so distance shows as steps of fading tone instead of a solid lid
  float f = depthHaze(wp.y, rd.y);
  if (d < 1.0) {
    // a smoothed edge pixel already holds some of the rock far behind it, which still needs its own share of mist
    vec2 far = vec2(0.0); float dm = d;
    for (int i=0;i<4;i++){
      vec2 o = (i<2 ? vec2(float(i)*2.0-1.0, 0.0) : vec2(0.0, float(i)*2.0-5.0))*uTexel;
      float q = texture2D(tDepth, vUv+o).r; if (q > dm) { dm = q; far = o; }
    }
    vec3 fp = viewPos(vUv+far);
    if (-fp.z > -vp.z*1.12 + 1.0) {
      vec3 cn = texture2D(tColor, vUv-far).rgb, cf = texture2D(tColor, vUv+far).rgb - cn, raw = texture2D(tColor, vUv).rgb;
      float share = clamp(dot(raw-cn, cf)/max(dot(cf,cf), 1e-4), 0.0, 1.0);
      f = mix(f, dm >= 1.0 ? 1.0 : depthHaze((uInvView*vec4(fp,1.0)).y, rd.y), share);
    }
  }
  if (d >= 1.0) f = 1.0;
  // slopes for the texture reads below, taken out here because they are undefined inside a branch
  float jitter = ign(gl_FragCoord.xy)*0.6, jx = dFdx(jitter), jy = dFdy(jitter);
  vec2 slant = rd.xz/min(rd.y,-0.02), sx = dFdx(slant), sy = dFdy(slant);
  // where the ray meets the mist sea far below, used for colour and for the backdrop
  vec2 sea = uCam.xz + rd.xz*min((uCam.y+64.0)/max(-rd.y, 0.02), 260.0);
  sea += normalize(rd.xz)*max(0.0, rd.y + (uCam.y+64.0)/260.0)*620.0; // toward the horizon and above it, where only a low camera looks, the mist stands up as banks of cloud
  vec2 wx = dFdx(sea), wy = dFdy(sea);
  // solid ground on the plateau has no mist over it, and that is most of the picture
  if (f > 0.0 || wp.y < -6.0) {
    float far = blur(wx, wy);
    float big = textureLod(uNoise, sea*0.0042 + vec2(uTime*0.0007, 0.0), far + log2(0.0042) + 2.0).b;
    float mid = textureLod(uNoise, sea*0.0095 + vec2(-uTime*0.0022, uTime*0.0012), far + log2(0.0095) + 3.0).r;
    // toward the horizon every line of sight ends at the same far spot, which would draw the noise out into upright streaks
    float steep = smoothstep(0.03, 0.16, -rd.y); big = mix(0.5, big, steep); mid = mix(0.5, mid, steep);
    vec3 air = mix(deep, pale, smoothstep(0.22, 0.85, big*0.85 + mid*0.25));
    air = mix(air, warm, 0.35*smoothstep(0.55, 0.95, mid)*smoothstep(0.3,0.8,big));
    if (uRelief > 0.0) {
      // broad banks of light and dark the map has placed, and on open mist soft crests lit from the sun's side
      float h0 = billow(sea, far), toSun = h0 - billow(sea + uSunSide*9.0, far), bank = 0.0, open = f*f*f;
      for (int i=0;i<3;i++) { vec2 q = (sea - uBanks[i].xy)/max(uBanks[i].z, 1.0); bank += uBanks[i].w*exp(-dot(q,q)); }
      float tone = clamp(0.31 + bank + steep*((h0 - 0.5)*1.5 + toSun*1.6)*mix(0.35, 1.0, open), 0.0, 1.2);
      vec3 cloud = mix(deep, pale, tone) + warm*max(0.0, bank)*0.22 + warm*smoothstep(0.0, 0.16, toSun)*0.16*open*steep;
      air = mix(air, cloud, uRelief);
    }
    col = mix(col, air, f);
    // drifting sheets at several depths, each only in front of what is already there
    for (int i=0;i<5;i++){
      float h = -6.0 - float(i)*(7.0 + 1.6*float(i)) - jitter, drop = h-uCam.y;
      float ts = drop/min(rd.y,-0.02);
      if (ts > 0.0 && (ts < t || d >= 1.0)){
        vec2 p = uCam.xz + rd.xz*ts;
        float wide = blur(drop*sx - jx*slant, drop*sy - jy*slant), sp = 0.006 + float(i)*0.002, k1 = 0.0105-0.0010*float(i), k2 = 0.030-0.003*float(i);
        float n = textureLod(uNoise, p*k1 + vec2(uTime*sp, uTime*sp*0.4) + float(i)*0.37, wide + log2(k1) + 2.5).r;
        float n2 = textureLod(uNoise, p*k2 - vec2(uTime*sp*1.7, 0.0) + float(i)*0.71, wide + log2(k2) + 2.0).g;
        float a = smoothstep(0.38, 1.0, n*0.82+n2*0.22) * 0.22 * steep * (d >= 1.0 ? 1.0 : clamp((t-ts)*0.10, 0.0, 1.0));
        col = mix(col, air*1.12 + pale*0.06, a);
      }
    }
  }
  // thin ground haze lifts the far side of the plateau
  float haze = (1.0-exp(-max(0.0,t-30.0)*0.014))*0.22;
  col = mix(col, uHaze, haze*step(d,0.99999)*(1.0-f));
  if (uMistOn > 0.5) {
    // the mist one walks through, see mist.ts. Worked out at half size, so each pixel takes the share of neighbours at its own distance
    vec4 s = vec4(0.0); float w = 0.0;
    for (int y=-2;y<=1;y++) for (int x=-2;x<=1;x++){
      vec2 u = vUv + (vec2(x,y)+0.5)*uAOTexel;
      float k = 1.0/(0.15+abs(linZ(u)-vp.z)); s += texture2D(tMist,u)*k; w += k;
    }
    s /= w;
    // what burns shows through: windows, crystals, eyes. So one sees the eyes before the creature
    float burns = smoothstep(0.9, 2.6, max(col.r, max(col.g, col.b)))*0.75*(1.0 - s.a);
    col = col*(s.a + burns) + s.rgb*(1.0 - burns);
  }
  if (uStage.w > 0.0) {
    // in a fight the land around it steps back into cool shade, and what lies in the middle gains a little
    float out_ = smoothstep(uStage.z*0.7, uStage.z*1.8, distance(wp.xz, uStage.xy));
    col *= mix(vec3(1.0), mix(vec3(1.18, 1.13, 1.05), vec3(0.33, 0.30, 0.45), out_), uStage.w);
    // warm ground turns a little cooler and quieter, so the warm light of a blow has something to stand out from. Whoever stands on it keeps their colours
    float low = 1.0 - smoothstep(0.35, 1.15, wp.y - uFeet), most = max(col.r, max(col.g, col.b)), rich = (col.r - col.b)/max(most, 1e-3), warm = smoothstep(0.10, 0.60, rich);
    col = mix(col, dot(col, vec3(0.30, 0.55, 0.15))*vec3(0.80, 0.74, 1.04), low*warm*mix(0.50, 0.12, smoothstep(0.70, 0.95, rich))*min(uStage.w*2.5, 1.0)); // gold leaves stay gold
    col *= 1.0 - 0.16*low*warm*min(uStage.w*2.5, 1.0);
  }
  if (uBlow.w > 0.0 && d < 1.0) {
    // one strong blow rules the picture for a moment: it lights whatever faces it, and all it does not reach sinks into shade
    vec3 dx1 = viewPos(vUv+vec2(uTexel.x,0.))-vp.xyz, dx2 = vp.xyz-viewPos(vUv-vec2(uTexel.x,0.)), dy1 = viewPos(vUv+vec2(0.,uTexel.y))-vp.xyz, dy2 = vp.xyz-viewPos(vUv-vec2(0.,uTexel.y));
    vec3 N = mat3(uInvView)*normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2, abs(dy1.z)<abs(dy2.z)?dy1:dy2));
    vec3 to = uBlow.xyz - wp; float far = length(to), near = 1.0/(1.0 + far*far*0.09)*(1.0 - smoothstep(4.5, 8.0, far));
    float face = 0.5 + 0.5*max(0.0, dot(N, to/max(far, 1e-3))), body = smoothstep(0.3, 1.1, wp.y - uBlow.y + 0.7);
    col *= mix(vec3(1.0), vec3(0.34, 0.31, 0.48), uBlow.w*smoothstep(0.30, 0.90, 1.0 - near));
    // what is bright already gains less, so pale bodies keep their shape
    float most = max(col.r, max(col.g, col.b));
    col *= 1.0 - 0.45*uBlow.w*body*smoothstep(0.35, 1.3, most);
    col += (mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.45) + 0.03)*uBlowCol*uBlow.w*near*face*mix(8.0, 1.8, body)/(1.0 + most*most*14.0);
  }
  for (int i=0;i<4;i++) if (uGlow[i].w > 0.0) col += uGlowCol[i]*uGlow[i].w*(1.0+uFog*1.5)*inscatter(uCam, rd, uGlow[i].xyz, min(t, 90.0));
  gl_FragColor = vec4(col, 1.0);
}`;

/** Lays mist over everything, glowing things included. For the map of a land, where nothing may show through. */
const COVER = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMist; uniform vec2 uTexel;
void main(){ vec4 s = vec4(0.0); for (int y=0;y<2;y++) for (int x=0;x<2;x++) s += texture2D(tMist, vUv + (vec2(x,y)*2.0-1.0)*uTexel); gl_FragColor = s*0.25; }`;

const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o){ vec3 c = texture2D(tSrc, vUv+o*uTexel).rgb; if(uFirst>0.5){ c=min(c,vec3(24.0)); float l=max(max(c.r,c.g),c.b); c*=max(0.0,l-0.85)/max(l,1e-4); c/=1.0+l*0.06; } return c; }
void main(){
  vec3 a = s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));
  vec3 b = s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.));
  vec3 c = s(vec2(0.,-2.))+s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.));
  gl_FragColor = vec4(a*0.125 + b*0.03125 + c*0.0625 + s(vec2(0.))*0.125, 1.0);
}`;

const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
vec3 s(float x,float y){ return texture2D(tSrc, vUv+vec2(x,y)*uTexel).rgb; }
void main(){
  vec3 c = s(0.,0.)*4. + (s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2. + s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
  gl_FragColor = vec4(c/16.0*uGain, 1.0);
}`;

/** Filmic curve, split-tone grade, edge softness, vignette and grain. */
const GRADE = /* glsl */ `
varying vec2 vUv; uniform sampler2D tColor, tBloom; uniform float uTime, uExposure, uAspect; uniform vec2 uTexel; uniform vec3 uShadowTint, uLightTint;
vec3 film(vec3 x){ x=max(vec3(0.),x); return (x*(2.35*x+0.06))/(x*(2.2*x+0.62)+0.16); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 q = (vUv-0.5)*vec2(uAspect,1.0)/max(uAspect,1.0)*1.15;
  float r2 = dot(q,q);
  // lens softness toward the frame edge keeps the eye on the hero
  float bl = smoothstep(0.13, 0.42, r2)*2.4;
  vec3 c = texture2D(tColor, vUv).rgb;
  vec3 n = texture2D(tColor, vUv+uTexel*vec2(0,1)).rgb+texture2D(tColor, vUv-uTexel*vec2(0,1)).rgb+texture2D(tColor, vUv+uTexel*vec2(1,0)).rgb+texture2D(tColor, vUv-uTexel*vec2(1,0)).rgb;
  c = max(c + clamp(c - n*0.25, -0.12, 0.12)*0.15*(1.0-min(bl,1.0)), 0.0);
  if (bl > 0.02){ vec3 s=c; for(int i=1;i<10;i++){ float a=float(i)*2.4; s+=texture2D(tColor, vUv+vec2(cos(a),sin(a))*sqrt(float(i)/9.0)*uTexel*bl).rgb; } c=s/10.0; }
  c += texture2D(tBloom, vUv).rgb*0.15;
  c *= uExposure;
  c *= mix(1.0, 0.36, smoothstep(0.09, 0.52, r2));
  c = film(c);
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = mix(vec3(l), c, 0.92);
  c *= l/(l+0.011); // toe: deep shade settles to near black
  // split tone: one colour settles into the shadows, another into the lights
  c += uShadowTint*(1.0-smoothstep(0.0,0.30,l));
  c *= mix(vec3(1.0), uLightTint, smoothstep(0.25,0.85,l));
  c = clamp(c, 0.0, 1.0);
  c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c));
  c += (h12(gl_FragCoord.xy + fract(uTime)*91.0)-0.5)*0.016;
  gl_FragColor = vec4(c, 1.0);
}`;

const LEVELS = 6;

/** Opaque world in HDR with MSAA, then AO + mist, additive effects, bloom, and the grade. */
export class Pipeline {
  private mood?: Mood;
  private fog = new THREE.Color();
  aoEnabled = true;
  /** Set on the low level: scenery may leave out what a slow machine can do without, such as reflections. */
  lean = false;
  /** Where a fight is: x, z, how far its light reaches in metres, and how far the rest steps back, 0 to 1. See src/sky/limelight.ts. */
  readonly stage = new THREE.Vector4(0, 0, 9, 0);
  /** The light of one strong blow: where it is, and how much of the picture it rules, 0 to 1. */
  readonly blow = new THREE.Vector4();
  readonly blowColor = new THREE.Color();
  /** How high the ground of that fight lies. */
  readonly feet = { value: 0 };
  /** Soft focus, for story scenes. */
  readonly lens = new Lens();
  /** The mist that lies on the ground, where there is any. */
  readonly mist = new Mist();
  glows: { pos: THREE.Vector3; color: THREE.Color; power: number }[] = [];
  private world!: THREE.WebGLRenderTarget;
  private ao!: THREE.WebGLRenderTarget;
  private air!: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** What the glow layer may read: depth and colour of the solid world, before mist. */
  readonly soft = { tDepth: { value: null as THREE.Texture | null }, tWorld: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() } };
  private mAO; private mAir; private mDown; private mUp; private mGrade; private mCover;

  constructor(readonly renderer: THREE.WebGLRenderer, private samples = 4) {
    const recon = () => ({ tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() } });
    this.mAO = pass(AO, { ...recon(), uScale: { value: 1 } });
    this.mAir = pass(AIR, {
      ...recon(), tColor: { value: null }, tAO: { value: null }, uNoise: U.uNoise, uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uAOOn: { value: 1 },
      uAOTexel: { value: new THREE.Vector2() },
      uDeep: { value: new THREE.Color() }, uPale: { value: new THREE.Color() }, uWarm: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() },
      uRelief: { value: 0 }, uSunSide: { value: new THREE.Vector2() }, uBanks: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFog: U.uFog, uMistOn: { value: 0 }, tMist: { value: null },
      uGlow: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uGlowCol: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uStage: { value: this.stage }, uFeet: this.feet, uBlow: { value: this.blow }, uBlowCol: { value: this.blowColor },
    });
    this.mDown = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mCover = pass(COVER, { tMist: { value: null }, uTexel: { value: new THREE.Vector2() } });
    Object.assign(this.mCover, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.mUp = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } });
    this.mUp.blending = THREE.AdditiveBlending;
    this.mUp.transparent = true;
    this.mGrade = pass(GRADE, { tColor: { value: null }, tBloom: { value: null }, uTime: U.uTime, uExposure: { value: 1 }, uAspect: { value: 1 }, uTexel: { value: new THREE.Vector2() },
      uShadowTint: { value: new THREE.Color() }, uLightTint: { value: new THREE.Color() } });
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
  }

  /** Shapes the mist for a map. Without a plan it is plain drifting haze. */
  setMist(p?: MistPlan) {
    const a = this.mAir.uniforms;
    a.uRelief.value = p?.relief ?? 0;
    a.uBanks.value.forEach((v: THREE.Vector4, i: number) => v.set(...(p?.banks?.[i] ?? [0, 0, 1, 0])));
  }

  /** Keeps `m`'s colours by reference, so a mood that changes in place shows at once. */
  setMood(m: Mood) {
    const a = this.mAir.uniforms, g = this.mGrade.uniforms;
    a.uDeep.value = m.deep; a.uPale.value = m.pale; a.uWarm.value = m.warm; a.uHaze.value = m.haze; this.fog = m.fog ?? m.pale;
    g.uShadowTint.value = m.shadowTint; g.uLightTint.value = m.lightTint;
    this.mood = m;
  }

  setSize(w: number, h: number, samples = this.samples) {
    if (this.world && this.world.width === w && this.world.height === h && this.samples === samples) return;
    this.samples = samples;
    U.uCover.value = samples > 1 ? 1 : 0;
    this.world?.depthTexture?.dispose();
    for (const t of [this.world, this.ao, this.air, ...this.down, ...this.up]) t?.dispose();
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false } as const;
    this.world = new THREE.WebGLRenderTarget(w, h, { ...hdr, depthBuffer: true, samples: this.samples });
    this.world.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { depthBuffer: false });
    this.air = new THREE.WebGLRenderTarget(w, h, hdr);
    this.mist.setSize(w, h);
    this.down = [];
    this.up = [];
    for (let i = 0; i < LEVELS; i++) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      this.down.push(new THREE.WebGLRenderTarget(w, h, hdr));
    }
  }

  private draw(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qs, this.qc);
  }

  /** Pictures of one pixel, otherwise like those the solid world and the glow are drawn into: drivers prepare each shader for the kind of picture it draws. */
  lobbies() {
    const solid = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.samples, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    return { solid, glow: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }) };
  }

  /** Builds every shader the scene could need, hidden things included, so the first hit or new enemy does not freeze the picture. Asked for together, drivers build them side by side. */
  async warm(scene: THREE.Scene, fx: THREE.Scene, cam: THREE.Camera) {
    const r = this.renderer;
    r.setRenderTarget(this.world);
    const solid = r.compileAsync(scene, cam);
    r.setRenderTarget(this.air);
    const glow = r.compileAsync(fx, cam);
    r.setRenderTarget(null);
    await Promise.all([solid, glow]);
  }

  /** The picture's size in pixels. */
  size(out: THREE.Vector2) { return out.set(this.world.width, this.world.height); }

  /** One frame. `again` keeps the solid world as it was drawn last, for a picture in which only the air moves. */
  render(scene: THREE.Scene, fx: THREE.Scene, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, again = false) {
    const r = this.renderer, { width: w, height: h } = this.world;
    r.autoClear = true;
    if (!again) {
      gather(cam, h);
      r.setRenderTarget(this.world);
      r.render(scene, cam);
    }
    r.autoClear = false;
    const depth = this.world.depthTexture;
    for (const m of [this.mAO, this.mAir]) {
      m.uniforms.tDepth.value = depth;
      m.uniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
      m.uniforms.uInvView.value.copy(cam.matrixWorld);
      m.uniforms.uTexel.value.set(1 / w, 1 / h);
    }
    if (this.aoEnabled) {
      this.mAO.uniforms.uScale.value = cam.projectionMatrix.elements[5] * 0.5;
      this.draw(this.mAO, this.ao);
    }
    const a = this.mAir.uniforms;
    a.uAOOn.value = this.aoEnabled ? 1 : 0;
    a.tColor.value = this.world.texture;
    a.tAO.value = this.ao.texture;
    a.uAOTexel.value.set(1 / this.ao.width, 1 / this.ao.height);
    a.uCam.value.copy(cam.position);
    if (this.mood) a.uSunSide.value.set(this.mood.sunDir[0], this.mood.sunDir[2]).normalize();
    a.uMistOn.value = this.mist.on && !this.mist.chart ? 1 : 0;
    if (this.mist.on) {
      this.mist.render((m, to) => this.draw(m, to), cam, focus, depth, this.world, this.fog, a.uSunSide.value, this.lean);
      a.tMist.value = this.mist.out.texture;
    }
    for (let i = 0; i < 4; i++) {
      const g = this.glows[i];
      a.uGlow.value[i].set(g?.pos.x ?? 0, g?.pos.y ?? 0, g?.pos.z ?? 0, g?.power ?? 0);
      if (g) a.uGlowCol.value[i].set(g.color.r, g.color.g, g.color.b);
    }
    this.draw(this.mAir, this.air);

    this.soft.tDepth.value = depth;
    this.soft.tWorld.value = this.world.texture;
    this.soft.uRes.value.set(w, h);
    this.soft.uNF.value.set(cam.near, cam.far);
    r.setRenderTarget(this.air);
    r.render(fx, cam);
    if (this.mist.chart) {
      const m = this.mCover.uniforms, t = this.mist.out;
      m.tMist.value = t.texture; m.uTexel.value.set(1 / t.width, 1 / t.height);
      this.draw(this.mCover, this.air);
    }

    let src = this.air;
    if (this.lens.soft > 0.01 && !this.lean) src = this.lens.apply(src, depth, cam, (m, to) => this.draw(m, to));
    const seen = src;
    this.down.forEach((t, i) => {
      this.mDown.uniforms.tSrc.value = src.texture;
      this.mDown.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.draw(this.mDown, t);
      src = t;
    });
    for (let i = LEVELS - 1; i > 0; i--) {
      this.mUp.uniforms.tSrc.value = this.down[i].texture;
      this.mUp.uniforms.uTexel.value.set(1 / this.down[i].width, 1 / this.down[i].height);
      this.mUp.uniforms.uGain.value = 0.75;
      this.draw(this.mUp, this.down[i - 1]);
    }
    const g = this.mGrade.uniforms;
    g.tColor.value = seen.texture;
    g.tBloom.value = this.down[0].texture;
    g.uExposure.value = this.mood?.exposure ?? 0.6;
    g.uAspect.value = w / h;
    g.uTexel.value.set(1 / w, 1 / h);
    this.draw(this.mGrade, null);
  }
}
