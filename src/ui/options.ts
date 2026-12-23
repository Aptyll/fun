import { mixer, type Group } from '../audio/mixer';
import { set, settings } from '../game/settings';
import { panel } from './panel';

const SLIDERS: [string, Group[]][] = [['Music', ['music']], ['Sound', ['effects', 'ambience', 'interface']]];

interface Switch { name: string; on(): boolean; set(on: boolean): void; /** Fires on the document when it changes by itself. */ event?: string }

/** Volume, picture and window. Every change applies at once, so there is nothing to confirm. */
export function settingsScreen() {
  const rows = SLIDERS.map(([name]) => `<label class="ui-row"><span>${name}</span><input class="ui-slider" type="range" min="0" max="100" step="5"></label>`);
  const switches: Switch[] = [];
  if (document.fullscreenEnabled) switches.push({
    name: 'Full screen', on: () => !!document.fullscreenElement, event: 'fullscreenchange',
    set: (on) => { void (on ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen())?.catch(() => {}); },
  });
  if (navigator.getGamepads?.().some((g) => g)) switches.push({ name: 'Vibration', on: () => settings.vibration, set: (on) => set('vibration', on) });
  for (const s of switches) rows.push(`<div class="ui-row"><span>${s.name}</span><div class="ui-choices"><button class="ui-item ui-small">Off</button><button class="ui-item ui-small">On</button></div></div>`);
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
    const s = switches[i], buttons = box.querySelectorAll('button');
    const mark = () => buttons.forEach((b, on) => b.setAttribute('aria-pressed', `${s.on() === !!on}`));
    buttons.forEach((b, on) => { b.onclick = () => { s.set(!!on); mark(); }; });
    if (s.event) document.addEventListener(s.event, function follow() { if (box.isConnected) mark(); else document.removeEventListener(s.event!, follow); });
    mark();
  });
  p.show();
}
