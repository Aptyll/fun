import type { Stats, Stat } from '../game/stats';
import { RARITY } from '../world/combatfx';
import { BAG, type Gear } from '../loot/gear';
import { bonus, KINDS, lines, MAX_TEMPER, meltValue, nameOf, powerScale, SLOTS, slotOf, STATS, temperCost, total, written, type Item, type Slot } from '../loot/items';
import type { Look } from '../loot/look';
import { POWERS } from '../loot/powertable';

// Opened with I. Everything about gear lives here, so the play view stays empty (docs/HUD.md).
// Slots are plain buttons: click acts, a second click (contextmenu) melts, focus and hover both show the details.

const SLOT_NAME: Record<Slot, string> = { blade: 'Blade', cloak: 'Cloak', mail: 'Mail', keepsake: 'Keepsake' };
const TOTALS: Stat[] = ['damage', 'attackSpeed', 'critChance', 'health', 'armour'];
const SHORT: Partial<Record<Stat, string>> = { attackSpeed: 'Speed', critChance: 'Critical' };

const CSS = `
#gear { position: fixed; inset: 0 0 0 auto; width: min(480px, 100vw); box-sizing: border-box; padding: clamp(14px, 3.2vh, 34px) clamp(16px, 3vw, 34px); overflow: auto; color: #f0dfc9; font: 15px/1.4 Georgia, serif;
  background: linear-gradient(90deg, #1a101800, #1a1018d9 9%, #170e15f2 30%); opacity: 0; translate: 24px 0; transition: opacity .2s, translate .25s ease-out, visibility 0s .25s; visibility: hidden; pointer-events: none; }
#gear.open { opacity: 1; translate: 0 0; visibility: visible; transition-delay: 0s; pointer-events: auto; }
#gear h2 { margin: 0; font: 500 22px/1.2 Georgia, serif; letter-spacing: .06em; color: #f6e6d0; }
#gear header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
#gear header span { margin-left: auto; color: #ffb869; }
#gear .shut { width: 40px; height: 40px; margin-right: -10px; border: 0; background: none; color: inherit; font-size: 24px; line-height: 1; cursor: pointer; }
#gear .worn { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
#gear .worn div { text-align: center; font-size: 12.5px; color: #cdb8a4; }
#gear .bag { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
#gear .slot { position: relative; display: block; width: 100%; aspect-ratio: 1; padding: 0; border: 1px solid #ffffff14; border-radius: 5px; background: #0d070c99; color: inherit; font: inherit; cursor: pointer; touch-action: manipulation; }
#gear .slot.has { border-color: color-mix(in srgb, var(--c) 55%, transparent); background: radial-gradient(circle at 50% 62%, color-mix(in srgb, var(--c) 26%, transparent), transparent 72%), #0d070ccc; }
#gear .slot.has:hover { border-color: var(--c); }
#gear .slot.shown { border-color: var(--c, #f0c878); box-shadow: 0 0 0 1px var(--c, #f0c878); }
#gear .slot:focus-visible, #gear .shut:focus-visible, #gear .do button:focus-visible { outline: 2px solid #ffe2ad; outline-offset: 2px; }
#gear .slot img { position: absolute; inset: 6%; width: 88%; height: 88%; pointer-events: none; }
#gear .slot:not(.has) { cursor: default; }
#gear .slot.fresh::after { content: ''; position: absolute; right: 6px; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: #ffcf7a; }
#gear .slot b { position: absolute; right: 5px; bottom: 2px; font: 600 12px Georgia, serif; color: #ffcf7a; text-shadow: 0 1px 2px #000, 0 0 4px #000; }
#gear dl { display: flex; justify-content: space-between; margin: 14px 0; padding: 10px 2px; border: solid #e8c9a42e; border-width: 1px 0; }
#gear dl div { text-align: center; } #gear dt { font-size: 12.5px; color: #cdb8a4; } #gear dd { margin: 0; font-size: 17px; }
#gear .card { min-height: 238px; margin-top: 16px; }
#gear .card h3 { margin: 0; font: 500 19px/1.25 Georgia, serif; }
#gear .card p { margin: 0 0 7px; } #gear .kind { color: #cdb8a4; font-size: 13.5px; }
#gear .card ul { margin: 0 0 8px; padding: 0; list-style: none; }
#gear .power { color: #ffcf8a; } #gear .lore { font-style: italic; color: #cdb8a4; }
#gear .diff { padding-top: 8px; border-top: 1px solid #e8c9a42e; }
#gear .diff li { display: flex; gap: 8px; } #gear .diff li span { min-width: 172px; }
#gear .up { color: #a8dc8c; } #gear .down { color: #ff9c86; }
#gear .do { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: #cdb8a4; font-size: 13.5px; }
#gear .do button { min-height: 38px; padding: 6px 16px; border: 1px solid #c9985a; border-radius: 4px; background: #3a2420; color: #f6e6d0; font: inherit; font-size: 15px; cursor: pointer; }
#gear .do button:hover:not(:disabled) { background: #54332a; } #gear .do button:disabled { opacity: .45; cursor: default; }
@media (max-width: 620px) { #gear { background: #170e15f2; } }
@media (prefers-reduced-motion: reduce) { #gear { transition: none; } }
`;

type Tag = keyof HTMLElementTagNameMap;
function el<K extends Tag>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export class GearScreen {
  private root = el('section');
  private worn = el('div', 'worn'); private bag = el('div', 'bag'); private totals = el('dl'); private card = el('div', 'card'); private purse = el('span');
  private slots: { b: HTMLButtonElement; place: Slot | number }[] = [];
  private shown: Slot | number = 'blade'; // whose details are on the card
  private sure: Item | null = null;       // a good item needs a second press to melt
  private stale = true;
  /** Runs when the screen opens or closes. */
  onToggle?: (open: boolean) => void;

  constructor(private gear: Gear, private stats: Stats, private look: Look) {
    const css = el('style');
    css.textContent = CSS;
    document.head.append(css);
    const { root } = this, head = el('header'), shut = el('button', 'shut', '×');
    root.id = 'gear'; root.dataset.screen = 'inventory'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Gear');
    shut.dataset.back = ''; shut.setAttribute('aria-label', 'Close');
    shut.onclick = () => this.toggle(false);
    head.append(el('h2', '', 'Gear'), this.purse, shut);
    for (const s of SLOTS) { const d = el('div'); d.append(this.slot(s), SLOT_NAME[s]); this.worn.append(d); }
    for (let i = 0; i < BAG; i++) this.bag.append(this.slot(i));
    this.card.setAttribute('aria-live', 'polite');
    root.append(head, this.worn, this.totals, this.bag, this.card);
    document.querySelector('#veil')?.before(root);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.open) { e.preventDefault(); e.stopImmediatePropagation(); this.toggle(); } // so a pause menu does not open as well
    }, true);
    gear.watch(() => { this.stale = true; if (this.open) this.draw(); });
  }

  get open() { return this.root.classList.contains('open'); }

  /** Share of the window it covers, or 0 where it covers everything. */
  get cover() { const w = this.root.offsetWidth / innerWidth; return w < 0.75 ? w : 0; }

  /** Opens or closes the screen; every device should come through here. */
  toggle(open = !this.open) {
    if (open === this.open) return;
    const { root, gear } = this;
    this.sure = null;
    if (open) {
      root.hidden = false;
      if (!gear.known) { gear.known = true; gear.save(); }
      const newest = gear.bag.reduce((at, i, n) => (gear.fresh.has(i.id) ? n : at), -1);
      this.shown = newest >= 0 ? newest : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
      this.draw();
      void root.offsetWidth; // so the slide-in plays
      root.classList.add('open');
      this.slots.find((s) => s.place === this.shown)?.b.focus({ preventScroll: true });
    } else {
      root.classList.remove('open');
      gear.fresh.clear();
      (document.activeElement as HTMLElement | null)?.blur();
      setTimeout(() => { if (!this.open) root.hidden = true; }, 260);
    }
    this.onToggle?.(open);
  }

  private at(place: Slot | number): Item | undefined { return typeof place === 'number' ? this.gear.bag[place] : this.gear.worn[place]; }

  private slot(place: Slot | number) {
    const b = el('button', 'slot');
    b.type = 'button';
    let touched = false;
    b.onpointerdown = (e) => { touched = e.pointerType === 'touch' && this.shown !== place; }; // on touch the first tap only shows the item
    b.onpointerenter = (e) => { if (e.pointerType !== 'touch') this.show(place); };
    b.onfocus = () => { if (!touched) this.show(place); };
    b.onclick = () => { if (touched) { touched = false; this.show(place); } else this.use(place); };
    b.oncontextmenu = (e) => { e.preventDefault(); this.melt(place); };
    this.slots.push({ b, place });
    return b;
  }

  private show(place: Slot | number) {
    if (place === this.shown || !this.at(place)) return;
    this.shown = place;
    this.sure = null;
    this.mark();
    this.detail();
  }

  private use(place: Slot | number) {
    const i = this.at(place);
    if (!i) return;
    this.shown = place;
    if (typeof place === 'number') { this.shown = slotOf(i); this.gear.wear(i); } else this.gear.temper(i);
  }

  private melt(place: Slot | number) {
    const i = this.at(place);
    if (!i || typeof place !== 'number') return;
    this.shown = place;
    if (RARITY[i.rarity].tier >= 2 && this.sure !== i) { this.sure = i; this.mark(); this.detail(); return; }
    this.sure = null;
    this.gear.melt(i);
  }

  private mark() { for (const s of this.slots) s.b.classList.toggle('shown', s.place === this.shown); }

  private draw() {
    if (!this.stale && this.root.classList.contains('open')) return;
    this.stale = false;
    const { gear, stats } = this;
    if (!this.at(this.shown)) this.shown = typeof this.shown === 'number' && gear.bag.length ? Math.min(this.shown, gear.bag.length - 1) : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
    for (const { b, place } of this.slots) {
      const i = this.at(place);
      b.classList.toggle('has', !!i);
      b.classList.toggle('fresh', !!i && gear.fresh.has(i.id));
      b.tabIndex = i ? 0 : -1;
      b.replaceChildren();
      b.style.setProperty('--c', i ? RARITY[i.rarity].css : null);
      if (!i) { b.setAttribute('aria-label', typeof place === 'number' ? 'Empty' : `${SLOT_NAME[place]}: empty`); continue; }
      const img = el('img');
      img.src = this.look.picture(i); img.alt = '';
      b.append(img);
      if (i.temper) b.append(el('b', '', `+${i.temper}`));
      b.setAttribute('aria-label', `${nameOf(i)}, ${i.rarity}`);
    }
    this.purse.textContent = gear.embers ? `${gear.embers} ember${gear.embers === 1 ? '' : 's'}` : '';
    this.totals.replaceChildren(...TOTALS.map((k) => { const d = el('div'); d.append(el('dt', '', SHORT[k] ?? STATS[k].name), el('dd', '', total(k, stats.now[k]))); return d; }));
    this.mark();
    this.detail();
  }

  private detail() {
    const { card, gear, stats } = this, i = this.at(this.shown);
    card.replaceChildren();
    if (!i) { card.append(el('p', 'kind', 'Beaten foes drop gear. Walk over it to pick it up.')); return; }
    const info = KINDS[i.kind], css = RARITY[i.rarity].css, name = el('h3', '', nameOf(i)), props = el('ul');
    name.style.color = css;
    card.append(name, el('p', 'kind', `${info.about}${i.temper ? `, strengthened ${i.temper} of ${MAX_TEMPER}` : ''}, level ${i.level}`));
    for (const l of lines(i)) props.append(el('li', '', `${written(l.stat, l.value)} ${STATS[l.stat].name}`));
    card.append(props);
    if (i.power) card.append(el('p', 'power', POWERS[i.power].text(powerScale(i))));
    if (i.power && i.rarity === 'legendary') card.append(el('p', 'lore', POWERS[i.power].lore));

    const act = el('div', 'do'), button = (text: string, run: () => void, on = true) => { const b = el('button', '', text); b.type = 'button'; b.disabled = !on; b.onclick = run; act.append(b); };
    if (typeof this.shown === 'number') {
      const slot = slotOf(i), old = gear.worn[slot], after = stats.with({ [`gear.${slot}`]: bonus(i) }), diff = el('ul', 'diff');
      for (const k of Object.keys(STATS) as Stat[]) {
        const a = total(k, stats.now[k]), b = total(k, after[k]);
        if (a === b) continue;
        const li = el('li'), better = after[k] > stats.now[k] !== !!STATS[k].less;
        li.append(el('span', '', STATS[k].name), `${a} to `, el('b', better ? 'up' : 'down', `${b} ${after[k] > stats.now[k] ? '▲' : '▼'}`));
        diff.append(li);
      }
      if (old?.power && old.power !== i.power) diff.append(el('li', 'down', `Gives up: ${nameOf(old)}'s power`));
      if (diff.childElementCount) card.append(diff);
      const place = this.shown;
      button('Wear', () => this.use(place));
      button(this.sure === i ? 'Yes, melt it' : `Melt for ${meltValue(i)}`, () => this.melt(place));
    } else {
      const full = i.temper >= MAX_TEMPER, place = this.shown;
      if (full) act.append('As strong as it can be');
      else {
        button(`Strengthen for ${temperCost(i)} embers`, () => this.use(place), gear.canTemper(i));
        if (!gear.canTemper(i)) act.append('Melt gear from your bag to get embers');
      }
    }
    card.append(act);
  }
}
