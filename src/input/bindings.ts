import { onSetting, set, settings } from '../game/settings';
import { BTN } from './pad';
import type { Action } from './input';

/** Everything a key or mouse button can do. `walkTo` is the button that attacks, or with `settings.moveWith` on mouse walks there and attacks what it points at. `stand` keeps the hero in place while held, in that same mode. `mute` turns all sound off and on. */
export type KeyUse = Action | 'up' | 'down' | 'left' | 'right' | 'walkTo' | 'stand' | 'mute';

type Table<U extends string, C> = Record<U, readonly C[]>;

/**
 * Which key or button does what. Each use has numbered places, and a code never sits in two of them: giving it to one place
 * takes it from the other, which gets the old code in return, so nothing is ever left without a key.
 * What the player changed is remembered; everything else follows the defaults, also when those change.
 */
export class Bindings<U extends string, C extends string | number> {
  private now!: Record<U, (C | null)[]>;
  private heard = new Set<() => void>();

  /** `spare`: given out when a new default is already taken by a choice of the player's. `quiet`: extras that may be taken without a swap. */
  constructor(private defaults: Table<U, C>, private spare: readonly C[], private name: 'keys' | 'buttons', private ok: (c: unknown) => c is C, private quiet: (use: U, i: number) => boolean = () => false) {
    onSetting(name, () => { this.read(); this.heard.forEach((f) => f()); });
  }

  /** The codes for a use, first the one to show. */
  of(use: U): C[] { return this.now[use].filter((c): c is C => c !== null); }
  /** False for what this device cannot do, such as walking to the mouse with a controller. */
  has(use: string): use is U { return use in this.now; }
  at(use: U, i: number) { return this.now[use][i] ?? null; }
  /** What a code does, if anything. */
  use(code: C): U | undefined { return this.places().find(([u, i]) => this.now[u][i] === code)?.[0]; }

  /** Gives a code to a place. Returns the use that had to swap, if any. */
  give(use: U, i: number, code: C): U | undefined {
    const old = this.now[use][i], other = this.places().find(([u, k]) => this.now[u][k] === code);
    if (old === code) return undefined;
    this.now[use][i] = code;
    if (other) this.now[other[0]][other[1]] = this.quiet(...other) ? null : old;
    this.save();
    return other && other[0] !== use && !this.quiet(...other) ? other[0] : undefined;
  }

  get changed() { return Object.keys(settings[this.name]).length > 0; }
  reset() { set(this.name, {}); }
  /** Runs `f` after every change. Returns a function that undoes it. */
  watch(f: () => void) { this.heard.add(f); return () => { this.heard.delete(f); }; }

  private places() { return (Object.keys(this.defaults) as U[]).flatMap((u) => this.defaults[u].map((_, i): [U, number] => [u, i])); }

  private save() {
    set(this.name, Object.fromEntries(this.places().filter(([u, i]) => this.now[u][i] !== this.defaults[u][i]).map(([u, i]) => [`${u}.${i}`, this.now[u][i]])));
  }

  /** The player's choices first, then the defaults around them, then whatever is free for the places whose default is gone. */
  private read() {
    const own = settings[this.name], used = new Set<C>(), all = this.places();
    this.now = Object.fromEntries(Object.keys(this.defaults).map((u) => [u, []])) as unknown as Record<U, (C | null)[]>;
    const mine = ([u, i]: [U, number]) => { const c = own[`${u}.${i}`]; return this.ok(c) && !used.has(c) ? c : undefined; };
    const rest = all.filter((p) => {
      const c = mine(p);
      if (c === undefined) return true;
      used.add(c); this.now[p[0]][p[1]] = c;
      return false;
    });
    const left = rest.filter(([u, i]) => {
      const c = this.defaults[u][i];
      if (used.has(c)) return true;
      used.add(c); this.now[u][i] = c;
      return false;
    });
    for (const [u, i] of left) {
      const free = this.quiet(u, i) ? null : this.spare.find((c) => !used.has(c)) ?? null;
      if (free !== null) used.add(free);
      this.now[u][i] = free;
    }
  }
}

/** Keys by position on the board (`KeyboardEvent.code`), mouse buttons as Mouse0 (left), Mouse1 (wheel), Mouse2 (right), Mouse3 and Mouse4 (side). */
export const keys = new Bindings<KeyUse, string>({
  walkTo: ['Mouse0'], up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyF'], dodge: ['Space'], skill1: ['Mouse2'], skill2: ['Digit1'], skill3: ['Digit2'], skill4: ['Digit3'], skill5: ['Digit4'],
  interact: ['KeyT'], welcome: ['KeyY'], decline: ['KeyX'], inventory: ['KeyI', 'KeyC'], map: ['Tab', 'KeyM'], forms: ['KeyK'], book: ['KeyB'], chat: ['Enter'], emotes: ['KeyG'], pet: ['KeyP'], stand: ['ShiftLeft'], mute: ['KeyN'], pause: [],
}, ['KeyQ', 'KeyE', 'KeyR', 'KeyH', 'KeyV', 'KeyZ', 'KeyJ', 'KeyL', 'KeyO'], 'keys', (c): c is string => typeof c === 'string' && usableKey(c), (_, i) => i > 0);

/** Controller buttons by position. Pause and the d-pad stay where they are, so the menus always work. Every button is taken: the map has none, because a teleporter opens it, emotes are in the menu that opens on someone, and an answer to someone who wants to join the party goes with the talk button. */
export const buttons = new Bindings<Action, number>({
  attack: [BTN.left, BTN.rt], dodge: [BTN.down], skill1: [BTN.up], skill2: [BTN.right], skill3: [BTN.rb], skill4: [BTN.lb], skill5: [BTN.lt], interact: [BTN.l3],
  welcome: [], decline: [], inventory: [BTN.view], map: [], forms: [BTN.r3], book: [], chat: [], emotes: [], pet: [], pause: [BTN.start],
}, [BTN.lt, BTN.l3, BTN.lb, BTN.rb, BTN.r3, BTN.rt, BTN.up, BTN.right, BTN.left, BTN.down, BTN.view], 'buttons', (c): c is number => typeof c === 'number' && usableButton(c));

/** Escape is the way out of everything, and the others belong to the browser or the system. */
export const usableKey = (code: string) => code !== '' && !/^(Escape|F\d+|Control|Alt|Meta|OS|ContextMenu|PrintScreen|Unidentified)/.test(code);
export const usableButton = (b: number) => Number.isInteger(b) && b >= 0 && b <= BTN.r3 && b !== BTN.start;

// --- asking for one press

type Ear = { device: 'desktop'; hear: (code: string) => void } | { device: 'gamepad'; hear: (button: number) => void };
let ear: Ear | null = null;
/** Sends the next key, mouse button or controller button to `hear` and to nothing else. Null stops asking. */
export function ask(e: Ear | null) { ear = e; }
/** A controller calls this with each fresh press. True: somebody asked for it, so it must do nothing else. */
export function answer(button: number | null) {
  if (ear?.device !== 'gamepad') return false;
  if (button !== null) ear.hear(button);
  return true;
}

let swallow = false; // the release and the click that follow an answered press
function onPress(e: KeyboardEvent | PointerEvent) {
  swallow = false;
  if (e instanceof KeyboardEvent) learn(e);
  if (ear?.device !== 'desktop') return;
  const code = e instanceof KeyboardEvent ? e.code : `Mouse${e.button}`;
  // a left click on another control means that control; anywhere else it is an answer
  if (code === 'Mouse0' && (e.target as Element).closest?.('button:not([data-asking]), input, a')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  swallow = true;
  if (!(e instanceof KeyboardEvent && e.repeat)) ear.hear(code);
}
function onRest(e: Event) {
  if (swallow && e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); }
  if (e instanceof MouseEvent && e.button > 2) e.preventDefault(); // side buttons would leave the page
}
addEventListener('keydown', onPress, true);
addEventListener('pointerdown', onPress, true);
for (const t of ['keyup', 'mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu'] as const) addEventListener(t, onRest, true);

// --- names

const NAMES: Record<string, string> = {
  Mouse0: 'Left click', Mouse1: 'Wheel click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', PageUp: 'Page Up', PageDown: 'Page Down', CapsLock: 'Caps Lock',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/',
};
const printed = new Map<string, string>(); // what this keyboard prints on a key: the key at KeyQ is an A in France
const named = new Set<() => void>();
const PRINTS = /^(Key|Digit|Minus|Equal|Bracket|Semicolon|Quote|Back(quote|slash)|Comma|Period|Slash|Intl)/;

function print(code: string, key: string) {
  if (!PRINTS.test(code) || code.startsWith('Digit') || [...key].length !== 1 || printed.get(code) === key.toUpperCase()) return;
  printed.set(code, key.toUpperCase());
  named.forEach((f) => f());
}
/** Browsers without a keyboard map show each key's print once it has been pressed. */
function learn(e: KeyboardEvent) { if (!e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.getModifierState('CapsLock')) print(e.code, e.key); }
(navigator as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.()
  .then((map) => map.forEach((key, code) => print(code, key))).catch(() => { /* not allowed inside some pages */ });

/** Runs `f` when a key turns out to be printed differently. */
export function onNames(f: () => void) { named.add(f); return () => { named.delete(f); }; }
/** What is printed on a key, such as "Q", "Space" or "Right click". */
export const keyName = (code: string) => printed.get(code) ?? NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad(.+)/, 'Pad $1');
