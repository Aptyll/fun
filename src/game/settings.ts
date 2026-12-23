/** What the player chose, remembered in this browser. Read with `settings.quality`, follow with `onSetting('quality', ...)`. Volumes live in src/audio/mixer.ts. */
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Controller vibration. */
  vibration: boolean;
}

const KEY = 'fun.settings';
const DEFAULTS: Settings = { quality: 'auto', vibration: true };

const saved = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(DEFAULTS).filter(([k, v]) => typeof s[k] === typeof v).map(([k]) => [k, s[k]])) as Partial<Settings>;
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
