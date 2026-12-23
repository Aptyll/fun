import { sounds } from '../audio/sounds';
import './theme';

interface Open { root: HTMLElement; pauses: boolean; back?: () => void; from: Element | null }

export interface ScreenOptions {
  /** Stops the world while open. Default true; a conversation may want it to carry on. */
  pauses?: boolean;
  /** What Escape does. Default: closes the screen. Pass null for a screen that Escape must not close. */
  back?: (() => void) | null;
}

const stack: Open[] = [];
let menuKey = () => {}, changed = () => {};

/** Runs after a screen opens or closes. */
export const onScreens = (f: () => void) => { changed = f; };
/** Something is open, so the hero must not take orders. */
export const busy = () => stack.length > 0;
/** The world stands still. */
export const paused = () => stack.some((s) => s.pauses);
export const isOpen = (root: HTMLElement) => stack.some((s) => s.root === root);

/** Puts a screen on top and moves the keyboard into it: to the element marked `autofocus`, or the first control. */
export function open(root: HTMLElement, { pauses = true, back }: ScreenOptions = {}) {
  if (isOpen(root)) return;
  sounds.play('ui.open');
  root.classList.add('ui-screen');
  root.tabIndex = -1; // so a click beside a button keeps the keyboard inside
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  for (const s of stack) s.root.inert = true;
  stack.push({ root, pauses, back: back === null ? undefined : back ?? (() => close(root)), from: document.activeElement });
  root.hidden = false;
  root.inert = false;
  document.body.append(root); // the last one in the document is the one on top
  (root.querySelector<HTMLElement>('[autofocus]') ?? controls(root)[0] ?? root).focus({ preventScroll: true });
  changed();
}

/** Hides a screen and gives the keyboard back to whatever had it. */
export function close(root: HTMLElement) {
  const i = stack.findIndex((s) => s.root === root);
  if (i < 0) return;
  const [{ from }] = stack.splice(i, 1);
  sounds.play('ui.close');
  root.hidden = true;
  const top = stack.at(-1);
  if (top) top.root.inert = false;
  if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
  else (document.activeElement as HTMLElement | null)?.blur();
  changed();
}

/** Steps back out of the top screen, or opens the pause menu when nothing is open. The Escape key and a controller's Start both do this. */
export function back() {
  const top = stack.at(-1);
  if (top) top.back?.(); else menuKey();
}

/** Says what `back` does when nothing is open. */
export const onMenuKey = (f: () => void) => { menuKey = f; };

const controls = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('button, input, select, a[href], [tabindex="0"]')]
  .filter((e) => !e.matches(':disabled') && e.checkVisibility());

addEventListener('keydown', (e) => {
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) back(); return; }
  const top = stack.at(-1), at = document.activeElement;
  if (!top || e.defaultPrevented) return; // a screen that handles arrows itself calls preventDefault
  const list = controls(top.root), i = list.indexOf(at as HTMLElement), n = list.length;
  if (/^Arrow(Left|Right)$/.test(e.code) && at?.closest('.ui-choices')) {
    const line = controls(at.closest<HTMLElement>('.ui-choices')!);
    line[line.indexOf(at as HTMLElement) + (e.code === 'ArrowRight' ? 1 : -1)]?.focus();
    e.preventDefault();
    return;
  }
  const step = e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey) ? 1 : e.code === 'ArrowUp' || (e.code === 'Tab' && e.shiftKey) ? -1 : 0;
  if (!step || !n) return;
  e.preventDefault();
  let to = i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n;
  if (e.code !== 'Tab') { // up and down treat a line of choices as one stop, entered at the chosen one
    const line = at?.closest('.ui-choices');
    if (line) while (list[to] !== at && list[to].closest('.ui-choices') === line) to = (to + step + n) % n;
    const chosen = list[to].closest('.ui-choices')?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (chosen) to = Math.max(0, list.indexOf(chosen));
  }
  list[to].focus();
});
