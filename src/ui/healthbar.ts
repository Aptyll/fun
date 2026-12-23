import type { Health } from '../game/health';

// The rules this follows are in docs/HUD.md.
const W = 300, H = 18, TIP = 9;  // CSS pixels at full size; TIP is how far the ends taper
const LOW = 0.3;                 // below this share of health the screen edges warn

const CSS = `
#health { position: fixed; left: 50%; bottom: 26px; pointer-events: none; transform: translateX(-50%); filter: drop-shadow(0 2px 4px #0009); }
#danger { position: fixed; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, #a0101800 50%, #9c0c1ad0 108%); }
`;

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** The hero's health: a slim bar, plus red screen edges when it runs low. */
export class HealthBar {
  private view = document.createElement('canvas');
  private danger = document.createElement('div');
  private g = this.view.getContext('2d')!;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private shown: number;  // red level on screen
  private trail: number;  // pale level that lingers after a hit, showing what it cost
  private wait = 0;       // seconds before the trail drains
  private last = NaN;
  private stale = true;   // the canvas needs redrawing

  constructor(private health: Health, before: Element) {
    this.shown = this.trail = health.ratio;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.view.id = 'health';
    this.danger.id = 'danger';
    this.view.setAttribute('role', 'meter');
    this.view.setAttribute('aria-label', 'Health');
    this.view.setAttribute('aria-valuemin', '0');
    before.before(this.danger, this.view);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private resize() {
    const size = Math.min(1.4, Math.max(0.8, innerHeight / 900)), pr = Math.min(3, devicePixelRatio) * size;
    this.view.style.width = `${W * size}px`;
    this.view.style.height = `${H * size}px`;
    this.view.width = Math.round(W * pr);
    this.view.height = Math.round(H * pr);
    this.g.setTransform(this.view.width / W, 0, 0, this.view.height / H, 0, 0);
    this.stale = true;
  }

  update(dt: number, t: number) {
    const { health } = this, ratio = health.ratio, shown = this.shown, trail = this.trail;
    if (health.current !== this.last) {
      if (health.current < this.last) this.wait = 0.45;
      this.last = health.current;
      this.view.setAttribute('aria-valuemax', `${health.max}`);
      this.view.setAttribute('aria-valuenow', `${Math.ceil(health.current)}`);
    }
    this.shown = Math.abs(shown - ratio) < 0.0005 ? ratio : damp(shown, ratio, ratio < shown ? 26 : 7, dt);
    this.wait -= dt;
    if (this.wait <= 0) this.trail -= dt * (0.12 + (trail - this.shown) * 3.2);
    this.trail = Math.max(this.shown, this.trail);

    const low = Math.max(0, 1 - ratio / LOW), breath = this.calm.matches || health.dead ? 1 : 0.8 + 0.2 * Math.sin(t * 5);
    this.danger.style.opacity = (Math.sqrt(low) * breath).toFixed(3);

    if (this.stale || this.shown !== shown || this.trail !== trail) this.draw();
    this.stale = false;
  }

  private draw() {
    const { g } = this, down = (...stops: string[]) => {
      const f = g.createLinearGradient(0, 0, 0, H);
      stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
      return f;
    };
    // a long bar with pointed ends, shrunk by `inset` on every side
    const shape = (inset: number) => {
      const slope = inset * 1.42, a = slope, b = W - slope, t = inset, u = H - inset;
      g.beginPath();
      g.moveTo(a, H / 2); g.lineTo(a + TIP - inset, t); g.lineTo(b - TIP + inset, t);
      g.lineTo(b, H / 2); g.lineTo(b - TIP + inset, u); g.lineTo(a + TIP - inset, u);
      g.closePath();
    };
    g.clearRect(0, 0, W, H);
    shape(0); g.fillStyle = '#1a1119'; g.fill();                                   // iron
    shape(1.5); g.fillStyle = down('#f0c878', '#a8743a', '#5e3a22'); g.fill();     // brass, lit from above
    shape(3); g.fillStyle = down('#0d060b', '#2a161f'); g.fill();                  // empty
    g.save();
    g.clip();
    const at = (r: number) => 4.3 + (W - 8.6) * r;
    if (this.trail > this.shown) {
      g.fillStyle = '#ffd9a0';
      g.fillRect(0, 0, at(this.trail), H);
    }
    if (this.shown > 0) {
      g.fillStyle = down('#ff6a58', '#e2293a', '#c4182d', '#7d0c20');
      g.fillRect(0, 0, at(this.shown), H);
    }
    g.restore();
  }
}
