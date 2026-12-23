/** What the player chose, remembered in this browser. Read with `settings.quality`, follow with `onSetting('quality', ...)`. Volumes live in src/audio/mixer.ts. */
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Controller vibration. */
  vibration: boolean;
  /** Text and on-screen bars, as a multiple of their usual size. */
  textSize: number;
  /** Less camera shake, and softer flashes. Starts on for players who asked their system for reduced motion. */
  calm: boolean;
  /** Shapes that say what colour alone says otherwise: over enemies, over loot and in danger areas. */
  marks: boolean;
  /** The next step of the main quest, at the upper right. */
  tracker: boolean;
  /** One press starts attacking and another stops, instead of holding the button. */
  pressToAttack: boolean;
  /** Keyboard: the hero faces the mouse and the left button attacks. Mouse: the left button walks, and attacks what it points at. */
  moveWith: 'keyboard' | 'mouse';
  /** The left stick aims and the right one walks. */
  swapSticks: boolean;
  /** Changed keys and controller buttons, by place. Only src/input/bindings.ts reads and writes these. */
  keys: Record<string, unknown>;
  buttons: Record<string, unknown>;
}

const KEY = 'fun.settings';
const DEFAULTS: Settings = {
  quality: 'auto', vibration: true, textSize: 1, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, marks: false, tracker: true, pressToAttack: false, moveWith: 'keyboard', swapSticks: false, keys: {}, buttons: {},
};

const saved = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(DEFAULTS).filter(([k, v]) => s[k] !== null && typeof s[k] === typeof v).map(([k]) => [k, s[k]])) as Partial<Settings>;
  } catch { return {}; }
})();
const now: Settings = { ...DEFAULTS, ...saved };
const heard = new Map<keyof Settings, Set<(v: never) => void>>();

export const settings: Readonly<Settings> = now;

export function set<K extends keyof Settings>(key: K, value: Settings[K]) {
  if (now[key] === value) return;
  now[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* private window: lasts for this visit */ }
  heard.get(key)?.forEach((f) => (f as (v: Settings[K]) => void)(value));
}

/** Calls `f` with the value now and after every change. */
export function onSetting<K extends keyof Settings>(key: K, f: (value: Settings[K]) => void) {
  if (!heard.has(key)) heard.set(key, new Set());
  heard.get(key)!.add(f);
  f(now[key]);
}
