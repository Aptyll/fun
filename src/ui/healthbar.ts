import type { Health } from '../game/health';

// Frame layout in CSS pixels at full size. Must match WIN, FULL, W and H in tools/blender/hud.py (56 px per unit).
const U = 56, W = 10.4 * U, H = 2.3 * U;
const WIN = { x: (5.2 - 3.62) * U, y: (1.15 - 0.4) * U, w: 7.74 * U, h: 0.8 * U };
const EMPTY = (3.62 - 3.24) * U, FULL = (3.62 + 4.03) * U; // liquid ends, measured from the window's left edge
const LOW = 0.3; // below this share of health the bar starts to warn

const CSS = `
#health { position: fixed; left: 50%; bottom: 14px; width: ${W}px; height: ${H}px; margin-left: ${-W / 2}px; pointer-events: none;
  transform-origin: 50% 100%; filter: drop-shadow(0 5px 7px #0008); user-select: none; }
#health canvas { position: absolute; left: ${WIN.x}px; top: ${WIN.y}px; width: ${WIN.w}px; height: ${WIN.h}px; cursor: inherit; }
#health img { position: absolute; inset: 0; width: 100%; height: 100%; }
#health i { position: absolute; left: ${(5.2 - 4.24) * U - 62}px; top: ${H / 2 - 62}px; width: 124px; height: 124px; opacity: 0; mix-blend-mode: screen;
  background: radial-gradient(circle, #ff5a48 0, #e0203488 32%, #c0102000 66%); }
#health u { position: absolute; left: ${(5.2 - 4.24) * U - 35}px; top: ${H / 2 - 35}px; width: 70px; height: 70px; border-radius: 50%; background: #10060ec0; opacity: 0; transition: opacity .5s; }
#health b { position: absolute; left: ${WIN.x + (EMPTY + FULL) / 2}px; top: ${WIN.y + WIN.h / 2}px; transform: translate(-50%, -52%); color: #fff1dc; white-space: nowrap;
  font: 700 21px/1 "Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", "Times New Roman", serif; letter-spacing: .04em;
  font-variant-numeric: lining-nums tabular-nums; text-shadow: 0 0 3px #22060c, 0 1px 2px #22060c, 0 2px 5px #22060c; }
#danger { position: fixed; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, #a0101800 50%, #9c0c1ad0 108%); }
`;

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Soft blotches that tile sideways, scrolled in two layers to make the liquid churn. */
function swirl(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // fixed seed, so screenshots repeat
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.18 + rnd() * 0.5) * h, light = rnd() > 0.45;
    for (const ox of [-w, 0, w]) {
      g.save();
      g.translate(x + ox, y); g.scale(2.6, 0.7);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
      f.addColorStop(0, light ? 'rgba(255,120,84,.34)' : 'rgba(70,0,22,.42)');
      f.addColorStop(1, light ? 'rgba(255,120,84,0)' : 'rgba(70,0,22,0)');
      g.fillStyle = f;
      g.fillRect(-r, -r, 2 * r, 2 * r);
      g.restore();
    }
  }
  return c;
}

/** The player's health: a baked metal frame over liquid drawn live. */
export class HealthBar {
  private root = document.createElement('div');
  private danger = document.createElement('div');
  private view = document.createElement('canvas');
  private pulse = document.createElement('i');
  private dark = document.createElement('u'); // puts the heart out at zero health
  private label = document.createElement('b');
  private g = this.view.getContext('2d')!;
  private tex = swirl(512, 64);
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private shown: number;      // liquid level on screen
  private trail: number;      // pale level that lingers after a hit
  private wait = 0;           // seconds before the trail drains
  private shock = 0;          // 1 right after a hit, fades to 0
  private glow = 0;           // 1 right after healing, fades to 0
  private last: number;
  private text = '';
  private size = 1;

  constructor(private health: Health, before: Element) {
    this.shown = this.trail = health.ratio;
    this.last = health.current;
    const style = document.createElement('style'), frame = new Image();
    style.textContent = CSS;
    document.head.append(style);
    frame.src = `${import.meta.env.BASE_URL}ui/health-frame.webp`;
    frame.alt = '';
    this.root.id = 'health';
    this.danger.id = 'danger';
    this.root.setAttribute('role', 'meter');
    this.root.setAttribute('aria-label', 'Health');
    this.root.setAttribute('aria-valuemin', '0');
    this.label.ariaHidden = 'true';
    this.root.append(this.view, frame, this.dark, this.pulse, this.label);
    before.before(this.danger, this.root);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private resize() {
    this.size = Math.min(1.25, Math.max(0.62, innerHeight / 1000), (innerWidth - 16) / W);
    const pr = Math.min(3, devicePixelRatio * this.size);
    this.view.width = Math.round(WIN.w * pr);
    this.view.height = Math.round(WIN.h * pr);
    this.g.setTransform(this.view.width / WIN.w, 0, 0, this.view.height / WIN.h, 0, 0);
  }

  update(dt: number, t: number) {
    const { health } = this, now = health.current, ratio = health.ratio;
    if (now < this.last) {
      this.shock = Math.min(1, 0.45 + ((this.last - now) / health.max) * 2.5);
      this.wait = 0.45;
    } else if (now > this.last) this.glow = 1;
    this.last = now;

    this.shown = damp(this.shown, ratio, ratio < this.shown ? 26 : 7, dt);
    if (Math.abs(this.shown - ratio) < 0.0005) this.shown = ratio;
    this.wait -= dt;
    if (this.trail < this.shown) this.trail = this.shown;
    else if (this.wait <= 0) this.trail = Math.max(this.shown, this.trail - dt * (0.12 + (this.trail - this.shown) * 3.2));
    this.shock = damp(this.shock, 0, 6.5, dt);
    this.glow = damp(this.glow, 0, 3, dt);

    // a double heartbeat that quickens as health runs out
    const low = health.dead ? 0 : Math.max(0, 1 - ratio / LOW);
    const phase = (t * (1.0 + low * 0.7)) % 1, thump = (at: number) => Math.exp(-(((phase - at) / 0.07) ** 2));
    const beat = low > 0 ? (this.calm.matches ? 0.5 : thump(0.15) + 0.65 * thump(0.38)) * (0.45 + 0.55 * low) : 0;

    const kick = this.calm.matches ? 0 : this.shock * 5;
    this.root.style.transform = `translate(${(Math.sin(t * 71) * kick).toFixed(2)}px, ${(Math.sin(t * 53) * kick * 0.6).toFixed(2)}px) scale(${this.size})`;
    this.pulse.style.opacity = Math.min(1, beat * 0.9 + this.glow * 0.7 + this.shock * 0.5).toFixed(3);
    this.danger.style.opacity = Math.min(1, low * 0.7 + beat * 0.35 + this.shock * 0.4).toFixed(3);

    const text = `${Math.ceil(now)} / ${health.max}`;
    if (text !== this.text) {
      this.text = this.label.textContent = text;
      this.dark.style.opacity = health.dead ? '1' : '0';
      this.root.setAttribute('aria-valuemax', `${health.max}`);
      this.root.setAttribute('aria-valuenow', `${Math.ceil(now)}`);
    }
    this.draw(t, beat);
  }

  private draw(t: number, beat: number) {
    const { g } = this, { w, h } = WIN, at = (r: number) => EMPTY + (FULL - EMPTY) * r;
    const fill = (stops: [number, string][]) => {
      const f = g.createLinearGradient(0, 0, 0, h);
      for (const [p, c] of stops) f.addColorStop(p, c);
      return f;
    };
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = fill([[0, '#0c0509'], [0.55, '#220f18'], [1, '#371a22']]);
    g.fillRect(0, 0, w, h);

    const x = at(this.shown), tx = at(this.trail);
    if (tx > x + 0.3) {
      g.fillStyle = fill([[0, '#b8642a'], [0.35, '#ffd58a'], [1, '#a8481f']]);
      g.fillRect(x - 6, 0, tx - x + 6, h);
      g.fillStyle = `rgba(255,250,235,${(this.shock * 0.8).toFixed(3)})`;
      g.fillRect(x - 6, 0, tx - x + 6, h);
    }

    if (this.shown > 0) {
      // the surface sloshes harder just after a change
      const amp = this.shown >= 1 ? 0 : 1.3 + (this.shock + this.glow) * 3.5;
      const edge = (y: number) => Math.max(0, x + Math.sin(y * 0.17 + t * 3.1) * amp + Math.sin(y * 0.31 - t * 4.7) * amp * 0.5);
      const surface = () => { for (let y = 0; y <= h; y += 2) g.lineTo(edge(y), y); g.lineTo(edge(h), h); };
      g.save();
      g.beginPath(); g.moveTo(0, 0); surface(); g.lineTo(0, h); g.closePath(); g.clip();
      g.fillStyle = fill([[0, '#7d0b1c'], [0.3, '#e0283a'], [0.55, '#c0182c'], [1, '#4d0515']]);
      g.fillRect(0, 0, w, h);
      const tw = 512, a = (t * 16) % tw, b = (t * 27 + 190) % tw;
      for (let k = -1; k <= 1; k++) g.drawImage(this.tex, k * tw + a, -4, tw, h + 8);
      g.globalCompositeOperation = 'overlay';
      for (let k = 0; k <= 2; k++) g.drawImage(this.tex, k * tw - b, h + 6, tw, -h - 12);
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) { // rising bubbles
        const life = (t * (0.22 + (i % 5) * 0.05) + i * 0.377) % 1, bx = (i * 73.7 + Math.sin(t + i) * 3) % w;
        g.fillStyle = `rgba(255,150,120,${(0.4 * Math.sin(life * Math.PI)).toFixed(3)})`;
        g.beginPath(); g.arc(bx, h * (1 - life), 0.8 + (i % 3) * 0.5, 0, 7); g.fill();
      }
      const near = g.createLinearGradient(x - 46, 0, x, 0); // light gathers at the surface
      near.addColorStop(0, 'rgba(255,90,60,0)'); near.addColorStop(1, 'rgba(255,110,70,.45)');
      g.fillStyle = near;
      g.fillRect(x - 46, 0, 52, h);
      g.fillStyle = `rgba(255,96,70,${(beat * 0.28 + this.glow * 0.3).toFixed(3)})`;
      g.fillRect(0, 0, w, h);
      g.restore();
      if (this.shown < 1) {
        g.beginPath(); surface();
        g.strokeStyle = '#ffc9a0'; g.lineWidth = 1.6; g.stroke();
      }
    }

    // glass: shadow under the top lip, one long highlight, faint bounce at the bottom
    g.fillStyle = fill([[0, 'rgba(10,2,8,.75)'], [0.2, 'rgba(10,2,8,0)'], [0.84, 'rgba(10,2,8,0)'], [1, 'rgba(10,2,8,.55)']]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = fill([[0.17, 'rgba(255,236,220,0)'], [0.2, 'rgba(255,236,220,.34)'], [0.36, 'rgba(255,236,220,.08)'], [0.38, 'rgba(255,236,220,0)']]);
    g.fillRect(0, 0, w, h);
  }
}
