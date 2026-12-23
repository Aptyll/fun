import type { Action } from './input';
import { BTN, type Family } from './pad';

/** What each controller button does. `yes` and `no` are the menu buttons, which Nintendo prints the other way round. */
export const LAYOUT = {
  attack: [BTN.left, BTN.rt], dodge: [BTN.down], skill1: [BTN.up], skill2: [BTN.right], skill3: [BTN.rb], interact: [BTN.lb],
  inventory: [BTN.view], pause: [BTN.start],
} as const satisfies Record<Action, readonly number[]>;
export type HintName = keyof typeof LAYOUT | 'yes' | 'no' | 'move' | 'aim';

const FACE: Record<Family, string[]> = { xbox: ['A', 'B', 'X', 'Y'], playstation: ['cross', 'circle', 'square', 'triangle'], nintendo: ['B', 'A', 'Y', 'X'] };
const EDGE: Record<Family, string[]> = { xbox: ['LB', 'RB', 'LT', 'RT'], playstation: ['L1', 'R1', 'L2', 'R2'], nintendo: ['L', 'R', 'ZL', 'ZR'] };
const MIDDLE: Record<Family, string[]> = { xbox: ['View', 'Menu'], playstation: ['Create', 'Options'], nintendo: ['Minus', 'Plus'] };

/** The name to read out for a hint, such as "A", "Cross" or "Left stick". */
export function nameOf(what: HintName, family: Family): string {
  if (what === 'move') return 'Left stick';
  if (what === 'aim') return 'Right stick';
  const swap = family === 'nintendo', b = what === 'yes' ? (swap ? 1 : 0) : what === 'no' ? (swap ? 0 : 1) : LAYOUT[what][0];
  const n = b < 4 ? FACE[family][b] : b < 8 ? EDGE[family][b - 4] : MIDDLE[family][b - 8];
  return n[0].toUpperCase() + n.slice(1);
}

const SHAPES: Record<string, string> = {
  Cross: '<path d="M8 8l8 8M16 8l-8 8"/>', Circle: '<circle cx="12" cy="12" r="4.8"/>', Square: '<path d="M8 8h8v8H8z"/>', Triangle: '<path d="M12 7l5 8.6H7z"/>',
  View: '<path d="M7 7h7v7H7zM10 14v3h7v-7h-3"/>', Menu: '<path d="M7 8h10M7 12h10M7 16h10"/>', Create: '<path d="M12 7v5M8 9l2 4M16 9l-2 4"/>', Options: '<path d="M7 8h10M7 12h10M7 16h10"/>',
  Minus: '<path d="M7 12h10"/>', Plus: '<path d="M7 12h10M12 7v10"/>',
};

function draw(what: HintName, family: Family) {
  const name = nameOf(what, family), text = (s: string, x = 12, size = 12) => `<text x="${x}" y="${12 + size * 0.36}" font-size="${size}" text-anchor="middle" fill="currentColor" stroke="none">${s}</text>`;
  const stick = what === 'move' || what === 'aim', wide = !stick && !SHAPES[name] && name.length > 1, w = wide ? 32 : 24;
  const frame = wide ? '<rect x="1.5" y="3" width="29" height="18" rx="6"/>' : '<circle cx="12" cy="12" r="10.5"/>';
  const inside = stick ? `<circle cx="12" cy="12" r="6.5"/>${text(what === 'move' ? 'L' : 'R', 12, 9)}` : SHAPES[name] ?? text(name, w / 2, wide ? 11 : 13);
  return `<svg viewBox="0 0 ${w} 24" role="img" aria-label="${name}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="height:1.55em;vertical-align:-.45em;font-family:system-ui,sans-serif;font-weight:700">${frame}${inside}</svg>`;
}

let family: Family | null = null; // null while keyboard, mouse or touch is in use
const live = new Set<ButtonHint>();

const heard = new Set<(f: Family | null) => void>();
/** Runs `fn` now and whenever the buttons to show change; null means none. For labels drawn on a canvas, with `glyphOf`. */
export function onButtons(fn: (f: Family | null) => void) { heard.add(fn); fn(family); }
const SIGNS: Record<string, string> = { Cross: '✕', Circle: '○', Square: '□', Triangle: '△' };
/** A button as plain text, one or two characters. */
export const glyphOf = (what: HintName, f: Family) => { const n = nameOf(what, f); return SIGNS[n] ?? n; };

/** Switches every hint on the page to a controller's buttons, or back to its own text with null. */
export function showButtons(f: Family | null) {
  if (f === family) return;
  family = f;
  live.forEach((h) => h.draw());
  heard.forEach((fn) => fn(f));
}

/** `<button-hint for="attack">1</button-hint>` shows its own text, and the matching button while a controller is in use. */
export class ButtonHint extends HTMLElement {
  private own: string | null = null;
  connectedCallback() { live.add(this); this.draw(); }
  disconnectedCallback() { live.delete(this); }
  draw() {
    const what = this.getAttribute('for') as HintName;
    if (family) { this.own ??= this.innerHTML; this.innerHTML = draw(what, family); }
    else if (this.own !== null) { this.innerHTML = this.own; this.own = null; }
  }
}
customElements.define('button-hint', ButtonHint);
