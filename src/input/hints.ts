import { onSetting, settings } from '../game/settings';
import { buttons, keyName, keys, onNames } from './bindings';
import type { Action } from './input';
import type { Family } from './pad';

/** `yes` and `no` are the menu buttons, which Nintendo prints the other way round. */
export type HintName = Action | 'yes' | 'no' | 'move' | 'aim';

const FACE: Record<Family, string[]> = { xbox: ['A', 'B', 'X', 'Y'], playstation: ['cross', 'circle', 'square', 'triangle'], nintendo: ['B', 'A', 'Y', 'X'] };
const EDGE: Record<Family, string[]> = { xbox: ['LB', 'RB', 'LT', 'RT'], playstation: ['L1', 'R1', 'L2', 'R2'], nintendo: ['L', 'R', 'ZL', 'ZR'] };
const MIDDLE: Record<Family, string[]> = { xbox: ['View', 'Menu', 'LS', 'RS'], playstation: ['Create', 'Options', 'L3', 'R3'], nintendo: ['Minus', 'Plus', 'LS', 'RS'] };

/** The name to read out for a hint, such as "A", "Cross" or "Left stick". */
export function nameOf(what: HintName, family: Family): string {
  if (what === 'move' || what === 'aim') return (what === 'move') === settings.swapSticks ? 'Right stick' : 'Left stick';
  const swap = family === 'nintendo';
  const b = what === 'yes' ? (swap ? 1 : 0) : what === 'no' ? (swap ? 0 : 1) : buttons.has(what) ? buttons.of(what)[0] : undefined;
  return b === undefined ? '' : buttonName(b, family); // some things have no button
}
/** The name of one button by its position. */
export function buttonName(b: number, family: Family): string {
  const n = b < 4 ? FACE[family][b] : b < 8 ? EDGE[family][b - 4] : MIDDLE[family][b - 8];
  return n[0].toUpperCase() + n.slice(1);
}

const SHAPES: Record<string, string> = {
  Cross: '<path d="M8 8l8 8M16 8l-8 8"/>', Circle: '<circle cx="12" cy="12" r="4.8"/>', Square: '<path d="M8 8h8v8H8z"/>', Triangle: '<path d="M12 7l5 8.6H7z"/>',
  View: '<path d="M7 7h7v7H7zM10 14v3h7v-7h-3"/>', Menu: '<path d="M7 8h10M7 12h10M7 16h10"/>', Create: '<path d="M12 7v5M8 9l2 4M16 9l-2 4"/>', Options: '<path d="M7 8h10M7 12h10M7 16h10"/>',
  Minus: '<path d="M7 12h10"/>', Plus: '<path d="M7 12h10M12 7v10"/>',
};

/** A button or stick as a small picture, from its name. */
export function drawButton(name: string) {
  const text = (s: string, x = 12, size = 12) => `<text x="${x}" y="${12 + size * 0.36}" font-size="${size}" text-anchor="middle" fill="currentColor" stroke="none">${s}</text>`;
  const stick = name.endsWith('stick'), wide = !stick && !SHAPES[name] && name.length > 1, w = wide ? 32 : 24;
  const frame = wide ? '<rect x="1.5" y="3" width="29" height="18" rx="6"/>' : '<circle cx="12" cy="12" r="10.5"/>';
  const inside = stick ? `<circle cx="12" cy="12" r="6.5"/>${text(name[0], 12, 9)}` : SHAPES[name] ?? text(name, w / 2, wide ? 11 : 13);
  return `<svg viewBox="0 0 ${w} 24" role="img" aria-label="${name}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="height:1.55em;vertical-align:-.45em;font-family:system-ui,sans-serif;font-weight:700">${frame}${inside}</svg>`;
}

const KEYLESS: Partial<Record<HintName, string>> = { aim: 'Mouse', yes: 'Enter', no: 'Esc', pause: 'Esc' }; // no key of their own to look up
/** The four walking keys in a row, such as WASD. */
const walkKeys = () => { const all = (['up', 'left', 'down', 'right'] as const).map((k) => keyName(keys.of(k)[0] ?? '')); return all.join(all.every((n) => n.length === 1) ? '' : ' '); };
let family: Family | null = null; // null while keyboard or mouse is in use
const live = new Set<ButtonHint>();

const heard = new Set<(f: Family | null) => void>();
/** Whose buttons to name: those of the controller in use, or Xbox. */
export const familyInUse = () => family ?? 'xbox';
/** Runs `fn` now and whenever the buttons to show change; null means none. For labels drawn on a canvas, with `glyphOf`. */
export function onButtons(fn: (f: Family | null) => void) { heard.add(fn); fn(family); }
const SIGNS: Record<string, string> = { Cross: '✕', Circle: '○', Square: '□', Triangle: '△' };
/** A button as plain text, one or two characters. */
export const glyphOf = (what: HintName, f: Family) => { const n = nameOf(what, f); return SIGNS[n] ?? n; };

/** Switches every hint on the page to a controller's buttons, or back to its own text with null. */
export function showButtons(f: Family | null) {
  if (f === family) return;
  family = f;
  redraw();
}

const redraw = () => { live.forEach((h) => h.draw()); heard.forEach((fn) => fn(family)); };
buttons.watch(redraw); keys.watch(redraw); onNames(redraw); onSetting('swapSticks', redraw);

/** `<button-hint for="interact"></button-hint>` shows the player's own key, and the matching button while a controller is in use. */
export class ButtonHint extends HTMLElement {
  connectedCallback() { live.add(this); this.draw(); }
  disconnectedCallback() { live.delete(this); }
  draw() {
    const what = this.getAttribute('for') as HintName;
    const name = family && nameOf(what, family);
    this.innerHTML = name ? drawButton(name) : '';
    if (!family) this.textContent = KEYLESS[what] ?? (what === 'move' ? walkKeys() : keyName(keys.of(what as Action)[0] ?? ''));
  }
}
customElements.define('button-hint', ButtonHint);
