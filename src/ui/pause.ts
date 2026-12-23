import type { Input } from '../input/input';
import { controlsScreen } from './controls';
import { settingsScreen } from './options';
import { heroes, several } from './heroes';
import { openBook } from './book';
import { panel } from './panel';

export function pauseMenu(input: Input, abilities: () => void, map: () => void) {
  const p = panel('pause', 'Paused', '');
  const list = p.root.querySelector('.ui-list')!, resume = list.querySelector('button')!;
  resume.textContent = 'Resume';
  const add = (text: string, run: () => void) => { const b = document.createElement('button'); b.className = 'ui-item'; b.textContent = text; b.onclick = run; list.append(b); };
  add('Map', map);
  add('Abilities', abilities);
  add('Book', openBook);
  add('Settings', () => settingsScreen(input));
  add('Controls', () => controlsScreen(input));
  if (several()) add('Heroes', () => heroes(() => resume.click()));
  p.show();
}
