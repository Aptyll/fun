import type { Stats, Stat } from '../game/stats';
import { RARITY } from '../world/combatfx';
import { BAG, type Gear } from '../loot/gear';
import { bonus, KINDS, lines, MAX_TEMPER, meltValue, nameOf, powerScale, SLOTS, slotOf, STATS, temperCost, total, written, type Item, type Slot } from '../loot/items';
import type { Look } from '../loot/look';
import { busy, close, isOpen, open } from './screens';
import { POWERS } from '../loot/powertable';

// Opened with I. Everything about gear lives here, so the play view stays empty (docs/HUD.md).
// Slots are plain buttons: click acts, a second click (contextmenu) melts, focus and hover both show the details.

const SLOT_NAME: Record<Slot, string> = { blade: 'Blade', cloak: 'Cloak', mail: 'Mail', keepsake: 'Keepsake' };
const TOTALS: Stat[] = ['damage', 'attackSpeed', 'critChance', 'health', 'armour'];
const SHORT: Partial<Record<Stat, string>> = { attackSpeed: 'Speed', critChance: 'Critical' };

const CSS = `
#gear { inset: 0 0 0 auto; width: min(480px, 100vw); display: block; place-items: stretch; padding: clamp(10px, 2.4vh, 30px) clamp(16px, 2.6vw, 34px); font-size: 17px; line-height: 1.32;
  background: linear-gradient(90deg, #1b132000, #1b1320d9 9%, #1b1320f0 30%); }
#gear[hidden] { display: none; }
#gear h2 { margin: 0; font: 400 32px/1.1 var(--display); }
#gear header { display: flex; align-items: center; gap: 12px; margin-bottom: 1.4vh; }
#gear header span { margin-left: auto; color: var(--gold); }
#gear .shut { width: 40px; height: 40px; margin-right: -10px; border: 0; background: none; color: inherit; font-size: 26px; line-height: 1; cursor: pointer; }
#gear .worn { display: flex; justify-content: space-between; }
#gear .worn div { width: clamp(68px, 12.4vh, 96px); text-align: center; font-size: 15px; color: var(--ink-soft); }
#gear .bag { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; }
#gear .slot { position: relative; display: block; width: 100%; aspect-ratio: 1; padding: 0; border: 1px solid #ffffff14; border-radius: 4px; background: #0d070c99; color: inherit; font: inherit; cursor: pointer; touch-action: manipulation; outline: none; }
#gear .slot.has { border-color: color-mix(in srgb, var(--c) 55%, transparent); background: radial-gradient(circle at 50% 58%, color-mix(in srgb, var(--c) 34%, #2a1f2c), #140c14 78%); }
#gear .slot.has:hover { border-color: var(--c); }
#gear .slot.shown { border-color: var(--c); box-shadow: 0 0 0 1px var(--c); }
#gear .slot:focus-visible, #gear .shut:focus-visible, #gear .do button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
#gear .slot img { position: absolute; inset: 5%; width: 90%; height: 90%; pointer-events: none; }
#gear .slot:not(.has) { cursor: default; }
#gear .slot.fresh::after { content: ''; position: absolute; right: 5px; top: 5px; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px #140c14; }
#gear .slot b { position: absolute; right: 5px; bottom: 1px; font-size: 14px; color: var(--gold); text-shadow: 0 1px 2px #000, 0 0 4px #000; }
#gear dl { display: flex; justify-content: space-between; margin: 1.4vh 0; padding: .8vh 2px; border: solid #f0c8782e; border-width: 1px 0; }
#gear dl div { text-align: center; } #gear dt { font-size: 15px; color: var(--ink-soft); } #gear dd { margin: 0; font-size: 20px; line-height: 1.15; }
#gear .card { margin-top: 1.6vh; }
#gear .card h3 { margin: 0; font: 600 22px/1.2 var(--text); }
#gear .card p { margin: 0 0 5px; } #gear .kind { color: var(--ink-soft); font-size: 15.5px; }
#gear .card ul { margin: 0 0 5px; padding: 0; list-style: none; }
#gear .props { display: flex; flex-wrap: wrap; column-gap: 18px; }
#gear .power { color: #ffcf8a; } #gear .lore { font-style: italic; color: var(--ink-soft); }
#gear .diff { padding-top: 6px; border-top: 1px solid #f0c8782e; font-size: 16px; }
#gear .diff li { display: flex; gap: 8px; } #gear .diff li span { min-width: 190px; color: var(--ink-soft); }
#gear .up { color: #a8dc8c; } #gear .down { color: #ff9c86; }
#gear .do { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; color: var(--ink-soft); font-size: 15.5px; }
#gear .do button { min-height: 38px; padding: 4px 18px; border: 1px solid #b8713a; border-radius: 3px; background: #3a2420; color: var(--ink); font: inherit; font-size: 17px; cursor: pointer; }
#gear .do button:hover:not(:disabled) { background: #54332a; } #gear .do button:disabled { opacity: .45; cursor: default; }
@media (max-height: 520px) and (min-width: 500px) { /* a phone held sideways: slots on the left, the card on the right */
  #gear { width: 100vw; padding: 8px 14px; background: #1b1320f4; font-size: 15px; }
  #gear:not([hidden]) { display: grid; grid-template: auto auto auto 1fr / 1fr 1fr; column-gap: 18px; }
  #gear header { grid-column: 1 / 3; margin: 0; } #gear h2 { font-size: 24px; } #gear .shut { width: 44px; height: 40px; }
  #gear .worn div { width: 52px; font-size: 13px; line-height: 1.15; } #gear dl { margin: 5px 0; padding: 3px 0; } #gear dt { font-size: 13px; } #gear dd { font-size: 16px; }
  #gear .bag { gap: 4px; align-content: start; }
  #gear .card { grid-area: 2 / 2 / 5 / 3; margin: 0; overflow: auto; } #gear .card h3 { font-size: 18px; } #gear .kind, #gear .diff { font-size: 14px; } #gear .diff li span { min-width: 130px; }
}
@media (max-width: 620px) { #gear { background: #1b1320f4; } }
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
  onOpen?: () => void;

  constructor(private gear: Gear, private stats: Stats, private look: Look) {
    const css = el('style');
    css.textContent = CSS;
    document.head.append(css);
    const { root } = this, head = el('header'), shut = el('button', 'shut', '×');
    root.id = 'gear'; root.dataset.screen = 'inventory'; root.hidden = true;
    root.setAttribute('aria-label', 'Gear');
    shut.dataset.back = ''; shut.setAttribute('aria-label', 'Close');
    shut.onclick = () => this.toggle(false);
    head.append(el('h2', '', 'Gear'), this.purse, shut);
    for (const s of SLOTS) { const d = el('div'); d.append(this.slot(s), SLOT_NAME[s]); this.worn.append(d); }
    for (let i = 0; i < BAG; i++) this.bag.append(this.slot(i));
    this.card.setAttribute('aria-live', 'polite');
    root.append(head, this.worn, this.totals, this.bag, this.card);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('keydown', (e) => { if (/^Arrow/.test(e.code)) { e.preventDefault(); this.step(e.code); } else if (e.code === 'Delete' || e.code === 'KeyX') this.melt(this.shown); });
    gear.watch(() => this.refresh());
  }

  get open() { return isOpen(this.root); }

  /** Draws again if open, for example once pictures have arrived. */
  refresh() { if (this.open) this.draw(); }

  /** Share of the window it covers, or 0 where it covers everything. */
  get cover() { const w = this.root.offsetWidth / innerWidth; return w < 0.75 ? w : 0; }

  /** Opens or closes the screen; every device comes through here. The world keeps moving behind it while main.ts holds the fight. */
  toggle(show = !this.open) {
    const { root, gear } = this;
    if (show === this.open || (show && busy())) return;
    if (!show) { gear.fresh.clear(); close(root); return; }
    this.sure = null;
    if (!gear.known) { gear.known = true; gear.save(); }
    const newest = gear.bag.reduce((at, i, n) => (gear.fresh.has(i.id) ? n : at), -1);
    this.shown = newest >= 0 ? newest : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
    this.draw();
    open(root, { pauses: false, back: () => this.toggle(false) });
    this.slots.find((s) => s.place === this.shown)?.b.focus({ preventScroll: true });
    this.onOpen?.();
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

  /** Arrow keys go to the nearest filled slot or button that way. */
  private step(key: string) {
    const at = document.activeElement?.getBoundingClientRect(), dx = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0, dy = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
    if (!at) return;
    let best: HTMLElement | undefined, least = Infinity;
    for (const b of this.root.querySelectorAll<HTMLElement>('.slot.has, .do button:enabled')) {
      const r = b.getBoundingClientRect(), x = r.x + r.width / 2 - at.x - at.width / 2, y = r.y + r.height / 2 - at.y - at.height / 2, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
      if (along > 8 && along + off * 2.5 < least) { least = along + off * 2.5; best = b; }
    }
    best?.focus();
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
    if (typeof place === 'number') this.gear.wear(i); else this.gear.temper(i); // the card stays with the same place, where the old item now lies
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
    const { gear, stats } = this;
    if (!this.at(this.shown)) this.shown = typeof this.shown === 'number' && gear.bag.length ? Math.min(this.shown, gear.bag.length - 1) : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
    for (const { b, place } of this.slots) {
      const i = this.at(place);
      b.classList.toggle('has', !!i);
      b.classList.toggle('fresh', !!i && gear.fresh.has(i.id));
      b.tabIndex = i ? 0 : -1;
      b.dataset.sound = typeof place === 'number' ? 'ui.equip' : i && gear.canTemper(i) ? 'ui.upgrade' : 'ui.deny';
      b.replaceChildren();
      b.style.setProperty('--c', i ? RARITY[i.rarity].css : null);
      if (!i) { b.setAttribute('aria-label', typeof place === 'number' ? 'Empty' : `${SLOT_NAME[place]}: empty`); continue; }
      const img = el('img');
      img.src = this.look.picture(i); img.alt = '';
      if (img.getAttribute('src')) b.append(img);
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
    const info = KINDS[i.kind], css = RARITY[i.rarity].css, name = el('h3', '', nameOf(i)), props = el('ul', 'props');
    name.style.color = css;
    card.append(name, el('p', 'kind', `Level ${i.level}. ${info.about}${i.temper ? `. Strengthened ${i.temper} of ${MAX_TEMPER}` : ''}`));
    for (const l of lines(i)) props.append(el('li', '', `${written(l.stat, l.value)} ${STATS[l.stat].name}`));
    card.append(props);
    if (i.power) card.append(el('p', 'power', POWERS[i.power].text(powerScale(i))));
    if (i.power && i.rarity === 'legendary') card.append(el('p', 'lore', POWERS[i.power].lore));

    const act = el('div', 'do'), button = (text: string, run: () => void, sound: string, on = true) => { const b = el('button', '', text); b.type = 'button'; b.dataset.sound = sound; b.disabled = !on; b.onclick = run; act.append(b); };
    if (typeof this.shown === 'number') {
      const slot = slotOf(i), old = gear.worn[slot], after = stats.with({ [`gear.${slot}`]: bonus(i) }), diff = el('ul', 'diff');
      for (const k of Object.keys(STATS) as Stat[]) {
        const a = total(k, stats.now[k]), b = total(k, after[k]);
        if (a === b) continue;
        const li = el('li'), better = after[k] > stats.now[k] !== !!STATS[k].less;
        li.append(el('span', '', STATS[k].name), `${a} to `, el('b', better ? 'up' : 'down', `${b} ${after[k] > stats.now[k] ? '▲' : '▼'}`));
        diff.append(li);
      }
      if (old?.power && old.power !== i.power) diff.append(el('li', 'down', `Loses the power of ${nameOf(old)}`));
      if (diff.childElementCount) card.append(diff);
      const place = this.shown;
      button('Wear', () => this.use(place), 'ui.equip');
      button(this.sure === i ? 'Yes, melt it' : `Melt for ${meltValue(i)}`, () => this.melt(place), 'loot.gold');
    } else {
      const full = i.temper >= MAX_TEMPER, place = this.shown;
      if (full) act.append('As strong as it can be');
      else {
        button(`Strengthen for ${temperCost(i)} embers`, () => this.use(place), 'ui.upgrade', gear.canTemper(i));
        if (!gear.canTemper(i)) act.append('Melt gear from your bag to get embers');
      }
    }
    card.append(act);
  }
}
