import { sounds } from './sounds';

const CONTROLS = 'button, input, select, a[href], [tabindex="0"]';
const control = (e: Event) => { const c = (e.target as Element | null)?.closest?.<HTMLElement>(CONTROLS); return c?.closest('.ui-screen') ? c : null; };

/** Gives every screen (see src/ui/screens.ts) its small sounds. A button can ask for another one: `data-sound="ui.back"`, or "" for none. */
export function menuSounds() {
  let over: HTMLElement | null = null;
  addEventListener('pointerover', (e) => {
    const c = e.pointerType === 'mouse' ? control(e) : null;
    if (c && c !== over) sounds.play('ui.move');
    over = c;
  });
  addEventListener('focusin', (e) => {
    const c = control(e), from = e.relatedTarget as Element | null; // moving inside one screen; a screen that opens has its own sound
    if (c && c !== over && from?.closest('.ui-screen') === c.closest('.ui-screen')) sounds.play('ui.move');
  });
  addEventListener('click', (e) => {
    const c = control(e);
    if (!c || !c.checkVisibility() || c.matches('input[type="range"]')) return; // it closed its screen, which was heard already
    const own = c.dataset.sound;
    if (own === '') return;
    sounds.play(sounds.has(own) ? own : 'ui.select');
  });
}
