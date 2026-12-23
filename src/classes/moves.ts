import type { Attack } from '../hero/attacks';
import { WAY_ATTACKS, WAY_CLIPS, WAY_TEMPO, WAY_WAIT, type WayForm } from './wayfinder/moves';
import { SAGE_ATTACKS, SAGE_CLIPS, SAGE_TEMPO, SAGE_WAIT, type SageForm } from './sage/moves';

// The moves only some classes have. hero/styles.ts and hero/attacks.ts add them to the shared ones. One line for each class, so two new ones don't clash.

export const CLASS_CLIPS = {
  ...SAGE_CLIPS,
  ...WAY_CLIPS,
};
export type ClassMove = keyof typeof CLASS_CLIPS;
export const CLASS_ATTACKS: Partial<Record<ClassMove, Attack>> = {
  ...SAGE_ATTACKS,
  ...WAY_ATTACKS,
};
/** Seconds between uses. */
export const CLASS_WAIT: Partial<Record<ClassMove, number>> = {
  ...SAGE_WAIT,
  ...WAY_WAIT,
};
/** Speed compared with the keyframes. */
export const CLASS_TEMPO: Partial<Record<ClassMove, number>> = {
  ...SAGE_TEMPO,
  ...WAY_TEMPO,
};
/** Forms of their abilities. */
export type ClassForm =
  | SageForm
  | WayForm;
