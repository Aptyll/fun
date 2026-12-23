import { onSetting, settings } from '../game/settings';

// The player's text size. Pages of text use the CSS variable --text-size as `zoom`; things drawn on a canvas ask hudScale.
onSetting('textSize', (k) => document.documentElement.style.setProperty('--text-size', `${k}`));

/** How large to draw the display along the bottom: with the window, and with the player's text size. */
export const hudScale = () => Math.min(1.4, Math.max(0.8, innerHeight / 900)) * settings.textSize;

/** Runs `f` now and whenever `hudScale` changes. */
export function onHudScale(f: () => void) { onSetting('textSize', f); addEventListener('resize', f); }
