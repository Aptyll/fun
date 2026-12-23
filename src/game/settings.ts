/** What the player chose, remembered in this browser. Read with `settings.music`, follow with `onSetting('music', ...)`. */
export interface Settings {
  /** Slider positions from 0 to 1. Turn them into loudness with `loudness`. */
  music: number;
  /** Everything that is not music: hits, steps, wind. */
  sound: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
}

const KEY = 'fun.settings';
const DEFAULTS: Settings = { music: 0.85, sound: 0.85, quality: 'auto' };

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

/** Ears hear loudness on a curve, so half way along the slider should be a quarter of the power. */
export const loudness = (slider: number) => slider * slider;
