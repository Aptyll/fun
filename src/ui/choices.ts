export interface Choice { name: string; options: string[]; at(): number; pick(i: number): void; /** Fires on the document when it changes by itself. */ event?: string }

/** A setting with a few answers side by side. Call `wire` with the same list once the markup is on the page. */
export const choiceRow = (c: Choice) => `<div class="ui-row"><span>${c.name}</span><div class="ui-choices" role="group" aria-label="${c.name}">${c.options.map((o) => `<button class="ui-item ui-small">${o}</button>`).join('')}</div></div>`;

export function wire(root: HTMLElement, choices: Choice[]) {
  root.querySelectorAll('.ui-choices').forEach((box, i) => {
    const c = choices[i], buttons = box.querySelectorAll('button');
    const mark = () => buttons.forEach((b, k) => b.setAttribute('aria-pressed', `${c.at() === k}`));
    buttons.forEach((b, k) => { b.onclick = () => { c.pick(k); mark(); }; });
    if (c.event) document.addEventListener(c.event, function follow() { if (box.isConnected) mark(); else document.removeEventListener(c.event!, follow); });
    mark();
  });
}

/** Adds a word to the end of a panel, before Back, that leads to another screen. */
export function link(root: HTMLElement, text: string, run: () => void) {
  const b = document.createElement('button');
  b.className = 'ui-item';
  b.textContent = text;
  b.onclick = run;
  root.querySelector('[data-back]')!.before(b);
}
