import * as THREE from 'three';
import { U } from './material';
import { pass, RECON } from './pass';

/** Metres the plan of the mist covers in play and on the map of a land, and its size in pixels. */
const SPAN = 112, WIDE = 230, PLAN = 320;
/** Lowest and highest it stands, and how far around the hero it opens, in metres: over a sleeping village, and where there may be a fight. */
const VILLAGE = new THREE.Vector3(2.5, 4.9, 6.5), WILDS = new THREE.Vector3(1.0, 2.6, 9.5);
/** The trodden mist around the hero: cells along one side, and metres each covers. */
const CELLS = 64, CELL = 0.5, HALF = (CELLS * CELL) / 2;

/** Seen from above: how high the mist stands at each spot (r), how thick it is (g), how golden (b), and where it begins (a). Everything that shapes mist is decided here, once for each spot instead of once for each step of each ray. */
const SHAPE = /* glsl */ `
varying vec2 vUv; uniform vec4 uPlan, uGroundRect, uSunRect, uFront, uFoes[4], uLamp, uLampRect; uniform vec3 uHero; uniform vec2 uWind, uHere; uniform float uTime, uMurk, uVeil; uniform vec3 uBody; // lowest and highest it stands, and how far the hero sees
uniform sampler2D uNoise, uGroundMap, uPathMap, uSunMap, uLampMap, tWake, tSeen; uniform vec4 uSeen; uniform float uChart;
void main(){
  vec2 p = uPlan.xy + vUv/uPlan.zw, g = (p - uGroundRect.xy)*uGroundRect.zw;
  float ground = texture2D(uGroundMap, g).a*4.0 - 2.0, toPaving = texture2D(uPathMap, g).r;
  // slow swells with smaller ones riding on them. Read blurred: crisp noise looks like foam
  vec2 go = vec2(-0.9, 0.35)*(uTime*0.42 + uWind.y);
  float broad = textureLod(uNoise, (p + go)*0.017, 3.4).b, small = textureLod(uNoise, (p + go*1.5)*0.052 + 0.37, 2.5).r;
  float lump = smoothstep(0.24, 0.70, broad*0.55 + small*0.45);
  // it lies low over paving, so the way shows as a trough through it: a deep one in a village, where the road must lead to the lamp
  float homes = clamp((uMurk - uVeil)*4.0, 0.0, 1.0), high = mix(uBody.x, uBody.y, lump)*mix(mix(0.78, 0.5, homes), 1.0, smoothstep(-0.6*homes, 2.6, toPaving));
  // it sinks away around the hero, around enemies on the hunt, and where somebody just walked
  vec2 to = p - uHero.xz; float d = length(to), open = 1.0 - smoothstep(uBody.z - 3.2, uBody.z + 1.6, d + (small - 0.5)*3.4);
  for (int i = 0; i < 4; i++) if (uFoes[i].w > 0.0) { // and all the way from them to the hero, so no shot comes out of nothing
    vec2 line = uFoes[i].xz - uHero.xz; float k = clamp(dot(to, line)/max(dot(line, line), 0.01), 0.0, 1.0);
    open = max(open, uFoes[i].w*(1.0 - smoothstep(1.2, 2.4 + k*1.4, length(to - line*k) + (small - 0.5)*1.2)));
  }
  vec2 near = abs(p - uHere);
  if (max(near.x, near.y) < ${(HALF - 1).toFixed(1)}) open = max(open, texture2D(tWake, p/${(CELLS * CELL).toFixed(1)}).r*(1.0 - smoothstep(${(HALF - 5).toFixed(1)}, ${(HALF - 1).toFixed(1)}, max(near.x, near.y))));
  high = mix(high, 0.22 + 0.25*lump, open);
  // the village's light rolls it back: it heaps up before the edge, then thins from the ground up, and the last of it is gold
  float in_ = uFront.z - length(p - uFront.xy) + (small - 0.5)*2.4, burn = min(uFront.w*2.2, 1.0);
  float heap = (in_ + 2.2)/2.4, crest = exp(-heap*heap)*burn, gone = smoothstep(-0.4, 5.0, in_);
  // here and there it is thinner, and the light falls through in long soft lanes
  vec2 from = p - uFront.xy; float lane = smoothstep(0.50, 0.66, textureLod(uNoise, normalize(from + 0.001)*0.21 + 0.4, 3.0).r)*burn*exp(-max(-in_, 0.0)*0.07);
  high = (high + crest*1.7*(1.0 - open*0.8))*(1.0 - 0.62*lane);
  // homes stand in the lamp's way: behind them the mist stays blue, up to where the light passes over their roofs. What comes through a house glows in it
  float reach = 1.0, through = 0.0;
  if (uLamp.w > 0.0) {
    vec4 met = texture2D(uLampMap, (p - uLampRect.xy)*uLampRect.z);
    reach = mix(1.0, max(met.r, smoothstep(-1.4, 1.2, ground + high - (met.a*16.0 - 4.0))), 1.0 - smoothstep(26.0, 33.0, length(from)));
    through = met.g*met.g*burn*(1.0 - smoothstep(2.0, 9.0, -in_));
  }
  float thick = max(uMurk*(1.0 - gone), uVeil)*texture2D(uSunMap, (p - uSunRect.xy)*uSunRect.zw).b;
  float even = ground;
  if (uChart > 0.5) { // on the map of a land it covers what the hero has not reached, trees and all
    // looked at from so far away it needs broader swells, and gentle slopes where it ends
    vec2 q = (p - uSeen.xy)*uSeen.zw, e = 2.6*uSeen.zw;
    float big = textureLod(uNoise, (p + go*0.7)*0.0085, 3.8).b*0.62 + textureLod(uNoise, (p + go)*0.021 + 0.37, 3.6).r*0.38;
    float seen = (texture2D(tSeen, q + e).r + texture2D(tSeen, q - e).r + texture2D(tSeen, q + vec2(e.x, -e.y)).r + texture2D(tSeen, q - vec2(e.x, -e.y)).r)*0.25;
    seen = smoothstep(0.16, 0.92, seen + (big - 0.5)*0.4);
    high = max((1.0 - seen)*(8.0 + 6.0*(1.0 - seen)*smoothstep(0.25, 0.72, big)), high*step(0.001, thick));
    thick = max(thick, 1.0 - seen);
    even = mix(0.0, ground, seen); // terraces that nobody has seen don't show through as steps
  }
  gl_FragColor = vec4(even + high, thick, max(max(max(crest, lane*0.55), smoothstep(-3.5, 1.0, in_)*burn)*mix(0.12, 1.0, reach), through), ground - 0.4 + (uMurk > uVeil ? gone*3.4 : 0.0));
}`;

/** Walks through the mist along the line of sight: its light, and how much of what lies behind still shows. */
const WALK = /* glsl */ `
varying vec2 vUv; ${RECON}
uniform sampler2D tPlan, uNoise; uniform float uTime; uniform vec4 uPlan; uniform vec3 uCam, uHero, uLow, uHigh, uGold; uniform vec2 uSunSide; uniform float uSteps, uRoof, uMurk; uniform vec4 uFront;
void main(){
  vec2 uv = (floor(vUv/uTexel)+0.5)*uTexel;
  float z = texture2D(tDepth, uv).r;
  vec3 far = (uInvView*vec4(viewPos(uv), 1.0)).xyz, rd = far - uCam; float t = length(rd); rd /= t;
  float from = rd.y < 0.0 ? max(0.0, (uRoof - uCam.y)/rd.y) : 0.0, to = min(t, from + 46.0), left = 1.0;
  if (rd.y > 0.0) to = min(to, uCam.y < uRoof ? (uRoof - uCam.y)/rd.y : 0.0);
  if (rd.y < 0.0) to = min(to, (-2.6 - uCam.y)/rd.y); // below every floor
  vec3 light = vec3(0.0); float len = to - from, thin = mix(0.4, 1.0, smoothstep(0.12, 0.5, -rd.y)); // seen from low down there is so much of it that it would hide everything
  if (len > 0.0) {
    // the 4 by 4 pattern of starts is evened out again by the filter that joins this to the picture
    vec2 c4 = mod(floor(gl_FragCoord.xy), 4.0); float start = fract((c4.x*4.0 + c4.y)*7.0/16.0 + 0.03125);
    float bend = 1.0 + 0.8*smoothstep(12.0, 40.0, len), was = 0.0; // a long level look takes short steps first
    for (float i = 0.0; i < uSteps; i++) {
      float k = pow((i + start)/uSteps, bend), next = pow((i + 1.0)/uSteps, bend), step_ = (next - was)*len; was = next;
      vec3 p = uCam + rd*(from + k*len); vec2 q = (p.xz - uPlan.xy)*uPlan.zw;
      vec4 m = textureLod(tPlan, q, 0.0);
      // wisps: threads drawn out along the way the air moves, which fray the surface and stay faint inside
      float thread = textureLod(uNoise, vec2(p.x*0.075 + p.z*0.03 + uTime*0.012, p.z*0.13 - p.x*0.04 + p.y*0.11), 2.6).r - 0.5;
      float deep = m.r - p.y + thread*(uRoof > 10.0 ? 1.4 : 3.4), some = m.g*(1.0 + thread*1.2)*smoothstep(0.0, 1.8, deep)*smoothstep(0.0, 0.8, p.y - m.a);
      if (some > 0.002) {
        float slope = m.r - textureLod(tPlan, q + uSunSide*(uRoof > 10.0 ? 4.0 : 1.6)*uPlan.zw, 0.0).r; // falls away toward the light: a bright flank
        float lit = clamp(0.60 - deep*0.20 + slope*(uRoof > 10.0 ? 0.26 : 0.50), 0.0, 1.0);
        vec3 h = p - uHero; float own = exp(-dot(h.xz, h.xz)*0.015);
        vec3 c = mix(uLow, uHigh, lit)*(1.0 - vec3(0.0, 0.30, 0.62)*min(m.b, 1.0)) + uGold*(m.b*(0.5 + 0.9*lit) + own*0.30*(0.35 + lit)); // lit gold it gives back little blue, or it would turn pink
        float a = 1.0 - exp(-some*step_*0.95*thin);
        light += c*a*left; left *= 1.0 - a;
        if (left < 0.02) break;
      }
    }
  }
  // over a sleeping village the air pales with distance, row by row, so near roofs stand dark before far ones
  float air = uMurk*0.85*smoothstep(1.0, 15.0, t - distance(uCam, uHero))*(1.0 - smoothstep(-3.0, 5.0, uFront.z - distance(far.xz, uFront.xy)))*step(uRoof, 10.0);
  gl_FragColor = vec4(light + mix(uLow, uHigh, 0.42)*air*left, left*(1.0 - air));
}`;

/** Mist that lies on the ground and can be walked through. Costs nothing on maps and at times that have none. */
export class Mist {
  /** What the last pass joins to the picture: light, and in alpha what is left of the world behind. */
  readonly out: THREE.WebGLRenderTarget;
  /** While the map of a land is open: what the hero has seen of it. */
  chart: { rect: readonly number[]; tex: THREE.Texture } | null = null;
  private plan = new THREE.WebGLRenderTarget(PLAN, PLAN, { type: THREE.HalfFloatType, depthBuffer: false });
  private open = new Float32Array(CELLS * CELLS);
  private px = new Uint8Array(CELLS * CELLS);
  private wake = new THREE.DataTexture(this.px, CELLS, CELLS, THREE.RedFormat);
  private here = new THREE.Vector2(1e6, 1e6);
  private still = 0; // 1 while a boss fights: that fight is hard enough to read
  private shape; private walk;

  constructor() {
    this.out = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.wake.wrapS = this.wake.wrapT = THREE.RepeatWrapping;
    this.wake.minFilter = this.wake.magFilter = THREE.LinearFilter;
    this.wake.needsUpdate = true;
    const uPlan = { value: new THREE.Vector4(0, 0, 1 / SPAN, 1 / SPAN) }, { uNoise, uTime, uHero, uFoes, uGroundMap, uGroundRect, uPathMap, uSunMap, uSunRect, uFront, uMurk, uVeil, uWind, uLamp, uLampMap, uLampRect } = U;
    this.shape = pass(SHAPE, { uPlan, uNoise, uTime, uHero, uFoes, uGroundMap, uGroundRect, uPathMap, uSunMap, uSunRect, uFront, uMurk, uVeil, uWind, uLamp, uLampMap, uLampRect, uBody: { value: new THREE.Vector3() }, uHere: { value: this.here }, tWake: { value: this.wake }, tSeen: { value: null }, uSeen: { value: new THREE.Vector4() }, uChart: { value: 0 } });
    this.walk = pass(WALK, {
      uPlan, uHero, uNoise, uTime, uMurk, uFront, tPlan: { value: this.plan.texture }, tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() },
      uCam: { value: new THREE.Vector3() }, uSunSide: { value: new THREE.Vector2() }, uSteps: { value: 14 }, uRoof: { value: 7 },
      uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uGold: { value: new THREE.Color(1.0, 0.50, 0.17) },
    });
  }

  get on() { return this.chart !== null || U.uMurk.value > 0.002 || U.uVeil.value > 0.002; }

  /** Somebody or something stands or passes there: within `dt` the mist parts a little more, up to `r` metres around, and slowly closes again. */
  part(x: number, z: number, r: number, dt: number) {
    if (!this.on) return;
    const n = Math.ceil(r / CELL) + 1, ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
      const wx = (i + 0.5) * CELL, wz = (j + 0.5) * CELL;
      if (Math.abs(wx - this.here.x) > HALF || Math.abs(wz - this.here.y) > HALF) continue;
      const v = THREE.MathUtils.smoothstep(r - Math.hypot(wx - x, wz - z), -0.3, r * 0.7), o = (j & (CELLS - 1)) * CELLS + (i & (CELLS - 1));
      if (v > this.open[o]) this.open[o] = Math.min(v, this.open[o] + dt * 3);
    }
  }

  /** Follows the hero, and lets parted mist flow together again. */
  update(dt: number, hero: { x: number; z: number }, foes: Iterable<{ hunting: boolean; pos: { x: number; z: number } }> = [], duel = false) {
    this.still = THREE.MathUtils.clamp(this.still + (duel ? dt : -dt * 0.4), 0, 1);
    U.uVeil.value *= 1 - this.still;
    if (!this.on) return;
    const { open, px, here } = this, x = Math.round(hero.x / CELL) * CELL, z = Math.round(hero.z / CELL) * CELL;
    if (Math.abs(x - here.x) + Math.abs(z - here.y) > 6) open.fill(0); // jumped here
    else if (x !== here.x || z !== here.y) this.forget(x, z);
    here.set(x, z);
    const close = dt * 0.16;
    for (let i = 0; i < open.length; i++) { if (open[i] > 0) open[i] = Math.max(0, open[i] - close); px[i] = open[i] * 255; }
    this.part(hero.x, hero.z, 4.2, 1);
    for (const { hunting, pos } of foes) if (hunting) this.part(pos.x, pos.z, 3.4, dt); // whoever is after the hero stays in sight until it falls or gives up
    this.wake.needsUpdate = true;
  }

  /** The cells wrap around, so those that come into reach still hold what lay on the other side. */
  private forget(x: number, z: number) {
    const { open, here } = this, ci = Math.round(x / CELL), cj = Math.round(z / CELL), oi = Math.round(here.x / CELL), oj = Math.round(here.y / CELL), h = CELLS / 2;
    for (let j = cj - h; j < cj + h; j++) for (let i = ci - h; i < ci + h; i++) if (i < oi - h || i >= oi + h || j < oj - h || j >= oj + h) open[(j & (CELLS - 1)) * CELLS + (i & (CELLS - 1))] = 0;
  }

  setSize(w: number, h: number) { this.out.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }

  /** Draws it for this view. `draw` fills a target with a pass. */
  render(draw: (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, depth: THREE.Texture | null, size: { width: number; height: number }, fog: THREE.Color, sunSide: THREE.Vector2, lean: boolean) {
    const s = this.shape.uniforms, w = this.walk.uniforms, span = this.chart ? WIDE : SPAN, px = span / PLAN;
    // moves along in whole pixels, or its edges would shimmer; further ahead than behind, because the view reaches further there
    s.uPlan.value.x = Math.round((focus.x - span / 2) / px) * px; s.uPlan.value.y = Math.round((focus.z - span * 0.6) / px) * px;
    s.uBody.value.lerpVectors(WILDS, VILLAGE, THREE.MathUtils.clamp((U.uMurk.value - U.uVeil.value) * 4, 0, 1));
    s.uChart.value = this.chart ? 1 : 0;
    if (this.chart) { const [x, z, wide, deep] = this.chart.rect; s.uSeen.value.set(x, z, 1 / wide, 1 / deep); s.tSeen.value = this.chart.tex; }
    s.uPlan.value.z = s.uPlan.value.w = 1 / span;
    draw(this.shape, this.plan);
    w.tDepth.value = depth;
    w.uInvProj.value.copy(cam.projectionMatrixInverse); w.uInvView.value.copy(cam.matrixWorld);
    w.uTexel.value.set(1 / size.width, 1 / size.height);
    w.uCam.value.copy(cam.position); w.uSunSide.value.copy(sunSide);
    w.uSteps.value = this.chart ? 20 : lean ? 7 : 14; w.uRoof.value = this.chart ? 17 : 7;
    w.uLow.value.setRGB(fog.r * 0.52, fog.g * 0.55, fog.b * 0.68); w.uHigh.value.setRGB(fog.r * 2.0, fog.g * 2.15, fog.b * 2.3);
    draw(this.walk, this.out);
  }
}
