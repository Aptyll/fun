import { mixer, type Group } from '../audio/mixer';
import { set, settings } from '../game/settings';
import type { Input } from '../input/input';
import { type Choice, choiceRow, link, wire } from './choices';
import { comfortScreen } from './comfort';
import { controlsScreen } from './controls';
import { panel } from './panel';

const SLIDERS: [string, Group[]][] = [['Music', ['music']], ['Sound', ['effects', 'ambience', 'interface']]];

const QUALITY = ['auto', 'low', 'medium', 'high'] as const;

/** Volume, picture and window, and the way to comfort and controls. Every change applies at once, so there is nothing to confirm. */
export function settingsScreen(input: Input) {
  const rows = SLIDERS.map(([name]) => `<label class="ui-row"><span>${name}</span><input class="ui-slider" type="range" min="0" max="100" step="5"></label>`);
  const choices: Choice[] = [{ name: 'Quality', options: ['Auto', 'Low', 'Mid', 'High'], at: () => QUALITY.indexOf(settings.quality), pick: (i) => set('quality', QUALITY[i]) }];
  const toggle = (name: string, on: () => boolean, change: (on: boolean) => void, event?: string) => choices.push({ name, options: ['Off', 'On'], at: () => +on(), pick: (i) => change(!!i), event });
  if (document.fullscreenEnabled) toggle('Full screen', () => !!document.fullscreenElement, (on) => { void (on ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen())?.catch(() => {}); }, 'fullscreenchange');
  if (navigator.getGamepads?.().some((g) => g)) toggle('Vibration', () => settings.vibration, (on) => set('vibration', on));
  toggle('Quest guide', () => settings.tracker, (on) => set('tracker', on));
  rows.push(...choices.map(choiceRow));
  const p = panel('settings', 'Settings', `<div class="ui-rows">${rows.join('')}</div>`);

  p.root.querySelectorAll<HTMLInputElement>('.ui-slider').forEach((s, i) => {
    const groups = SLIDERS[i][1], paint = () => { s.style.setProperty('--v', `${s.value}%`); s.setAttribute('aria-valuetext', s.value === '0' ? 'Off' : `${s.value}%`); };
    s.value = `${mixer.muted ? 0 : Math.round(mixer.volume(groups[0]) * 100)}`;
    paint();
    s.oninput = () => {
      paint();
      if (mixer.muted) { // everything was silenced with the mute key: only the slider being moved comes back
        for (const [, others] of SLIDERS) for (const g of others) mixer.setVolume(g, 0);
        mixer.mute(false);
      }
      for (const g of groups) mixer.setVolume(g, +s.value / 100);
    };
  });

  wire(p.root, choices);
  link(p.root, 'Comfort', comfortScreen);
  link(p.root, 'Controls', () => controlsScreen(input));
  p.show();
}
