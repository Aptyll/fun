const again = new URLSearchParams(location.search).has('story');

/** Remembers which scenes a player has watched. `?story` in the address plays the opening again. */
export const seen = {
  has(id: string) { try { return !again && localStorage.getItem(`fun.scene.${id}`) !== null; } catch { return false; } },
  add(id: string) { try { localStorage.setItem(`fun.scene.${id}`, '1'); } catch { /* private window: it plays again next time */ } },
};
