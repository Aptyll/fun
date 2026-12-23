import { set, settings } from '../game/settings';
import { type Choice, choiceRow, wire } from './choices';
import { panel } from './panel';

const SIZES = [1, 1.25, 1.5];

/** The few settings that let more people play comfortably. Each applies at once. */
const CHOICES: Choice[] = [
  { name: 'Text size', options: ['Normal', 'Large', 'Largest'], at: () => SIZES.indexOf(settings.textSize), pick: (i) => set('textSize', SIZES[i]) },
  { name: 'Shake and flashes', options: ['Full', 'Less'], at: () => +settings.calm, pick: (i) => set('calm', !!i) },
  { name: 'Mark enemies, danger and loot', options: ['Off', 'On'], at: () => +settings.marks, pick: (i) => set('marks', !!i) },
  { name: 'Keep attacking', options: ['Hold', 'Press once'], at: () => +settings.pressToAttack, pick: (i) => set('pressToAttack', !!i) },
];

export function comfortScreen() {
  const p = panel('comfort', 'Comfort', `<div class="ui-rows">${CHOICES.map(choiceRow).join('')}</div>`);
  wire(p.root, CHOICES);
  p.show();
}
