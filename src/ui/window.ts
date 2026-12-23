import { back, busy } from './screens';

type Keyboard = { lock?(keys: string[]): Promise<void>; unlock?(): void };

/** What the window around the game does by itself, and differently in each browser. Call once. */
export function tameWindow() {
  // Chrome and Edge can leave Escape to the game in full screen, and then holding it goes back to the window.
  // Everywhere else Escape leaves full screen, often without the page hearing the key: treat that as asking for a pause.
  document.addEventListener('fullscreenchange', () => {
    const { keyboard } = navigator as { keyboard?: Keyboard };
    if (document.fullscreenElement) void keyboard?.lock?.(['Escape']).catch(() => {});
    else { keyboard?.unlock?.(); if (!busy()) back(); }
  });
  // Safari zooms the whole page on a trackpad pinch, and a wheel handler cannot stop that
  for (const e of ['gesturestart', 'gesturechange']) addEventListener(e, (g) => g.preventDefault(), { passive: false });
  // dragged to a screen of another sharpness, a window can keep its size, and then no resize is reported
  const sharpness = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { dispatchEvent(new Event('resize')); sharpness(); }, { once: true });
  sharpness();
}
