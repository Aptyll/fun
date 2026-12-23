import { mixer, type Group } from '../audio/mixer';
import { panel } from './panel';

const SLIDERS: [string, Group[]][] = [['Music', ['music']], ['Sound', ['effects', 'ambience', 'interface']]];

/** Volume, picture and window. Every change applies at once, so there is nothing to confirm. */
export function settingsScreen() {
  const rows = SLIDERS.map(([name]) => `<label class="ui-row"><span>${name}</span><input class="ui-slider" type="range" min="0" max="100" step="5"></label>`);
  const full = document.fullscreenEnabled;
  if (full) rows.push('<div class="ui-row"><span>Full screen</span><div class="ui-choices" data-full><button class="ui-item ui-small">Off</button><button class="ui-item ui-small">On</button></div></div>');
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

  if (full) {
    const box = p.root.querySelector<HTMLElement>('[data-full]')!, [off, on] = box.querySelectorAll('button');
    const mark = () => { off.setAttribute('aria-pressed', `${!document.fullscreenElement}`); on.setAttribute('aria-pressed', `${!!document.fullscreenElement}`); };
    off.onclick = () => void document.exitFullscreen().catch(() => {});
    on.onclick = () => void document.documentElement.requestFullscreen().catch(() => {});
    document.addEventListener('fullscreenchange', () => { if (box.isConnected) mark(); });
    mark();
  }
  p.show();
}
