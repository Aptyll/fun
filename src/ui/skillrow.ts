import { settings } from '../game/settings';
import type { Hero } from '../hero/hero';
import { glyphOf, onButtons } from '../input/hints';
import type { Family } from '../input/pad';
import { keyName, keys } from '../input/bindings';
import type { Action, Input } from '../input/input';
import type { Role } from '../hero/forms';
import type { Move } from '../hero/moves';
import { hudScale, onHudScale } from './scale';

const S = 34; // CSS pixels at full size

const CSS = `
#skills { position: fixed; left: 50%; bottom: 18px; display: flex; pointer-events: none; filter: drop-shadow(0 2px 4px #0009); }
@media (max-width: 620px) { #skills { transform: translateX(-50%); bottom: 54px; margin-left: 0 !important; } }`;

export interface Slot { move: Move; role: Role }

/** Key names that fit the marker: "Left click" becomes "LC". */
const short = (name: string) => (name.length < 4 ? name : name.includes(' ') ? name.split(' ').map((w) => w[0]).join('') : name.slice(0, 3));

/** The abilities beside the health bar: each fills up as it becomes ready. See docs/HUD.md. */
export class SkillRow {
  private row = document.createElement('div');
  private slots: { slot: Slot; g: CanvasRenderingContext2D; shown: number; flash: number }[];
  private size = 1;
  private names: string[] | null = null; // what to press on the device in use, if it has names

  constructor(private hero: Hero, slots: Slot[], after: Element) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.row.id = 'skills';
    this.slots = slots.map((slot) => {
      const c = document.createElement('canvas');
      this.row.append(c);
      return { slot, g: c.getContext('2d')!, shown: -1, flash: 0 };
    });
    after.after(this.row);
    onHudScale(() => this.resize());
  }

  /** Matches the device in use: a keyboard shows its letters and a controller its buttons. */
  follow(input: Input) {
    const uses = this.slots.map((_, i) => `skill${i + 1}` as Action);
    let shown: Family | null = null;
    const fit = () => {
      this.names = uses.map((u) => (shown ? glyphOf(u, shown) : short(keyName(keys.of(u)[0] ?? ''))));
      this.slots.forEach((s) => { s.shown = -1; });
    };
    onButtons((f) => { shown = f; fit(); }); // also runs after a change of keys
    input.onDevice(fit);
  }

  private resize() {
    this.size = hudScale();
    const pr = Math.min(3, devicePixelRatio) * this.size;
    this.row.style.marginLeft = `${162 * this.size}px`;
    this.row.style.gap = `${4 * this.size}px`;
    for (const s of this.slots) {
      const c = s.g.canvas;
      c.style.width = c.style.height = `${S * this.size}px`;
      c.width = c.height = Math.round(S * pr);
      s.g.setTransform(c.width / S, 0, 0, c.height / S, 0, 0);
      s.shown = -1;
    }
  }

  update(dt: number) {
    for (const [i, s] of this.slots.entries()) {
      s.g.canvas.hidden = !this.hero.forms.knows(s.slot.move); // an empty place would only raise questions
      if (s.g.canvas.hidden) continue;
      const r = this.hero.ready(s.slot.move);
      if (r === 1 && s.shown >= 0 && s.shown < 1) s.flash = 1;
      if (r === s.shown && s.flash === 0) continue;
      s.flash = r < 1 || settings.calm ? 0 : Math.max(0, s.flash - dt * 3);
      s.shown = r;
      this.draw(s.g, s.slot, this.names?.[i], r, s.flash);
    }
  }

  private draw(g: CanvasRenderingContext2D, { role }: Slot, name: string | undefined, r: number, flash: number) {
    const m = S / 2, diamond = (i: number) => { g.beginPath(); g.moveTo(m, i); g.lineTo(S - i, m); g.lineTo(m, S - i); g.lineTo(i, m); g.closePath(); };
    g.clearRect(0, 0, S, S);
    diamond(0); g.fillStyle = '#1a1119'; g.fill();
    diamond(1.8); g.fillStyle = r < 1 ? '#5e3a22' : '#d9a457'; g.fill();
    diamond(3.4); g.fillStyle = '#1c0f16'; g.fill();
    g.save();
    g.clip();
    const top = S - 3.4 - (S - 6.8) * r, f = g.createLinearGradient(0, 0, 0, S);
    f.addColorStop(0, r < 1 ? '#7a3a1c' : '#f08a35'); f.addColorStop(1, r < 1 ? '#4a1f16' : '#a83c18');
    g.fillStyle = f;
    g.fillRect(0, top, S, S);
    if (flash) { g.fillStyle = `rgba(255,226,170,${0.8 * flash})`; g.fillRect(0, 0, S, S); }
    g.restore();
    // a plain mark for what it does: spin, leap, a shield, a falling star, wave
    g.strokeStyle = r < 1 ? '#c79a7a' : '#fff0d2'; g.lineWidth = 1.9; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    const y = m - 2.5;
    if (role === 'around') { g.arc(m, y, 4.6, 0.5, 5.6); g.moveTo(m + 5.4, y - 5.4); g.lineTo(m + 3.6, y - 2.6); g.lineTo(m + 0.6, y - 4); }
    else if (role === 'arrive') { g.moveTo(m, y - 5.5); g.lineTo(m, y + 3.5); g.moveTo(m - 3.6, y); g.lineTo(m, y + 3.8); g.lineTo(m + 3.6, y); }
    else if (role === 'guard') { g.moveTo(m, y - 5.4); g.lineTo(m + 4.6, y - 3.4); g.quadraticCurveTo(m + 4.6, y + 2.6, m, y + 5.2); g.quadraticCurveTo(m - 4.6, y + 2.6, m - 4.6, y - 3.4); g.closePath(); }
    else if (role === 'call') { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? 1.5 : 4.6; g.lineTo(m + 1.6 + Math.sin(a) * d, y + 1.6 - Math.cos(a) * d); } g.closePath(); g.moveTo(m - 5.4, y - 5.4); g.lineTo(m - 2.2, y - 2.2); }
    else { g.arc(m - 1, y + 5, 7.5, -2.5, -0.64); g.moveTo(m - 4.5, y + 3); g.arc(m - 1, y + 5.4, 4, -2.5, -0.64); }
    g.stroke();
    if (name) { g.fillStyle = r < 1 ? '#c79a7a' : '#fff0d2'; g.font = '600 7.5px Georgia, serif'; g.textAlign = 'center'; g.fillText(name, m, S - 6.6); }
  }
}
