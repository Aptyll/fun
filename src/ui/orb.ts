import { settings } from '../game/settings';

/** The colours of what an orb holds, from the depths to the surface, and of the light drifting in it. */
export interface Liquid { deep: string; mid: string; top: string; line: string; drift: string }

const TILE = 128;
let mist: HTMLCanvasElement | null = null;
/** Soft clouds that repeat in both directions, white on shade. */
function clouds() {
  if (mist) return mist;
  mist = document.createElement('canvas');
  mist.width = mist.height = TILE;
  const g = mist.getContext('2d', { willReadFrequently: true })!; // kept in ordinary memory: Safari can refuse to make a pattern of a canvas on the graphics card
  g.fillStyle = '#0008'; // dark between the clouds, so the liquid has depth
  g.fillRect(0, 0, TILE, TILE);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    const x = random() * TILE, y = random() * TILE, r = 9 + random() * 24, a = 0.06 + random() * 0.2;
    for (const dx of [-TILE, 0, TILE]) for (const dy of [-TILE, 0, TILE]) {
      const f = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      f.addColorStop(0, `rgba(255,255,255,${a})`); f.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = f;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  return mist;
}

/** How high a round glass is filled when it holds a share of what fits. By height alone, a sixth of the health would look like nothing. */
export function fillHeight(share: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) {
    const h = (lo + hi) / 2, a = Math.acos(1 - 2 * h);
    if ((a - Math.sin(a) * Math.cos(a)) / Math.PI < share) lo = h; else hi = h;
  }
  return (lo + hi) / 2;
}

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** A glass ball filled up to a level, for health and energy. The brass around it is part of the frame. */
export class Orb {
  readonly view = document.createElement('canvas');
  private g = this.view.getContext('2d')!;
  private shown = NaN;     // level on screen
  private trail = 0;       // pale level that lingers after a loss, showing what it cost
  private wait = 0;        // seconds before the trail drains
  private last = NaN;
  private slosh = 0;       // how much the surface rocks after a change
  private flash = 0;
  private fog: CanvasPattern | null | undefined;
  private empty = document.createElement('canvas'); private glass = document.createElement('canvas'); // what never changes behind and in front of the liquid, drawn once per size
  private drawn: [t: number, heat: number] = [0, 0];
  private due = 0;         // seconds until the next drawing

  /** `r`: radius in CSS pixels at full size. */
  constructor(private r: number, private liquid: Liquid, label: string) {
    this.view.setAttribute('role', 'meter');
    this.view.setAttribute('aria-label', label);
    this.view.setAttribute('aria-valuemin', '0');
  }

  resize(scale: number) {
    const S = Math.round(this.r * 2 * scale);
    if (S === this.view.width && S === this.view.height) return; // a new canvas is never square
    for (const c of [this.view, this.empty, this.glass]) c.width = c.height = S;
    this.blow(S);
    this.due = 0;
    if (!Number.isNaN(this.shown)) this.draw(...this.drawn); // behind a menu nothing else would fill it again
  }

  /** Paints the empty ball and the glass in front. */
  private blow(S: number) {
    const r = S / 2;
    let g = this.empty.getContext('2d')!, f = g.createRadialGradient(r, r * 0.8, r * 0.1, r, r, r);
    f.addColorStop(0, '#2c2029e6'); f.addColorStop(1, '#0b060af5');
    g.fillStyle = f; g.fillRect(0, 0, S, S);
    g = this.glass.getContext('2d')!;
    // the glass itself: dark towards the rim, a window of sky at the upper left, light gathered at the lower right
    f = g.createRadialGradient(r, r, r * 0.55, r, r, r);
    f.addColorStop(0, '#0a040800'); f.addColorStop(0.72, '#0a040840'); f.addColorStop(1, '#0a0408d8');
    g.fillStyle = f; g.fillRect(0, 0, S, S);
    g.save();
    g.translate(r * 0.66, r * 0.5); g.rotate(-0.62); g.scale(1, 0.55);
    f = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
    f.addColorStop(0, '#fff8eccc'); f.addColorStop(0.35, '#fff1dc66'); f.addColorStop(1, '#fff1dc00');
    g.fillStyle = f; g.fillRect(-r, -r, S, S);
    g.restore();
    g.lineWidth = r * 0.045; g.lineCap = 'round'; g.strokeStyle = '#ffe6c866';
    g.beginPath(); g.arc(r, r, r * 0.84, 0.35, 1.15); g.stroke();
  }

  /** Lights up for a moment. */
  blink() { this.flash = settings.calm ? 0.4 : 1; }

  /** `heat`: 0 to 1, how urgently it glows. */
  update(dt: number, t: number, now: number, max: number, heat = 0) {
    const ratio = Math.max(0, Math.min(1, now / max));
    if (Number.isNaN(this.shown)) this.shown = this.trail = ratio;
    if (now !== this.last) {
      if (now < this.last - max * 0.01) { this.wait = 0.45; this.slosh = Math.min(1, this.slosh + (this.last - now) / max * 4 + 0.25); }
      this.last = now;
      const said = `${Math.ceil(now)}`;
      if (this.view.getAttribute('aria-valuenow') !== said) { this.view.setAttribute('aria-valuenow', said); this.view.setAttribute('aria-valuemax', `${Math.round(max)}`); }
    }
    this.shown = Math.abs(this.shown - ratio) < 0.0005 ? ratio : damp(this.shown, ratio, ratio < this.shown ? 22 : 7, dt);
    this.wait -= dt;
    if (this.wait <= 0) this.trail -= dt * (0.12 + (this.trail - this.shown) * 3.2);
    this.trail = Math.max(this.shown, this.trail);
    this.slosh = Math.max(0, this.slosh - dt * 0.9);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.due -= dt;
    if (this.due > 0) return; // thirty times a second is plenty for a slow liquid
    this.due = 1 / 32;
    this.draw(t, heat);
  }

  private draw(t: number, heat: number) {
    this.drawn = [t, heat];
    const { g, liquid: L } = this, S = this.view.width, r = S / 2, still = settings.calm;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.clip();
    g.drawImage(this.empty, 0, 0);
    let f: CanvasGradient;

    const wave = S * (0.008 + 0.03 * this.slosh) * (still ? 0 : 1), y = (level: number) => S * (0.985 - 0.97 * fillHeight(level));
    const surface = (level: number, shift: number) => {
      const top = y(level);
      g.beginPath(); g.moveTo(0, S);
      for (let i = 0; i <= 16; i++) { const u = i / 16; g.lineTo(u * S, top + Math.sin(u * 7 + t * 2.3 + shift) * wave + Math.sin(u * 4 - t * 1.7) * wave * 0.7); }
      g.lineTo(S, S); g.closePath();
    };
    if (this.trail > this.shown + 0.004) { surface(this.trail, 0); g.fillStyle = '#ffdcae'; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; }
    if (this.shown > 0.002) {
      g.save();
      surface(this.shown, 0); g.clip();
      const top = y(this.shown);
      f = g.createLinearGradient(0, Math.min(top, r), 0, S);
      f.addColorStop(0, L.top); f.addColorStop(0.45, L.mid); f.addColorStop(1, L.deep);
      g.fillStyle = f; g.fillRect(0, 0, S, S);
      // two layers of cloud slide past each other, so it never seems to repeat
      g.globalCompositeOperation = 'overlay';
      if (this.fog === undefined) try { this.fog = g.createPattern(clouds(), 'repeat'); } catch (e) { this.fog = null; console.warn('The orbs do without clouds', e); } // never worth stopping the game for
      const layer = (dx: number, dy: number, k: number, a: number) => {
        if (!this.fog) return;
        const s = (S * k) / TILE;
        g.save();
        g.globalAlpha = a; g.fillStyle = this.fog;
        g.translate(-(dx % (S * k)), -(dy % (S * k))); g.scale(s, s);
        g.fillRect(-TILE * 2, -TILE * 2, TILE * 6, TILE * 6);
        g.restore();
      };
      const go = still ? 0 : t * S;
      layer(go * 0.030, go * 0.045, 1, 1); layer(-go * 0.042, go * 0.026, 0.66, 0.9);
      g.globalCompositeOperation = 'lighter';
      f = g.createRadialGradient(r, S * 0.72, 0, r, S * 0.72, r * 0.95);
      f.addColorStop(0, L.drift); f.addColorStop(1, '#00000000');
      g.globalAlpha = 0.42 + 0.35 * heat; g.fillStyle = f; g.fillRect(0, 0, S, S);
      // motes that rise
      g.fillStyle = L.line;
      if (!still) for (let i = 0; i < 9; i++) {
        const u = (t * (0.07 + (i % 4) * 0.02) + i * 0.37) % 1, x = r + Math.sin(i * 2.4 + t * 0.6) * r * 0.62, v = S - u * (S - top);
        g.globalAlpha = 0.55 * Math.sin(u * Math.PI);
        g.beginPath(); g.arc(x, v, S * (0.006 + (i % 3) * 0.003), 0, Math.PI * 2); g.fill();
      }
      g.restore();
      if (this.shown < 0.985) { surface(this.shown, 0); g.save(); g.clip(); g.lineWidth = S * 0.03; g.strokeStyle = L.line; g.globalAlpha = 0.85; g.stroke(); g.restore(); }
    }
    if (this.flash) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.flash * 0.6; g.fillStyle = L.drift; g.fillRect(0, 0, S, S); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

    g.drawImage(this.glass, 0, 0);
    g.restore();
  }
}
