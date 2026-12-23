// Progress kept in this browser between visits. Each part of the game owns one named section and checks what it reads:
// it may come from an older version or be damaged. Settings such as music do not belong here, so a new game leaves them alone.

const KEY = (section: string) => `fun.save.${section}`;
const PREFIX = KEY('');

/** What was stored, or null when there is nothing, storage is off, or it cannot be read. */
export function read(section: string): unknown {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY(section));
    return text ? JSON.parse(text) : null;
  } catch (e) {
    console.warn(`Saved ${section} could not be read`, e);
    if (text) try { localStorage.setItem(`fun.broken.${section}`, text); } catch { /* nothing more to do */ }
    return null;
  }
}

/** Stores a section. In a private window or with storage full it quietly lasts for this visit only. */
export function write(section: string, value: unknown) {
  try { localStorage.setItem(KEY(section), JSON.stringify(value)); } catch { /* see above */ }
}

/** True when there is a game to go back to. */
export function any() {
  try { return Object.keys(localStorage).some((k) => k.startsWith(PREFIX)); } catch { return false; }
}

/** Forgets all progress. Reload the page afterwards, so every part starts from nothing. */
export function wipe() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch { /* nothing stored */ }
}

/** Things that happened once and stay so, by text id: 'autumn/chest-3', 'autumn/gatewarden'. */
export const marks = (() => {
  let set: Set<string> | undefined;
  const all = () => (set ??= new Set([read('marks')].flat().filter((s): s is string => typeof s === 'string')));
  return {
    has: (id: string) => all().has(id),
    add(id: string) { if (!all().has(id)) { all().add(id); write('marks', [...all()]); } },
  };
})();
