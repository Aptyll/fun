import type { Input } from '../input/input';
import { controlsScreen } from './controls';
import { item } from './dom';
import { settingsScreen } from './options';
import { heroes, several } from './heroes';
import { openBook } from './book';
import { panel } from './panel';

export function pauseMenu(input: Input, abilities: () => void, map: () => void) {
  const p = panel('pause', 'Paused', '');
  const list = p.root.querySelector('.ui-list')!, resume = list.querySelector('button')!;
  resume.textContent = 'Resume';
  list.append(item('Map', map), item('Abilities', abilities), item('Book', openBook), item('Settings', () => settingsScreen(input)), item('Controls', () => controlsScreen(input)));
  if (several()) list.append(item('Heroes', () => heroes(() => resume.click())));
  p.show();
}
