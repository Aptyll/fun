import * as THREE from 'three';
import { onSetting } from '../game/settings';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';

// Warnings painted on the ground before a blow lands. Every enemy uses these, so the player learns one language:
// the outline shows where, the fill shows when. The blow lands the moment the fill touches the outline.
// The paint is projected onto whatever the depth buffer holds, so it lies on grass and rubble as well as on paving.

export type Warning =
  /** Around the position. */
  | { shape: 'circle'; radius: number }
  /** Ahead of the position. `arc` is half the opening, in radians; `from` leaves the middle free. */
  | { shape: 'fan'; radius: number; arc: number; from?: number }
  /** From the position straight ahead. */
  | { shape: 'lane'; length: number; width: number }
  /** A band that travels outward and reaches `radius` when the time is up. It has no fill: the band itself is the danger. */
  | { shape: 'wave'; radius: number; width: number };

export interface Telegraph {
  /** Move or turn it while the enemy still aims. */
  readonly at: THREE.Vector3;
  heading: number;
  /** 0 to 1, where 1 is the moment of the blow. */
  readonly progress: number;
  /** True for a point (or a body of `radius` around it) inside the painted area, so damage always matches what was shown. */
  covers(p: { x: number; z: number }, radius?: number): boolean;
  /** Fades it at once, for a blow that will not come. */
  cancel(): void;
}

/** Hot pink: the hostile colour. Nothing friendly in the world uses it. */
export const HOSTILE = new THREE.Color(1.0, 0.055, 0.30);

const MAX = 48, FADE = 0.28, KIND = { circle: 0, fan: 1, lane: 2, wave: 3 } as const;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Live extends Telegraph { size: Warning; start: number; end: number; gone: number; seed: number }

const VERT = /* glsl */ `
attribute vec4 aAt, aSize, aTime; // place+heading, kind+three measures, start+blow+cancelled+seed
varying vec3 vView, vWorld; flat varying vec4 vAt, vSize, vTime;
void main(){
  vAt = aAt; vSize = aSize; vTime = aTime;
  int kind = int(aSize.x + 0.5); float s = sin(aAt.w), c = cos(aAt.w);
  vec3 half3 = vec3(aSize.y + 0.3, 1.1, aSize.y + 0.3), mid = vec3(0.0, 0.1, 0.0);
  if (kind == 2) { half3 = vec3(aSize.z*0.5 + 0.3, 1.1, aSize.y*0.5 + 0.3); mid.z = aSize.y*0.5; }
  vec3 p = position*2.0*half3 + mid; // the unit cube grows around everything that may be painted
  vec4 w = vec4(aAt.xyz + vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z), 1.0);
  vec4 v = viewMatrix*w; vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v;
}`;

const FRAG = /* glsl */ `
uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uColor; uniform float uMarks, uOver;
varying vec3 vView, vWorld; flat varying vec4 vAt, vSize, vTime;
void main(){
  float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
  vec3 p = cameraPosition + vWorld*(z/-vView.z) - vAt.xyz;
  float low = smoothstep(-1.0, -0.7, p.y)*smoothstep(0.95, 0.45, p.y); // grass tips are painted, bodies above the knee are not
  if (low <= 0.0) discard;
  float s = sin(vAt.w), c = cos(vAt.w), T = max(vTime.y - vTime.x, 1e-3), k = clamp((uTime - vTime.x)/T, 0.0, 1.0);
  vec2 q = vec2(c*p.x - s*p.z, s*p.x + c*p.z); // x to its side, y ahead
  int kind = int(vSize.x + 0.5); float r = length(q), R = vSize.y;
  // d: metres inside the outline; e: metres by which the fill has passed this point
  float d, e;
  if (kind == 0) { d = R - r; e = R*k - r; }
  else if (kind == 1) {
    float a = abs(atan(q.x, q.y)), side = (vSize.z - a)*r; // arc length to the straight edges
    if (vSize.z > 3.1) side = 9.0;
    d = min(min(R - r, r - vSize.w), side); e = mix(vSize.w, R, k) - r;
  } else if (kind == 2) { d = min(min(q.y, R - q.y), vSize.z*0.5 - abs(q.x)); e = R*k - q.y; }
  else { d = vSize.z*0.5 - abs(r - R*k); e = 1.0; }
  float px = fwidth(r) + 0.012; if (px > 0.2) px = 0.02; // a jump in depth is not a wide pixel
  float in_ = smoothstep(-px, px, d);
  float grain = texture2D(uNoise, (p.xz + vAt.xz)*0.21 + vTime.w).r*0.6 + texture2D(uNoise, (p.xz + vAt.xz)*0.63).g*0.4;
  float after = clamp((uTime - vTime.y)/${FADE.toFixed(2)}, 0.0, 1.0), stop = clamp((uTime - vTime.z)/0.16, 0.0, 1.0);
  float on = smoothstep(0.0, 0.10, uTime - vTime.x)*(1.0-after)*(1.0-stop)*low;
  float line = in_*smoothstep(0.10 + px, 0.05, d), glow = exp(-max(d, 0.0)*3.2)*in_, halo = exp(-max(-d, 0.0)*9.0)*(1.0-in_);
  float rim = (1.0-in_)*smoothstep(-0.12, -0.03, d); // dark, so warnings that overlap keep their own outlines
  float fill = in_*smoothstep(-px, px, e), lip = in_*exp(-abs(e)*7.0)*step(0.02, k);
  float urge = smoothstep(0.72, 1.0, k), blow = step(vTime.y, uTime)*(1.0-after);
  vec3 col; float a;
  if (kind == 3) {
    float crest = in_*(0.55 + 0.75*grain);
    float out_ = 1.0 - smoothstep(0.82, 1.0, k)*0.6;
    col = uColor*(crest*2.4 + halo*0.8)*out_ + vec3(1.0,0.72,0.80)*in_*exp(-pow(abs(r - R*k)/(vSize.z*0.16), 2.0))*1.5*out_; a = in_*0.55;
  } else {
    col = uColor*(line*2.6 + glow*0.55 + halo*0.30 + in_*0.13 + fill*(0.42 + 0.55*grain)*(1.0 + urge*0.9) + lip*1.1) + vec3(1.0,0.75,0.82)*(line*0.35*urge + in_*blow*0.40);
    a = in_*0.22 + fill*0.26 + line*0.4 + rim*0.5;
  }
  // with marks on, a white outline and stripes say "danger" without the colour
  float stripe = smoothstep(0.42, 0.50, abs(fract((p.x + p.z)*0.9) - 0.5)*2.0)*smoothstep(0.98, 0.90, abs(fract((p.x + p.z)*0.9) - 0.5)*2.0);
  float white = uMarks*max(in_*smoothstep(0.17 + px, 0.11, d), 0.55*stripe*in_*(kind == 3 ? 0.0 : 1.0)*(0.35 + 0.65*step(0.0, e)));
  col = mix(col, vec3(1.1), white); a = mix(a, 0.95, white);
  if (uOver > 0.5) { // drawn again above fire and smoke: only the outline and the moving edge, so where and when stay readable in any brawl
    float edge = kind == 3 ? in_*smoothstep(0.16 + px, 0.08, d) : max(max(line, lip*0.55), fill*0.24*urge); // and in its last moments a share of the fill
    col = mix(uColor*2.4, vec3(1.1), uMarks*in_*smoothstep(0.17 + px, 0.11, d)); a = min(0.92, edge + rim*0.35); col *= edge*0.9;
  }
  gl_FragColor = vec4(col*on, clamp(a, 0.0, uOver > 0.5 ? 0.92 : 0.8)*on);
}`;

export class Telegraphs {
  readonly mesh = new THREE.Group();
  private live: Live[] = [];
  private time = 0;
  private data: Record<'aAt' | 'aSize' | 'aTime', THREE.InstancedBufferAttribute>;
  private geo = new THREE.InstancedBufferGeometry();

  constructor(pipe: Pipeline, fx: THREE.Object3D) {
    const uMarks = { value: 0 };
    const cube = new THREE.BoxGeometry(1, 1, 1), row = () => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    onSetting('marks', (on) => { uMarks.value = +on; });
    this.geo.index = cube.index;
    this.geo.setAttribute('position', cube.getAttribute('position'));
    this.data = { aAt: row(), aSize: row(), aTime: row() };
    for (const [n, a] of Object.entries(this.data)) this.geo.setAttribute(n, a);
    for (const over of [0, 1]) {
      const m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
        uniforms: { ...pipe.soft, uMarks, uOver: { value: over }, uTime: U.uTime, uNoise: U.uNoise, uColor: { value: HOSTILE } }, vertexShader: VERT, fragmentShader: FRAG,
        transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.BackSide, // back faces: still drawn with the camera inside the box
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      }));
      m.frustumCulled = false;
      m.renderOrder = over ? 8 : -3; // under every other effect, and its outline over them
      this.mesh.add(m);
    }
    this.mesh.visible = false;
    fx.add(this.mesh);
  }

  /** Paints a warning at ground position `at`. The blow lands `seconds` from now; the caller deals the damage itself. */
  start(size: Warning, at: THREE.Vector3, heading: number, seconds: number): Telegraph {
    const own = this, start = this.time, end = start + seconds;
    const w: Live = {
      size, at: at.clone(), heading, start, end, gone: 1e9, seed: Math.random(),
      get progress() { return Math.min(1, Math.max(0, (own.time - start) / seconds)); },
      cancel() { if (w.gone > own.time) w.gone = own.time; },
      covers(p, radius = 0) {
        const x = p.x - w.at.x, z = p.z - w.at.z, r = Math.hypot(x, z);
        if (size.shape === 'circle') return r - radius <= size.radius;
        if (size.shape === 'wave') return Math.abs(r - size.radius * w.progress) <= size.width / 2 + radius;
        if (size.shape === 'fan') {
          if (r - radius > size.radius || r + radius < (size.from ?? 0)) return false;
          return Math.abs(wrap(Math.atan2(x, z) - w.heading)) - Math.asin(Math.min(1, radius / Math.max(r, 1e-3))) <= size.arc;
        }
        const s = Math.sin(w.heading), c = Math.cos(w.heading), side = Math.abs(c * x - s * z), ahead = s * x + c * z;
        return side - radius <= size.width / 2 && ahead >= -radius && ahead - radius <= size.length;
      },
    };
    if (this.live.length === MAX) this.live.shift();
    this.live.push(w);
    return w;
  }

  /** Whether a blow is announced within `reach` metres of a point. */
  near(p: THREE.Vector3, reach: number) { return this.live.some((w) => this.time < w.end && w.gone > this.time && w.at.distanceTo(p) < reach); }

  /** Removes all of them at once, for example on travel. */
  clear() { this.live.length = 0; }

  update(t: number) {
    this.time = t;
    this.live = this.live.filter((w) => t < w.end + FADE && t < w.gone + 0.16);
    this.mesh.visible = this.live.length > 0;
    this.geo.instanceCount = this.live.length;
    this.live.sort((a, b) => b.end - a.end).forEach((w, i) => { // the next to land lies on top
      const s = w.size, { aAt, aSize, aTime } = this.data;
      aAt.setXYZW(i, w.at.x, w.at.y, w.at.z, w.heading);
      if (s.shape === 'lane') aSize.setXYZW(i, KIND.lane, s.length, s.width, 0);
      else aSize.setXYZW(i, KIND[s.shape], s.radius, s.shape === 'fan' ? s.arc : s.shape === 'wave' ? s.width : 0, s.shape === 'fan' ? s.from ?? 0 : 0);
      aTime.setXYZW(i, w.start, w.end, w.gone, w.seed);
    });
    if (this.live.length) for (const a of Object.values(this.data)) a.needsUpdate = true;
  }
}
