import { panel } from './panel';

/** Shows public/credits.html inside the game, so there is one list to keep up to date. */
export function credits() {
  const p = panel('credits', 'Credits', '<div class="ui-scroll ui-soft" tabindex="0">Loading</div>');
  p.show();
  p.root.querySelector<HTMLElement>('[data-back]')!.focus();
  const box = p.root.querySelector<HTMLElement>('.ui-scroll')!;
  fetch(`${import.meta.env.BASE_URL}credits.html`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`)))).then((html) => {
    const main = new DOMParser().parseFromString(html, 'text/html').querySelector('main')!;
    main.querySelector('h1')?.remove();
    main.querySelector('a[href="./"]')?.closest('p')?.remove();
    for (const a of main.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener'; }
    box.replaceChildren(...main.childNodes);
  }).catch(() => { box.innerHTML = 'The list could not load. It is also at <a href="credits.html" target="_blank">credits.html</a>.'; });
}
