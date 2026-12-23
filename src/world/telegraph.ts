import * as THREE from 'three';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import { onSetting } from '../game/settings';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { edgeDist } from './layout';

// Warnings painted on the ground before a blow lands. Every enemy uses these, so the player learns one language:
// the outline shows where, the fill shows when. The blow lands the moment the fill touches the outline.
// The paint is projected onto whatever the depth buffer holds, so it lies on grass and rubble as well as on paving.

export type Warning =
  /** Around the position. */
  | { shape: 'circle'; radius: number; /** For blows that come many at a time: the inside stays faint until the last moment, so the ground is not covered in pink. Outline and moving edge are as clear as ever. */ faint?: true }
  /** Ahead of the position. `arc` is half the opening, in radians; `from` leaves the middle free. */
  | { shape: 'fan'; radius: number; arc: number; from?: number }
  /** From the position straight ahead. */
  | { shape: 'lane'; length: number; width: number }
  /** A band that travels outward and reaches `radius` when the time is up. It has no fill: the band itself is the danger. It sets out from `from` metres (0 if left out). */
  | { shape: 'wave'; radius: number; width: number; from?: number };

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

interface Live extends Telegraph { size: Warning; start: number; end: number; gone: number; seed: number; /** How much of its fill it keeps, 0 to 1: less while others that land sooner lie over it. */ share: number; /** The ground under it, and where that was measured. */ lie: number[]; lieAt: number[] }

/** How much of `a` lies under `b`, 0 to 1, taken as if both were round. */
function overlap(a: Live, b: Live) {
  const round = ({ size, at, heading }: Live) => size.shape === 'lane' ? [at.x + Math.sin(heading) * size.length / 2, at.z + Math.cos(heading) * size.length / 2, size.length / 2] : [at.x, at.z, size.radius];
  const [ax, az, ar] = round(a), [bx, bz, br] = round(b);
  return THREE.MathUtils.clamp((ar + br - Math.hypot(ax - bx, az - bz)) / (2 * Math.min(ar, br)), 0, 1) * Math.min(1, (br / ar) ** 2);
}

/** The shape of the ground under a warning, so the paint reaches all of it: slope along x and z, how far the ground dips below and rises above the fitted shape, its three bends, and the most it rises or falls. */
function lieOf(w: Live): number[] {
  const { size, at, heading } = w, dots: number[][] = [];
  const look = (side: number, ahead: number) => {
    const s = Math.sin(heading), c = Math.cos(heading), x = c * side + s * ahead, z = -s * side + c * ahead;
    if (edgeDist(at.x + x, at.z + z) > 0) dots.push([x, z, floorAt(at.x + x, at.z + z) - at.y]); // the cliff's drop is nobody's ground
  };
  if (size.shape === 'lane') for (let i = 0; i <= 6; i++) for (const k of [-0.5, 0.5]) look(size.width * k, (size.length * i) / 6);
  else {
    const arc = size.shape === 'fan' ? Math.min(size.arc, Math.PI) : Math.PI, n = arc > 1.6 ? 8 : 4;
    for (const r of [0.35, 0.7, 1]) for (let i = 0; i < n; i++) { const a = arc > 1.6 ? (i / n) * 2 * arc : (i / (n - 1) - 0.5) * 2 * arc; look(Math.sin(a) * size.radius * r, Math.cos(a) * size.radius * r); }
  }
  // the smooth hill or hollow through the warning's own place that fits best: least squares, held back a little so few points cannot bend it wildly
  const row = ([x, z]: number[]) => [x, z, x * x, x * z, z * z], M = Array.from({ length: 5 }, (_, i) => Array.from({ length: 6 }, (_, k) => (i === k ? 0.5 : 0)));
  for (const d of dots) { const r = row(d); for (let i = 0; i < 5; i++) { for (let k = 0; k < 5; k++) M[i][k] += r[i] * r[k]; M[i][5] += r[i] * d[2]; } }
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k < 6; k++) M[j][k] -= f * M[i][k]; }
  const g = [0, 0, 0, 0, 0];
  for (let i = 4; i >= 0; i--) { let v = M[i][5]; for (let k = i + 1; k < 5; k++) v -= M[i][k] * g[k]; g[i] = v / M[i][i]; }
  let low = 0, high = 0, down = 0, up = 0;
  for (const d of dots) { const r = row(d), off = d[2] - r.reduce((n, v, i) => n + v * g[i], 0); low = Math.min(low, off); high = Math.max(high, off); down = Math.min(down, d[2]); up = Math.max(up, d[2]); }
  return [g[0], g[1], low, Math.min(high, 0.4), g[2], g[3], g[4], Math.max(up, -down) * 1.3];
}

const VERT = /* glsl */ `
attribute vec4 aAt, aSize, aTime, aLie, aBend; // place+heading, kind+three measures, start+blow+cancelled+(share of its fill in hundredths, then its seed), slope of the ground+dip+rise, bends of the ground+how much it rises or falls
varying vec3 vView, vWorld; flat varying vec4 vAt, vSize, vTime, vLie, vBend;
void main(){
  vAt = aAt; vSize = aSize; vTime = aTime; vLie = aLie; vBend = aBend;
  int kind = int(aSize.x + 0.5); float s = sin(aAt.w), c = cos(aAt.w);
  vec3 half3 = vec3(aSize.y + 0.3, 1.1, aSize.y + 0.3), mid = vec3(0.0, 0.1, 0.0);
  if (kind == 2) { half3 = vec3(aSize.z*0.5 + 0.3, 1.1, aSize.y*0.5 + 0.3); mid.z = aSize.y*0.5; }
  half3.y += aBend.w;
  vec3 p = position*2.0*half3 + mid; // the unit cube grows around everything that may be painted
  vec4 w = vec4(aAt.xyz + vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z), 1.0);
  vec4 v = viewMatrix*w; vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v;
}`;

const FRAG = /* glsl */ `
uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uColor; uniform float uMarks, uOver;
varying vec3 vView, vWorld; flat varying vec4 vAt, vSize, vTime, vLie, vBend;
void main(){
  float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
  vec3 p = cameraPosition + vWorld*(z/-vView.z) - vAt.xyz;
  float over = p.y - dot(vLie.xy, p.xz) - dot(vBend.xyz, vec3(p.x*p.x, p.x*p.z, p.z*p.z)); // height above the ground, not above the warning's middle
  float low = smoothstep(vLie.z - 1.0, vLie.z - 0.7, over)*smoothstep(vLie.w + 0.95, vLie.w + 0.45, over); // grass tips are painted, bodies above the knee are not
  if (low <= 0.0) discard;
  float flat_ = mix(0.3, 1.0, smoothstep(vLie.w + 0.55, vLie.w + 0.15, over)); // the fill stays on the ground: whoever stands in it keeps their own colours, only the outline crosses their feet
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
  else { d = vSize.z*0.5 - abs(r - mix(vSize.w, R, k)); e = 1.0; }
  float px = fwidth(r) + 0.012; if (px > 0.2) px = 0.02; // a jump in depth is not a wide pixel
  float in_ = smoothstep(-px, px, d);
  float grain = texture2D(uNoise, (p.xz + vAt.xz)*0.21 + vTime.w).r*0.6 + texture2D(uNoise, (p.xz + vAt.xz)*0.63).g*0.4;
  float after = clamp((uTime - vTime.y)/${FADE.toFixed(2)}, 0.0, 1.0), stop = clamp((uTime - vTime.z)/0.16, 0.0, 1.0);
  float on = smoothstep(0.0, 0.10, uTime - vTime.x)*pow(1.0-after, 2.5)*(1.0-stop)*low; // gone fast: from the hit on, the blow itself has the stage
  float line = in_*smoothstep(0.10 + px, 0.05, d), glow = exp(-max(d, 0.0)*3.2)*in_, halo = exp(-max(-d, 0.0)*9.0)*(1.0-in_);
  float rim = (1.0-in_)*smoothstep(-0.12, -0.03, d); // dark, so warnings that overlap keep their own outlines
  float fill = in_*smoothstep(-px, px, e), lip = in_*exp(-abs(e)*7.0)*step(0.02, k);
  float solid = kind == 0 ? 1.0 - vSize.w*mix(0.80, 0.62, smoothstep(0.80, 1.0, k)) : 1.0; float share = floor(vTime.w)*0.01; // where warnings lie over each other their fills would add up to one pink sheet: whoever lands later gives way
  fill *= solid*share; glow *= mix(1.0, solid, 0.5)*share; halo *= share; lip *= mix(0.4, 1.0, share); solid *= share;
  float urge = smoothstep(0.72, 1.0, k), blow = step(vTime.y, uTime)*(1.0-after);
  vec3 col; float a;
  if (kind == 3) {
    float crest = in_*(0.55 + 0.75*grain);
    float out_ = 1.0 - smoothstep(0.82, 1.0, k)*0.6;
    col = uColor*(crest*2.4 + halo*0.8)*out_ + vec3(1.0,0.72,0.80)*in_*exp(-pow(abs(r - mix(vSize.w, R, k))/(vSize.z*0.16), 2.0))*1.5*out_; a = in_*0.55;
  } else {
    // the paint is thickest at the front that travels and thins out behind it, in brushed patches, so the ground still shows through
    float brush = smoothstep(0.34, 0.62, grain), body = fill*(0.10 + 0.55*exp(-max(e, 0.0)*3.2/R))*(0.30 + 0.85*brush)*(1.0 + urge*0.4)*flat_;
    col = uColor*(line*3.0 + glow*0.62 + halo*0.30 + in_*0.05*flat_*share + body + lip*1.5*flat_) + vec3(1.0,0.75,0.82)*(line*(0.22 + 0.35*urge) + in_*blow*0.34*flat_*share);
    a = (in_*0.20*solid + fill*0.12)*flat_ + line*0.45 + rim*0.5;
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
  private now = { value: 0 }; // the fight's own clock: it stands still behind the gear screen while the world's runs on
  private data: Record<'aAt' | 'aSize' | 'aTime' | 'aLie' | 'aBend', THREE.InstancedBufferAttribute>;
  private geo = new THREE.InstancedBufferGeometry();

  constructor(pipe: Pipeline, fx: THREE.Object3D) {
    const uMarks = { value: 0 };
    const cube = new THREE.BoxGeometry(1, 1, 1), row = () => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    onSetting('marks', (on) => { uMarks.value = +on; });
    this.geo.index = cube.index;
    this.geo.setAttribute('position', cube.getAttribute('position'));
    this.data = { aAt: row(), aSize: row(), aTime: row(), aLie: row(), aBend: row() };
    for (const [n, a] of Object.entries(this.data)) this.geo.setAttribute(n, a);
    for (const over of [0, 1]) {
      const m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
        uniforms: { ...pipe.soft, uMarks, uOver: { value: over }, uTime: this.now, uNoise: U.uNoise, uColor: { value: HOSTILE } }, vertexShader: VERT, fragmentShader: FRAG,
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
      size, at: at.clone(), heading, start, end, gone: 1e9, seed: Math.random() * 0.99, share: 1, lie: [], lieAt: [],
      get progress() { return Math.min(1, Math.max(0, (own.time - start) / seconds)); },
      cancel() { if (w.gone > own.time) w.gone = own.time; },
      covers(p, radius = 0) {
        const x = p.x - w.at.x, z = p.z - w.at.z, r = Math.hypot(x, z);
        if (size.shape === 'circle') return r - radius <= size.radius;
        if (size.shape === 'wave') return Math.abs(r - THREE.MathUtils.lerp(size.from ?? 0, size.radius, w.progress)) <= size.width / 2 + radius;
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

  /** Marks a body of `radius` stands in now, once they have been there for `seen` seconds, for those who step out of them. Rings that run and marks too wide to leave are not among them. */
  over(p: { x: number; z: number }, radius: number, seen: number): readonly { at: THREE.Vector3; heading: number; size: Warning }[] {
    return this.live.filter((w) => this.time < w.end && w.gone > this.time && this.time - w.start > seen && w.size.shape !== 'wave' && !('radius' in w.size && w.size.radius > 9) && w.covers(p, radius));
  }

  /** Removes all of them at once, for example on travel. */
  clear() { this.live.length = 0; }

  update(t: number) {
    const dt = Math.max(0, t - this.time);
    this.time = this.now.value = t;
    this.live = this.live.filter((w) => t < w.end + FADE && t < w.gone + 0.16);
    this.mesh.visible = this.live.length > 0;
    this.geo.instanceCount = this.live.length;
    this.live.sort((a, b) => b.end - a.end).forEach((w, i) => { // the next to land lies on top
      const s = w.size, { aAt, aSize, aTime, aLie, aBend } = this.data, here = [w.at.x, w.at.z, w.heading, s.shape === 'lane' ? s.length : s.radius];
      if (here.some((v, k) => !(Math.abs(v - w.lieAt[k]) < 0.05))) { w.lie = lieOf(w); w.lieAt = here; } // measured again only when it moves
      aLie.setXYZW(i, w.lie[0], w.lie[1], w.lie[2], w.lie[3]); aBend.setXYZW(i, w.lie[4], w.lie[5], w.lie[6], w.lie[7]);
      aAt.setXYZW(i, w.at.x, w.at.y, w.at.z, w.heading);
      if (s.shape === 'lane') aSize.setXYZW(i, KIND.lane, s.length, s.width, 0);
      else aSize.setXYZW(i, KIND[s.shape], s.radius, s.shape === 'fan' ? s.arc : s.shape === 'wave' ? s.width : 0, s.shape === 'fan' || s.shape === 'wave' ? s.from ?? 0 : +!!s.faint);
      const over = s.shape === 'wave' ? 0 : this.live.slice(i + 1).reduce((n, o) => n + (o.size.shape === 'wave' || o.gone <= t || o.end <= t ? 0 : overlap(w, o)), 0);
      w.share = damp(w.share, 1 / (1 + over * 3), 14, dt);
      aTime.setXYZW(i, w.start, w.end, w.gone, Math.round(w.share * 100) + w.seed);
    });
    if (this.live.length) for (const a of Object.values(this.data)) a.needsUpdate = true;
  }
}
