import './theme';

/** Makes an element with a class and plain text in it. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** Puts style rules on the page as a <style> element, because hosted pages may refuse separate style sheets. Import css files with `?inline` for it. */
export function addStyle(css: string): HTMLStyleElement {
  const e = el('style', '', css);
  document.head.append(e);
  return e;
}

/** A line of text that works as a button, as in every menu. */
export function item(text: string, run: () => void): HTMLButtonElement {
  const b = el('button', 'ui-item', text);
  b.onclick = run;
  return b;
}
