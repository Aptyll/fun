import { close, open } from '../ui/screens';

export interface Pick { label: string; run: () => void }

const CSS = `
.pick.ui-screen { display: block; padding: 0; overflow: hidden; }
.pick .ui-panel { position: absolute; width: max-content; min-width: 210px; padding: 14px 12px 12px; border-radius: 14px; }
.pick .ui-heading { margin: 0 0 6px; font-size: 25px; color: var(--gold); }
.pick .ui-item { width: 100%; min-height: 38px; padding: 3px 22px; font-size: 19px; }
.pick kbd { position: absolute; left: 9px; top: 50%; margin-top: -.72em; font: 700 13px/1.45 var(--text); color: var(--ink-soft); }
.pick.wide .ui-list { grid-template-columns: repeat(4, 1fr); }
.pick .ui-item:focus-visible kbd { color: #24141a; }
`;
let styled = false;

/** A short list beside `at`, a point on the screen. The world goes on meanwhile. Number keys, arrows, mouse and controller all choose. */
export function choose(name: string, heading: string, picks: Pick[], at: { x: number; y: number }, { wide = false, gone }: { wide?: boolean; gone?: () => void } = {}) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  const root = document.createElement('section'), box = document.createElement('div'), h = document.createElement('h2'), list = document.createElement('div');
  root.dataset.screen = name;
  root.className = wide ? 'pick wide' : 'pick';
  root.setAttribute('aria-label', heading);
  box.className = 'ui-panel'; h.className = 'ui-heading'; list.className = 'ui-list';
  h.textContent = heading;
  const leave = () => { close(root); root.remove(); gone?.(); };
  picks.forEach((p, i) => {
    const b = document.createElement('button'), k = document.createElement('kbd');
    b.className = 'ui-item';
    k.textContent = i < 9 ? String(i + 1) : '';
    b.append(k, p.label);
    b.onclick = () => { leave(); p.run(); };
    list.append(b);
  });
  box.append(h, list);
  root.append(box);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) leave(); }); // a click beside it closes it
  root.addEventListener('keydown', (e) => {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (n && picks[+n - 1]) { e.preventDefault(); e.stopPropagation(); leave(); picks[+n - 1].run(); }
  });
  open(root, { pauses: false, back: leave });
  const zoom = Number(getComputedStyle(box).zoom) || 1, w = box.offsetWidth * zoom, tall = box.offsetHeight * zoom;
  const x = Math.min(Math.max(12, at.x), innerWidth - w - 12), y = Math.min(Math.max(12, at.y), innerHeight - tall - 12);
  box.style.left = `${x / zoom}px`; box.style.top = `${y / zoom}px`;
  return leave;
}
