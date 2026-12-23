import { mixer, type Group } from '../audio/mixer';
import { set, settings } from '../game/settings';
import { panel } from './panel';

const SLIDERS: [string, Group[]][] = [['Music', ['music']], ['Sound', ['effects', 'ambience', 'interface']]];

interface Choice { name: string; options: string[]; at(): number; pick(i: number): void; /** Fires on the document when it changes by itself. */ event?: string }
const QUALITY = ['auto', 'low', 'medium', 'high'] as const;

/** Volume, picture and window. Every change applies at once, so there is nothing to confirm. */
export function settingsScreen() {
  const rows = SLIDERS.map(([name]) => `<label class="ui-row"><span>${name}</span><input class="ui-slider" type="range" min="0" max="100" step="5"></label>`);
  const choices: Choice[] = [{ name: 'Quality', options: ['Auto', 'Low', 'Mid', 'High'], at: () => QUALITY.indexOf(settings.quality), pick: (i) => set('quality', QUALITY[i]) }];
  const toggle = (name: string, on: () => boolean, change: (on: boolean) => void, event?: string) => choices.push({ name, options: ['Off', 'On'], at: () => +on(), pick: (i) => change(!!i), event });
  if (document.fullscreenEnabled) toggle('Full screen', () => !!document.fullscreenElement, (on) => { void (on ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen())?.catch(() => {}); }, 'fullscreenchange');
  if (navigator.getGamepads?.().some((g) => g)) toggle('Vibration', () => settings.vibration, (on) => set('vibration', on));
  for (const c of choices) rows.push(`<div class="ui-row"><span>${c.name}</span><div class="ui-choices" role="group" aria-label="${c.name}">${c.options.map((o) => `<button class="ui-item ui-small">${o}</button>`).join('')}</div></div>`);
  const p = panel('settings', 'Settings', `<div class="ui-rows">${rows.join('')}</div>`);

  p.root.querySelectorAll<HTMLInputElement>('.ui-slider').forEach((s, i) => {
    const groups = SLIDERS[i][1], paint = () => { s.style.setProperty('--v', `${s.value}%`); s.setAttribute('aria-valuetext', s.value === '0' ? 'Off' : `${s.value}%`); };
    s.value = `${mixer.muted ? 0 : Math.round(mixer.volume(groups[0]) * 100)}`;
    paint();
    s.oninput = () => {
      paint();
      if (mixer.muted) { // everything was silenced with M: only the slider being moved comes back
        for (const [, others] of SLIDERS) for (const g of others) mixer.setVolume(g, 0);
        mixer.mute(false);
      }
      for (const g of groups) mixer.setVolume(g, +s.value / 100);
    };
  });

  p.root.querySelectorAll('.ui-choices').forEach((box, i) => {
    const c = choices[i], buttons = box.querySelectorAll('button');
    const mark = () => buttons.forEach((b, k) => b.setAttribute('aria-pressed', `${c.at() === k}`));
    buttons.forEach((b, k) => { b.onclick = () => { c.pick(k); mark(); }; });
    if (c.event) document.addEventListener(c.event, function follow() { if (box.isConnected) mark(); else document.removeEventListener(c.event!, follow); });
    mark();
  });
  p.show();
}
