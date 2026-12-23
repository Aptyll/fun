import type { Larder } from '../pet/larder';
import { STAGE_NAME, STAGES, stageOf, TREAT, TREATS, type Treat } from '../pet/plan';
import css from './petscreen.css?inline';
import { busy, close, isOpen, open } from './screens';
import { url } from '../world/files';

// Feeding the owlet. It sits in clear view beside the hero while this is open, because watching it eat and change is the point.

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };

export class PetScreen {
  private root = el('section');
  private stage = el('p', 'stage'); private bar = el('i'); private next = el('p', 'soft'); private like = el('p', 'like'); private empty = el('p', 'soft');
  private rows = new Map<Treat, { b: HTMLButtonElement; n: HTMLElement; what: HTMLElement; img: HTMLImageElement }>();

  constructor(private larder: Larder, feed: (t: Treat) => void) {
    const style = el('style'), { root } = this, head = el('header'), shut = el('button', 'shut', '×'), meter = el('div', 'meter'), list = el('div', 'treats');
    style.textContent = css;
    document.head.append(style);
    root.id = 'pet'; root.dataset.screen = 'pet'; root.hidden = true;
    root.setAttribute('aria-label', 'Your owlet');
    shut.dataset.back = ''; shut.setAttribute('aria-label', 'Close');
    shut.onclick = () => this.toggle(false);
    head.append(el('h2', '', 'Glim'), shut);
    meter.append(this.bar);
    for (const t of TREATS) {
      const b = el('button', 'treat'), img = el('img'), name = el('b', '', TREAT[t].name), what = el('small'), n = el('span', 'count');
      b.type = 'button'; b.dataset.treat = t; b.dataset.sound = '';
      img.alt = ''; img.width = img.height = 64;
      b.onclick = () => { if (this.larder.pouch[t]) feed(t); };
      b.append(img, name, what, n);
      this.rows.set(t, { b, n, what, img });
      list.append(b);
    }
    this.like.setAttribute('aria-live', 'polite');
    root.append(head, this.stage, meter, this.next, this.like, list, this.empty);
    larder.watch(() => { if (this.open) this.draw(); });
  }

  get open() { return isOpen(this.root); }
  /** Share of the window it covers, or 0 where it covers everything. */
  get cover() { const w = this.root.getBoundingClientRect().width / innerWidth; return w < 0.75 ? w : 0; }

  toggle(show = !this.open) {
    if (show === this.open || (show && (busy() || !this.larder.met))) return;
    if (!show) { close(this.root); return; }
    this.draw();
    open(this.root, { pauses: false, back: () => this.toggle(false) });
  }

  private draw() {
    const { larder } = this, { fed, taste, pouch, look } = larder, s = stageOf(fed), from = STAGES[s], to = STAGES[s + 1], eaten = TREATS.some((t) => taste[t] > 0);
    this.stage.textContent = STAGE_NAME[s];
    this.bar.style.width = `${to ? ((fed - from) / (to - from)) * 100 : 100}%`;
    this.next.textContent = to ? `${to - fed} more ${to - fed === 1 ? 'treat' : 'treats'} until it grows` : 'As big as it gets. Food still changes how it looks.';
    this.like.textContent = !eaten ? 'What it eats most gives it its shape.' : `${upper(TREAT[look.shape].shape)}, from ${TREAT[look.shape].many}.${look.tint === look.shape ? '' : ` ${upper(TREAT[look.tint].colors)}, from ${TREAT[look.tint].many}.`}`;
    for (const t of TREATS) {
      const { b, n, what, img } = this.rows.get(t)!, k = pouch[t], known = k > 0 || taste[t] > 0;
      if (!img.src) img.src = url(`treats/${t}.webp`); // at the first look, not while the game starts
      b.classList.toggle('none', !k);
      b.setAttribute('aria-disabled', `${!k}`);
      n.textContent = k ? `${k}` : '';
      what.textContent = known ? `Gives ${TREAT[t].shape}` : `Found in ${TREAT[t].land}`;
    }
    this.empty.textContent = larder.carried ? '' : 'Beaten foes and chests leave treats. The owlet picks them up.';
  }
}
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
