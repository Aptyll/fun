import type { Device, Input } from '../input/input';
import { settingsScreen } from './options';
import { panel } from './panel';

const key = (...k: string[]) => k.map((x) => `<span class="ui-key">${x}</span>`).join(' ');
/** What each device does, in the order a new player needs it. */
export const CONTROLS: Record<Device, [string, string][]> = {
  desktop: [['Walk', `${key('W', 'A', 'S', 'D')} or click`], ['Attack', key('1')], ['Spin', key('2')], ['Dodge', key('Space')], ['Zoom', 'Scroll'], ['Sound', key('M')], ['Pause', key('Esc')]],
  touch: [],
  gamepad: [],
};

function controls(input: Input) {
  const list = CONTROLS[input.device].length ? CONTROLS[input.device] : CONTROLS.desktop;
  panel('controls', 'Controls', `<div class="ui-rows">${list.map(([what, how]) => `<div class="ui-row"><span>${what}</span><span>${how}</span></div>`).join('')}</div>`).show();
}

export function pauseMenu(input: Input) {
  const p = panel('pause', 'Paused', '');
  const list = p.root.querySelector('.ui-list')!, resume = list.querySelector('button')!;
  resume.textContent = 'Resume';
  const add = (text: string, run: () => void) => { const b = document.createElement('button'); b.className = 'ui-item'; b.textContent = text; b.onclick = run; list.append(b); };
  add('Settings', settingsScreen);
  add('Controls', () => controls(input));
  p.show();
}
