import type * as THREE from 'three';
import { onSetting, type Settings } from '../game/settings';
import { keepGrass } from '../world/foliage';
import { CHOICES, Governor, LADDER, type Level, START, startAfter } from './governor';
import type { Pipeline } from './pipeline';
import type { SunShadow } from './shadow';

const KEY = 'fun.autoquality';
/** Where `auto` settled last time, and the frame time it could not improve on, so it does not go looking again on every visit. */
const remembered = (): [number, number] => {
  try {
    const [rung, stuck] = JSON.parse(localStorage.getItem(KEY) ?? '[]') as number[];
    return [Number.isInteger(rung) && rung >= 0 ? startAfter(Math.min(rung, LADDER.length - 1)) : START, stuck > 0 ? stuck : 0];
  } catch { return [START, 0]; }
};

/** Times the graphics card, in browsers that allow it (mostly Chrome and Edge on computers). */
class CardClock {
  private gl: WebGL2RenderingContext;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
  private query: WebGLQuery | null = null;
  private open = false;
  constructor(r: THREE.WebGLRenderer) {
    this.gl = r.getContext() as WebGL2RenderingContext;
    const find = () => { this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.query = null; this.open = false; };
    find();
    r.domElement.addEventListener('webglcontextrestored', find);
  }
  start() {
    if (!this.ext || this.query) return; // one frame in flight at a time is plenty
    this.query = this.gl.createQuery();
    if (!this.query) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.query);
    this.open = true;
  }
  stop() { if (this.open) { this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.open = false; } }
  /** Milliseconds for the last frame that finished, once. */
  read(): number | null {
    const { gl, ext, query } = this;
    if (!ext || !query || this.open || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return null;
    const ns = gl.getQueryParameter(query, gl.QUERY_RESULT) as number, bad = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
    gl.deleteQuery(query);
    this.query = null;
    return bad || !(ns > 0) ? null : ns / 1e6;
  }
}

/** Applies the player's quality choice, and on `auto` finds the best the machine can hold. */
export class Quality {
  level: Level = CHOICES.high;
  readonly clock: CardClock;
  /** The card's time for a recent frame, or null when the browser keeps it to itself. */
  card: number | null = null;
  private auto: Governor | null = null;
  private held = false;

  constructor(private r: THREE.WebGLRenderer, private camera: THREE.PerspectiveCamera, private pipe: Pipeline, private sun: SunShadow) {
    this.clock = new CardClock(r);
    addEventListener('resize', () => this.fit());
  }

  /** Follow the setting, now and whenever it changes. */
  follow() { this.held = false; onSetting('quality', (c) => { if (!this.held) this.choose(c); else this.wanted = c; }); }
  private wanted: Settings['quality'] = 'auto';

  private choose(c: Settings['quality']) {
    this.wanted = c;
    if (c in CHOICES) { this.auto = null; this.use(CHOICES[c as keyof typeof CHOICES]); return; }
    const [rung, stuck] = remembered(), g = (this.auto = new Governor(rung, () => this.native(), (to) => {
      this.use(LADDER[to]);
      try { localStorage.setItem(KEY, JSON.stringify([to, g.gaveUp])); } catch { /* private window */ }
    }));
    g.gaveUp = stuck;
    g.settling = this.arriving;
    this.use(g.level);
  }

  /** Fixes a level for measuring, whatever the setting says. `null` hands control back. */
  hold(l: Level | null) {
    this.held = l !== null;
    if (l) this.use(l); else this.choose(this.wanted);
  }

  /** Pixels in the window at its full sharpness. */
  native() { const pr = Math.min(devicePixelRatio, 2); return Math.max(2, innerWidth) * Math.max(2, innerHeight) * pr * pr; }

  use(l: Level) {
    this.level = l;
    this.sun.resize(l.shadow);
    keepGrass(l.grass, l.plain);
    this.pipe.lean = l.name === 'low';
    this.fit();
  }

  /** Sizes the picture to the window within the level's limit. */
  fit() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio, 2) * Math.min(1, Math.sqrt(this.level.pixels / this.native()));
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    this.pipe.setSize(Math.floor(w * pr), Math.floor(h * pr), this.level.samples);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** One frame of ordinary play took this long. */
  frame(ms: number) {
    const g = this.clock.read();
    if (g !== null) this.card = g;
    if (!this.held) this.auto?.frame(ms, g);
  }
  pause() { this.auto?.pause(); }

  private arriving = false;
  /** Say so while textures and models are still coming in. */
  settling(on: boolean) { this.arriving = on; if (this.auto) { this.auto.settling = on; this.auto.pause(); } }

  get label() { return `${this.wanted === 'auto' ? 'auto, ' : ''}${this.level.name}`; }
}
