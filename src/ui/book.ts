import { sounds } from '../audio/sounds';
import { peopleHome } from '../quests/hearthwick';
import { QuestLog } from '../quests/log';
import { MAPS, ROUTE } from '../maps';
import { pagesFound } from '../lore/found';
import { PAGE, type PageId } from '../lore/pages';
import { PICTURES } from '../lore/pictures';
import '../input/hints';
import { busy, close, isOpen, open } from './screens';
import css from './book.css?inline';

// Everything found to read, kept in one book (docs/LORE.md). Reading something in the world opens the book at that page,
// so a player who never looks for the book still learns that there is one.

const root = document.createElement('section');
const ids = Object.keys(PAGE) as PageId[];
let shown: PageId | undefined;
let home = (_: string) => false;

/** Paragraphs that start with a star describe the thing; the others are written on it. */
const words = (lines: string[]) => lines.map((l) => (l.startsWith('*') ? `<p class="seen">${l.slice(1)}</p>` : `<p>${l}</p>`)).join('');

function show(id: PageId) {
  shown = id;
  const p = PAGE[id], has = pagesFound.has(id), sheet = root.querySelector('.sheet')!;
  sheet.classList.toggle('blank', !has);
  sheet.innerHTML = has ? `<h3>${p.title}</h3>${p.picture ? `<figure>${PICTURES[p.picture]}</figure>` : ''}${words(p.text)}${p.later && home(p.map) ? `<div class="later">${words(p.later)}</div>` : ''}` : `<p class="seen">${p.hint}</p>`;
  for (const b of root.querySelectorAll<HTMLElement>('[data-page]')) b.setAttribute('aria-pressed', `${b.dataset.page === id}`);
}

function build() {
  const log = new QuestLog(); // reads what is saved now
  home = (map) => peopleHome(log, map);
  const start = shown ?? pagesFound.last() ?? ids[0], lands = ROUTE.filter((m) => ids.some((id) => PAGE[id].map === m.id));
  root.innerHTML = `<div class="ui-panel"><h2 class="ui-heading">Book</h2><div class="open"><nav>${lands.map(({ id: map }) => {
    const { got, all } = pagesFound.of(map);
    return `<h4>${MAPS[map].name} <span>${got} of ${all}</span></h4><div class="ui-list">${ids.filter((id) => PAGE[id].map === map).map((id) => `<button class="ui-item ui-small" data-page="${id}"${id === start ? ' autofocus' : ''}${pagesFound.has(id) ? `>${PAGE[id].title}` : ' aria-label="Not found yet">. . .'}</button>`).join('')}</div>`;
  }).join('')}</nav><article class="sheet" aria-live="polite"></article></div><div class="foot"><button class="ui-item" data-back>Close</button><small>Also in the pause menu</small></div></div>`;
  for (const b of root.querySelectorAll<HTMLElement>('[data-page]')) b.onclick = b.onfocus = () => show(b.dataset.page as PageId);
  root.querySelector<HTMLElement>('[data-back]')!.onclick = () => close(root);
  show(start);
}

/** Opens the book where it was left. */
export function openBook() {
  if (isOpen(root)) return;
  if (!root.dataset.screen) {
    root.dataset.screen = 'book';
    root.className = 'ui-dim';
    root.setAttribute('aria-label', 'Book');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
  }
  build();
  open(root);
}

/** What the key does. */
export const toggleBook = () => { if (isOpen(root)) close(root); else if (!busy()) openBook(); };

/** The hero reads something: it goes into the book, and the book opens there. */
export function showPage(id: PageId) {
  if (pagesFound.add(id)) sounds.play('ui.upgrade');
  shown = id;
  openBook();
}
