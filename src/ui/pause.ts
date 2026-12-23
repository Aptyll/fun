import type { HintName } from '../input/hints';
import type { Device, Input } from '../input/input';
import { settingsScreen } from './options';
import { panel } from './panel';

const key = (...k: string[]) => k.map((x) => `<span class="ui-key">${x}</span>`).join(' ');
const pad = (...n: HintName[]) => n.map((x) => `<button-hint for="${x}"></button-hint>`).join(' ');
/** What each device does, in the order a new player needs it. */
const HELP: Record<Device, [string, string][]> = {
  desktop: [['Walk', `${key('W', 'A', 'S', 'D')} or click`], ['Attack', `Right click or ${key('1')}`], ['Dodge', key('Space')], ['Abilities', key('Q', 'E', 'R')], ['Ability forms', key('K')], ['Zoom', 'Scroll'], ['Sound', key('M')], ['Pause', key('Esc')]],
  gamepad: [['Walk', pad('move')], ['Aim', pad('aim')], ['Attack', pad('attack')], ['Dodge', pad('dodge')], ['Abilities', pad('skill1', 'skill2', 'skill3')], ['Pause', pad('pause')]],
  touch: [['Walk', 'Slide your left thumb'], ['Attack', 'The large button, or hold it'], ['Dodge', 'The arrows beside it'], ['Abilities', 'The buttons around it']],
};

function controls(input: Input) {
  panel('controls', 'Controls', `<div class="ui-rows ui-help">${HELP[input.device].map(([what, how]) => `<div class="ui-row"><span>${what}</span><span>${how}</span></div>`).join('')}</div>`).show();
}

export function pauseMenu(input: Input, abilities: () => void) {
  const p = panel('pause', 'Paused', '');
  const list = p.root.querySelector('.ui-list')!, resume = list.querySelector('button')!;
  resume.textContent = 'Resume';
  const add = (text: string, run: () => void) => { const b = document.createElement('button'); b.className = 'ui-item'; b.textContent = text; b.onclick = run; list.append(b); };
  add('Abilities', abilities);
  add('Settings', settingsScreen);
  add('Controls', () => controls(input));
  p.show();
}
