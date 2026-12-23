/**
 * Compresses pictures on the graphics card, so that a texture takes a quarter of the memory. The files we publish stay small .webp and .avif pictures:
 * the formats a card reads directly would be three times the download. Colour and shine become BC7, bumps become BC5, both 16 bytes for 4 x 4 pixels.
 * Every desktop card of the last ten years reads them; `able()` says whether this one does.
 */
import type { Decoded } from './picture';
import * as THREE from 'three';

/** `shine` keeps only green and blue, roughness and metal. `relief` keeps red and green, for stone whose height hides in the red and that has no metal. */
export type Use = 'colour' | 'bumps' | 'shine' | 'relief';
export interface Squeezed { format: THREE.CompressedPixelFormat; width: number; height: number; mipmaps: { data: Uint8Array; width: number; height: number }[] }

const HEAD = /* glsl */ `
precision highp float; precision highp int;
uniform highp sampler2D tPic; uniform int uLevel; uniform ivec2 uFrom, uSize;
out highp uvec4 block;
ivec2 at(int i){ return min((ivec2(gl_FragCoord.xy) - uFrom)*4 + ivec2(i & 3, i >> 2), uSize - 1); }`;

/**
 * BC7. Most blocks are one line through colour space with 16 steps (mode 6), fitted and then improved by least squares. Where that leaves a visible error,
 * the block may be cut in two along one of 64 set shapes, each side with a line of its own (mode 1). Shine has two values that change apart from
 * each other where metal meets paint, so there it may be stored as two separate rows of steps (mode 4).
 */
const COLOUR = /* glsl */ `${HEAD}
uniform bool uShine;
const int W4[16] = int[16](0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64), W3[8] = int[8](0,9,18,27,37,46,55,64), W2[4] = int[4](0,21,43,64);
const uint SHAPE[64] = uint[64](0xccccu, 0x8888u, 0xeeeeu, 0xecc8u, 0xc880u, 0xfeecu, 0xfec8u, 0xec80u, 0xc800u, 0xffecu, 0xfe80u, 0xe800u, 0xffe8u, 0xff00u, 0xfff0u, 0xf000u, 0xf710u, 0x008eu, 0x7100u, 0x08ceu, 0x008cu, 0x7310u, 0x3100u, 0x8cceu, 0x088cu, 0x3110u, 0x6666u, 0x366cu, 0x17e8u, 0x0ff0u, 0x718eu, 0x399cu, 0xaaaau, 0xf0f0u, 0x5a5au, 0x33ccu, 0x3c3cu, 0x55aau, 0x9696u, 0xa55au, 0x73ceu, 0x13c8u, 0x324cu, 0x3bdcu, 0x6996u, 0xc33cu, 0x9966u, 0x0660u, 0x0272u, 0x04e4u, 0x4e40u, 0x2720u, 0xc936u, 0x936cu, 0x39c6u, 0x639cu, 0x9336u, 0x9cc6u, 0x817eu, 0xe718u, 0xccf0u, 0x0fccu, 0x7744u, 0xee22u);
const int SECOND[64] = int[64](15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,2,8,2,2,8,8,15,2,8,2,2,8,8,2,2,15,15,6,8,2,8,15,15,2,8,2,2,2,15,15,6,6,2,6,8,15,15,2,2,15,15,15,15,15,2,2,15); // where each shape's second side starts: that step is stored without its top bit
const int EVERY = 0xffff;
vec3 px[16]; int ix[16];
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(1e-6)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
bool has(int set, int i){ return (set >> i & 1) == 1; }
uvec4 word = uvec4(0u); int filled = 0;
void put(uint v, int bits){
  int n = filled >> 5, off = filled & 31;
  word[n] |= v << off;
  if (off + bits > 32) word[n + 1] |= v >> (32 - off);
  filled += bits;
}
struct Line { ivec3 e0, e1; int p0, p1; float err; };
// mode 6 keeps 7 bits a channel and one lowest bit for each end, mode 1 keeps 6 and one lowest bit that both ends share
ivec3 full(ivec3 e, int p, bool fine){ ivec3 v = e*2 + p; return fine ? v : v*2 + (v >> 6); }
ivec3 snap(vec3 v, int p, bool fine){ return ivec3(clamp(floor(((fine ? v : v*127.0/255.0) - float(p))*0.5 + 0.5), 0.0, fine ? 127.0 : 63.0)); }
void attempt(inout Line best, int set, vec3 a, vec3 b, int p0, int p1, bool fine){
  Line q = Line(snap(a, p0, fine), snap(b, p1, fine), p0, p1, 0.0);
  ivec3 i0 = full(q.e0, p0, fine), i1 = full(q.e1, p1, fine);
  vec3 c0 = vec3(i0), d = vec3(i1 - i0);
  float dd = max(dot(d, d), 1e-6), top = fine ? 15.0 : 7.0; int jx[16];
  for (int i = 0; i < 16; i++) if (has(set, i)) {
    int k = int(clamp(dot(px[i] - c0, d)/dd, 0.0, 1.0)*top + 0.5), w = fine ? W4[k] : W3[k];
    vec3 off = vec3((i0*(64 - w) + i1*w + 32) >> 6) - px[i];
    q.err += dot(off, off); jx[i] = k;
  }
  if (q.err < best.err) { best = q; for (int i = 0; i < 16; i++) if (has(set, i)) ix[i] = jx[i]; }
}
int lowest(vec3 v){ vec3 a = floor(v*0.5 + 0.5)*2.0 - v, b = floor(v*0.5)*2.0 + 1.0 - v; return dot(b, b) < dot(a, a) ? 1 : 0; }
void both(inout Line best, int set, vec3 a, vec3 b, bool fine){
  a = clamp(a, 0.0, 255.0); b = clamp(b, 0.0, 255.0);
  if (fine) attempt(best, set, a, b, lowest(a), lowest(b), fine);
  else { attempt(best, set, a, b, 0, 0, fine); attempt(best, set, a, b, 1, 1, fine); }
}
/** The best line through the pixels in \`set\`. \`cut\` gets the ones on its far half. */
Line fit(int set, bool fine, out int cut){
  vec3 mean = vec3(0.0), lo = vec3(255.0), hi = vec3(0.0), A = vec3(0.0), B = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 16; i++) if (has(set, i)) { mean += px[i]; n += 1.0; lo = min(lo, px[i]); hi = max(hi, px[i]); }
  mean /= n;
  for (int i = 0; i < 16; i++) if (has(set, i)) { vec3 d = px[i] - mean; A += d*d; B += d.xxy*d.yzz; } // spread: xx yy zz, xy xz yz
  vec3 axis = hi - lo;
  if (B.x + B.y < 0.0) axis.x = -axis.x;
  if (B.z < 0.0) axis.z = -axis.z;
  for (int i = 0; i < 6; i++) { axis = vec3(dot(vec3(A.x, B.x, B.y), axis), dot(vec3(B.x, A.y, B.z), axis), dot(vec3(B.y, B.z, A.z), axis)); axis /= max(max(abs(axis.x), max(abs(axis.y), abs(axis.z))), 1e-6); }
  float l = length(axis), s = 0.0, t = 0.0; axis = l > 1e-4 ? axis/l : vec3(0.0);
  cut = 0;
  for (int i = 0; i < 16; i++) if (has(set, i)) { float k = dot(px[i] - mean, axis); s = min(s, k); t = max(t, k); if (k > 0.0) cut |= 1 << i; }
  Line best = Line(ivec3(0), ivec3(0), 0, 0, 1e9);
  both(best, set, mean + axis*s, mean + axis*t, fine);
  for (int r = 0; r < 2; r++) {
    float aa = 0.0, ab = 0.0, bb = 0.0; vec3 xa = vec3(0.0), xb = vec3(0.0);
    for (int i = 0; i < 16; i++) if (has(set, i)) { float b = float(fine ? W4[ix[i]] : W3[ix[i]])/64.0, a = 1.0 - b; aa += a*a; ab += a*b; bb += b*b; xa += a*px[i]; xb += b*px[i]; }
    float det = aa*bb - ab*ab;
    if (abs(det) < 1e-3) break;
    both(best, set, (xa*bb - xb*ab)/det, (xb*aa - xa*ab)/det, fine);
  }
  return best;
}
void turn(inout Line l, int set, int top){ // the other way round, for a first step that would need its top bit
  ivec3 e = l.e0; l.e0 = l.e1; l.e1 = e; int p = l.p0; l.p0 = l.p1; l.p1 = p;
  for (int i = 0; i < 16; i++) if (has(set, i)) ix[i] = top - ix[i];
}
int bits(int v){ int n = 0; for (; v != 0; v &= v - 1) n++; return n; }

/** One channel in \`steps\` steps between ends of 5 or 6 bits. */
struct Row { int a, b; int at[16]; float err; };
Row row(int c, int depth, int steps){
  float lo = 255.0, hi = 0.0, top = float((1 << depth) - 1);
  for (int i = 0; i < 16; i++) { lo = min(lo, px[i][c]); hi = max(hi, px[i][c]); }
  Row best; best.err = 1e9;
  for (int n = 0; n < 9; n++) { // both ends, and each a notch either way
    int a = int(clamp(floor(lo*top/255.0 + 0.5) + float(n % 3 - 1), 0.0, top)), b = int(clamp(floor(hi*top/255.0 + 0.5) + float(n / 3 - 1), 0.0, top));
    int A = a << (8 - depth) | a >> (2*depth - 8), B = b << (8 - depth) | b >> (2*depth - 8); Row q; q.a = a; q.b = b; q.err = 0.0;
    for (int i = 0; i < 16; i++) {
      int k = B == A ? 0 : int(clamp((px[i][c] - float(A))/float(B - A), 0.0, 1.0)*float(steps - 1) + 0.5), w = steps == 8 ? W3[k] : W2[k];
      float off = float((A*(64 - w) + B*w + 32) >> 6) - px[i][c];
      q.err += off*off; q.at[i] = k;
    }
    if (q.err < best.err) best = q;
  }
  if (best.at[0] >= steps/2) { int t = best.a; best.a = best.b; best.b = t; for (int i = 0; i < 16; i++) best.at[i] = steps - 1 - best.at[i]; }
  return best;
}

void encode(){
  for (int i = 0; i < 16; i++) { vec3 c = texelFetch(tPic, at(i), uLevel).rgb; px[i] = floor((uShine ? vec3(0.0, c.gb) : srgb(c))*255.0 + 0.5); }
  int cut, none; Line one = fit(EVERY, true, cut);
  if (one.err > 160.0) { // about two steps of 255 in every value
    int kept[16] = ix;
    if (uShine) {
      Row rough = row(1, 6, 8), metal = row(2, 5, 4);
      if (rough.err + metal.err < one.err) {
        put(16u, 5); put(2u, 2); put(0u, 1); // green sits in the alpha row
        put(0u, 10); put(0u, 10); put(uint(metal.a), 5); put(uint(metal.b), 5); put(uint(rough.a), 6); put(uint(rough.b), 6);
        for (int i = 0; i < 16; i++) put(uint(metal.at[i]), i == 0 ? 1 : 2);
        for (int i = 0; i < 16; i++) put(uint(rough.at[i]), i == 0 ? 2 : 3);
        return;
      }
    } else {
      // the shapes that come closest to how the line splits the block
      int near[2] = int[2](0, 0), far[2] = int[2](99, 99);
      for (int s = 0; s < 64; s++) {
        int d = bits(int(SHAPE[s]) ^ cut); d = min(d, 16 - d);
        if (d < far[0]) { far[1] = far[0]; near[1] = near[0]; far[0] = d; near[0] = s; }
        else if (d < far[1]) { far[1] = d; near[1] = s; }
      }
      float best = one.err; int shape = -1, steps[16]; Line l0, l1;
      for (int n = 0; n < 2; n++) {
        int two = int(SHAPE[near[n]]), first = EVERY ^ two;
        Line a = fit(first, false, none), b = fit(two, false, none);
        if (a.err + b.err < best) {
          best = a.err + b.err; shape = near[n];
          if (ix[0] > 3) turn(a, first, 7);
          if (ix[SECOND[shape]] > 3) turn(b, two, 7);
          l0 = a; l1 = b; steps = ix;
        }
      }
      if (shape >= 0) {
        put(2u, 2); put(uint(shape), 6);
        for (int c = 0; c < 3; c++) { put(uint(l0.e0[c]), 6); put(uint(l0.e1[c]), 6); put(uint(l1.e0[c]), 6); put(uint(l1.e1[c]), 6); }
        put(uint(l0.p0), 1); put(uint(l1.p0), 1);
        for (int i = 0; i < 16; i++) put(uint(steps[i]), i == 0 || i == SECOND[shape] ? 2 : 3);
        return;
      }
    }
    ix = kept;
  }
  if (ix[0] > 7) turn(one, EVERY, 15);
  put(64u, 7);
  for (int c = 0; c < 3; c++) { put(uint(one.e0[c]), 7); put(uint(one.e1[c]), 7); }
  put(127u, 7); put(127u, 7); put(uint(one.p0), 1); put(uint(one.p1), 1);
  for (int i = 0; i < 16; i++) put(uint(ix[i]), i == 0 ? 3 : 4);
}
void main(){ encode(); block = word; }`;

/** BC5, for two values that have little to do with each other: x and y of the bump each get eight steps between two ends of their own. The game works out z. */
const BUMPS = /* glsl */ `${HEAD}
uniform bool uPlain;
uvec2 channel(float v[16]){
  float lo = 255.0, hi = 0.0, best = 1e9;
  for (int i = 0; i < 16; i++) { lo = min(lo, v[i]); hi = max(hi, v[i]); }
  if (hi - lo < 0.5) return uvec2(uint(hi) | uint(lo) << 8, 0u); // one value: every step is the first end
  float a = hi, b = lo; uvec2 res = uvec2(0u);
  for (int n = 0; n < 4; n++) {
    float A = clamp(floor(a + 0.5), 0.0, 255.0), B = clamp(floor(b + 0.5), 0.0, 255.0);
    if (A <= B) break; // eight steps need the larger end first
    float sum = 0.0, aa = 0.0, ab = 0.0, bb = 0.0, xa = 0.0, xb = 0.0; uvec2 bits = uvec2(uint(A) | uint(B) << 8, 0u);
    for (int i = 0; i < 16; i++) {
      float k = clamp(floor((A - v[i])/(A - B)*7.0 + 0.5), 0.0, 7.0), w = k/7.0, off = mix(A, B, w) - v[i];
      sum += off*off;
      aa += (1.0 - w)*(1.0 - w); ab += (1.0 - w)*w; bb += w*w; xa += (1.0 - w)*v[i]; xb += w*v[i];
      uint code = k < 0.5 ? 0u : k > 6.5 ? 1u : uint(k) + 1u; int at = 16 + i*3;
      if (at < 32) bits.x |= code << at; else bits.y |= code << (at - 32);
      if (at == 31) bits.y |= code >> 1;
    }
    if (sum < best) { best = sum; res = bits; }
    float det = aa*bb - ab*ab;
    if (abs(det) < 1e-4) break;
    a = (xa*bb - xb*ab)/det; b = (xb*aa - xa*ab)/det;
  }
  return res;
}
void main(){
  float x[16], y[16];
  for (int i = 0; i < 16; i++) {
    vec3 n = texelFetch(tPic, at(i), uLevel).xyz;
    if (uLevel > 0 && !uPlain) n = normalize(n*2.0 - 1.0)*0.5 + 0.5; // averaged bumps are too short, and z is worked out as if they were not
    x[i] = floor(n.x*255.0 + 0.5); y[i] = floor(n.y*255.0 + 0.5);
  }
  block = uvec4(channel(x), channel(y));
}`;

const LONG = 1000, OFTEN = 3; // a card that leaves a small step waiting this many ms, this many times, has no time for compressing
const STRIP = 256; // rows of pixels sent in one go, so that no frame has to wait for a whole picture

export class Press {
  private scene = new THREE.Scene(); private cam = new THREE.Camera();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private mats: Record<'colour' | 'bumps', THREE.ShaderMaterial>;
  private paper: THREE.DataTexture | null = null; private sheet: THREE.WebGLRenderTarget | null = null;
  /** Rows of blocks compressed in one go. Finds its own size: see `breathe`. */
  private rows = 16;
  private waits = 0;

  constructor(private r: THREE.WebGLRenderer) {
    const make = (fragmentShader: string) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false,
      uniforms: { tPic: { value: null }, uLevel: { value: 0 }, uFrom: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uShine: { value: false }, uPlain: { value: false } },
    });
    this.mats = { colour: make(COLOUR), bumps: make(BUMPS) };
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Then the rest had better stay plain: more memory, but the picture gets sharp in seconds instead of minutes. */
  get slow() { return this.waits >= OFTEN; }

  /** Lets frames of play through, and learns from how long the card was busy how much to give it next time. */
  private async breathe() {
    if (this.slow) return; // finish this one without waiting
    const gl = this.r.getContext() as WebGL2RenderingContext, done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), from = performance.now();
    gl.flush();
    if (!done) return; // the card was taken away
    do await wait(2); while (gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED);
    gl.deleteSync(done);
    const ms = performance.now() - from; // includes any frame that was in line before this
    if (ms > LONG && !document.hidden) this.waits++;
    if (ms < 9) this.rows = Math.min(128, this.rows * 2); else if (ms > 40) this.rows = Math.max(8, this.rows / 2);
    await wait(6);
  }

  /** `hurry` does it without pauses, for when nothing is being played. */
  async squeeze(image: Decoded, use: Use, hurry: () => boolean): Promise<Squeezed> {
    const { r } = this, { width: w, height: h } = image, levels = Math.floor(Math.log2(Math.max(w, h))) + 1, rest = async () => { if (!hurry()) await this.breathe(); };
    const paper = this.sizePaper(w, h, use), two = use === 'bumps' || use === 'relief', m = this.mats[two ? 'bumps' : 'colour'], u = m.uniforms;
    const part = new THREE.Texture(image);
    for (let y = 0, step = 0; y < h; y += step) {
      step = Math.min(h - y, hurry() || !(image instanceof ImageBitmap) ? h : STRIP); // an <img> is unpacked anew for each strip
      paper.generateMipmaps = y + step >= h; // the smaller sizes are made once, when the picture is whole
      r.copyTextureToTexture(part, paper, new THREE.Box2(new THREE.Vector2(0, y), new THREE.Vector2(w, y + step)), new THREE.Vector2(0, y));
      await rest();
    }
    // every size side by side on one sheet: the whole picture at the left, the smaller ones in a column beside it
    const blocks = (n: number, l: number) => Math.ceil(Math.max(1, n >> l) / 4), spots = Array.from({ length: levels }, (_, l) => ({ x: l ? blocks(w, 0) : 0, y: 0, w: blocks(w, l), h: blocks(h, l) }));
    for (let l = 2; l < levels; l++) spots[l].y = spots[l - 1].y + spots[l - 1].h;
    const last = spots[levels - 1], W = spots[0].w + (levels > 1 ? spots[1].w : 0), H = Math.max(spots[0].h, last.y + last.h), sheet = this.sizeSheet(W, H);
    this.quad.material = m;
    u.tPic.value = paper; u.uShine.value = use === 'shine'; u.uPlain.value = use === 'relief';
    let l = 0;
    for (const s of spots) {
      for (let y = 0, step = 0; y < s.h; y += step) {
        step = Math.min(s.h - y, hurry() ? s.h : this.rows);
        u.uLevel.value = l; u.uFrom.value.set(s.x, s.y); u.uSize.value.set(Math.max(1, w >> l), Math.max(1, h >> l));
        sheet.viewport.set(s.x, s.y + y, s.w, step);
        const was = r.getRenderTarget(), clear = r.autoClear;
        r.setRenderTarget(sheet); r.autoClear = false;
        r.render(this.scene, this.cam);
        r.setRenderTarget(was); r.autoClear = clear;
        if (s.w > 32) await rest();
      }
      l++;
    }
    const all = new Uint32Array(W * H * 4);
    await r.readRenderTargetPixelsAsync(sheet, 0, 0, W, H, all);
    const mipmaps = spots.map((s, l) => {
      const data = new Uint32Array(s.w * s.h * 4);
      for (let y = 0; y < s.h; y++) data.set(all.subarray(((s.y + y) * W + s.x) * 4, ((s.y + y) * W + s.x + s.w) * 4), y * s.w * 4);
      return { data: new Uint8Array(data.buffer), width: Math.max(1, w >> l), height: Math.max(1, h >> l) };
    });
    return { format: two ? THREE.RED_GREEN_RGTC2_Format : THREE.RGBA_BPTC_Format, width: w, height: h, mipmaps };
  }

  private sizePaper(w: number, h: number, use: Use) {
    const space = use === 'colour' ? THREE.SRGBColorSpace : THREE.NoColorSpace, had = this.paper;
    if (had && had.image.width === w && had.image.height === h && had.colorSpace === space) return had;
    had?.dispose();
    const t = (this.paper = new THREE.DataTexture(null, w, h));
    t.colorSpace = space; t.generateMipmaps = true; t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter;
    t.source.dataReady = false; // room only, filled strip by strip
    t.needsUpdate = true;
    this.r.initTexture(t);
    return t;
  }

  private sizeSheet(w: number, h: number) {
    const had = this.sheet;
    if (had && had.width === w && had.height === h) return had;
    had?.dispose();
    return (this.sheet = new THREE.WebGLRenderTarget(w, h, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }));
  }

  /** Gives back the working memory. It is taken again when the next picture comes. */
  rest() { this.paper?.dispose(); this.sheet?.dispose(); this.paper = this.sheet = null; }
}

/** Whether this card reads both formats and can do the work. A machine that draws with its processor has no card memory to save, and would take minutes. */
export function able(r: THREE.WebGLRenderer) {
  const info = r.extensions.get('WEBGL_debug_renderer_info') as WEBGL_debug_renderer_info | null, gl = r.getContext(), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return ['EXT_texture_compression_bptc', 'EXT_texture_compression_rgtc', 'EXT_color_buffer_float'].every((e) => r.extensions.has(e)) && (FORCED || !/swiftshader|llvmpipe|softpipe|basic render/i.test(name));
}
/** `?squeeze` tries it anyway, for tools on machines without a card. */
const FORCED = new URLSearchParams(location.search).has('squeeze');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
