import type { Stats } from '../game/stats';
import { drawButton, familyInUse, nameOf as hintName, onButtons } from '../input/hints';
import { sounds } from '../audio/sounds';
import { compare } from '../loot/compare';
import { BAG, STORE, type Gear } from '../loot/gear';
import { nameOf, type Item } from '../loot/items';
import type { Look } from '../loot/look';
import { spare } from '../loot/tidy';
import { goods, priceOf } from '../loot/trader';
import { settings } from '../game/settings';
import { RARITY } from '../world/combatfx';
import { addStyle, el } from './dom';
import { count, stepTo, title, versus, wayOf } from './itemcard';
import css from './counter.css?inline';
import './frame';
import { busy, close, isOpen, open } from './screens';

// One screen for every counter in the game: the storekeeper's shelves or a trader's goods on the left, the hero's bag on the right.
// A press on an item moves it across. What it is, and whether it beats what is worn, stands below.

/** What somebody sells. `goods` loses what is bought. */
export interface Trade { title: string; says?: string; goods: Item[]; price?(i: Item): number }

type Side = 'shelf' | 'bag';

export class Counter {
  private root = el('section'); private name = el('h2'); private says = el('p', 'counter-says'); private purse = el('span', 'purse');
  private shelf = el('div', 'grid'); private bag = el('div', 'grid'); private kept = el('p'); private held = el('p');
  private all = el('button', 'counter-all', 'Leave what I don’t need'); private card = el('div', 'card'); private hint = el('p', 'counter-keys');
  private trade: Trade | null = null; // null: storage
  private pad = false; // a controller was used last
  private at: { side: Side; n: number } = { side: 'shelf', n: 0 };

  constructor(private gear: Gear, private stats: Stats, private look: Look) {
    addStyle(css);
    const { root } = this, head = el('header'), shut = el('button', 'shut', '×'), sides = el('div', 'sides'), window = el('div', 'window ui-frame');
    root.id = 'counter'; root.dataset.screen = 'counter'; root.hidden = true;
    shut.dataset.back = ''; shut.setAttribute('aria-label', 'Close'); shut.onclick = () => close(root);
    head.append(this.name, this.purse, shut);
    for (const [grid, note] of [[this.shelf, this.kept], [this.bag, this.held]] as const) { const box = el('div'); box.append(note, grid); sides.append(box); }
    this.bag.after(this.all);
    sides.append(this.card);
    this.all.onclick = () => { sounds.play(gear.stow(...spare(gear, stats)) ? 'ui.equip' : 'ui.deny'); };
    this.card.setAttribute('aria-live', 'polite');
    window.append(head, this.says, sides, this.hint);
    root.append(window);
    root.addEventListener('padstep', (e) => { e.preventDefault(); this.step((e as CustomEvent<[number, number]>).detail); });
    root.addEventListener('keydown', (e) => { const way = !e.ctrlKey && !e.metaKey && !e.altKey && wayOf(e.code); if (way) { e.preventDefault(); this.step(way); } });
    gear.watch(() => { if (this.open) this.draw(); });
    onButtons((family) => { this.pad = !!family; if (this.open) this.tell(); });
  }

  get open() { return isOpen(this.root); }

  /** The storekeeper's shelves. */
  store() { this.show(null); }
  /** The trader in town, whose goods change once the hero has been busy. */
  market(name = 'At the market') { this.show({ title: name, goods: goods(this.gear).items }); }
  /** Anybody else with something to sell. */
  sell(t: Trade) { this.show(t); }

  private show(trade: Trade | null) {
    if (busy()) return;
    this.trade = trade;
    this.at = { side: trade || this.gear.stored.length || !this.gear.bag.length ? 'shelf' : 'bag', n: 0 };
    this.name.textContent = trade?.title ?? 'Kept for you';
    this.root.setAttribute('aria-label', this.name.textContent);
    this.says.textContent = trade ? trade.says ?? 'Paid for in embers. Melt gear you don’t need to get them.' : 'What you leave here stays safe, wherever you go.';
    this.draw();
    open(this.root);
    this.focus();
  }

  private list(side: Side) { return side === 'bag' ? this.gear.bag : this.trade?.goods ?? this.gear.stored; }
  private price(i: Item) { return this.trade?.price?.(i) ?? priceOf(i); }
  private slots(side: Side) { return [...(side === 'bag' ? this.bag : this.shelf).children] as HTMLButtonElement[]; }
  private focus() { (this.slots(this.at.side)[this.at.n]?.matches('.has') ? this.slots(this.at.side)[this.at.n] : this.root.querySelector<HTMLElement>('.slot.has') ?? this.root.querySelector<HTMLElement>('.shut'))?.focus({ preventScroll: true }); }
  private step(way: [number, number]) { stepTo(this.root, '.slot.has, .counter-all:not([hidden]), .shut', way); }

  /** Why an item cannot cross, or nothing. */
  private stuck(side: Side, i: Item): string {
    const { gear, trade } = this;
    if (side === 'bag') return trade ? 'Only embers are taken here' : gear.stored.length >= STORE ? 'The shelves are full' : '';
    if (trade && gear.embers < this.price(i)) return `Needs ${count(this.price(i) - gear.embers, 'more ember')}`;
    return gear.bag.length >= BAG ? 'Your bag is full' : '';
  }

  private use(side: Side, n: number) {
    const i = this.list(side)[n], { gear, trade } = this;
    if (!i) return;
    this.at = { side, n };
    if (this.stuck(side, i)) { this.tell(); return; }
    if (side === 'bag') gear.stow(i); else if (trade) gear.buy(i, this.price(i), trade.goods); else gear.fetch(i);
  }

  private grid(side: Side, room: number) {
    const box = side === 'bag' ? this.bag : this.shelf, list = this.list(side), { gear, stats } = this;
    while (box.children.length > room) box.lastChild!.remove();
    while (box.children.length < room) {
      const b = el('button', 'slot'), n = box.children.length;
      b.type = 'button';
      b.onfocus = () => { this.at = { side, n }; this.tell(); };
      b.onpointerenter = () => { if (this.list(side)[n]) b.focus({ preventScroll: true }); };
      b.onclick = () => this.use(side, n);
      box.append(b);
    }
    this.slots(side).forEach((b, n) => {
      const i = list[n], better = !!i && compare(i, gear.worn, stats).verdict === 'better';
      b.className = `slot${i ? ' has' : ''}${better ? ' better' : ''}${i && this.trade && this.stuck(side, i) ? ' dear' : ''}`;
      b.tabIndex = i ? 0 : -1;
      b.dataset.sound = i && this.stuck(side, i) ? 'ui.deny' : 'ui.equip';
      if (!i) { b.replaceChildren(); b.style.removeProperty('--c'); b.setAttribute('aria-label', 'Empty'); return; }
      const img = el('img'), price = this.trade && side === 'shelf' ? el('b', '', `${this.price(i)}`) : '';
      img.src = this.look.picture(i); img.alt = '';
      b.replaceChildren(img, price, el('i', '', (i.set ? '❖' : '') + (settings.marks ? '◆'.repeat(RARITY[i.rarity].tier) : '')));
      b.style.setProperty('--c', RARITY[i.rarity].css);
      b.setAttribute('aria-label', `${nameOf(i)}, ${i.rarity}${price ? `, ${count(this.price(i), 'ember')}` : ''}${better ? ', better than worn' : ''}`);
    });
  }

  private draw() {
    const { gear, trade, root } = this, had = root.contains(document.activeElement);
    root.classList.toggle('trade', !!trade);
    this.grid('shelf', trade ? Math.max(6, trade.goods.length) : STORE); this.grid('bag', BAG);
    this.kept.textContent = trade ? 'For sale' : `Kept here, ${gear.stored.length} of ${STORE}`;
    this.held.textContent = `Your bag, ${gear.bag.length} of ${BAG}`;
    this.purse.textContent = count(gear.embers, 'ember');
    this.all.hidden = !!trade || !spare(gear, this.stats).length;
    const n = this.list(this.at.side).length; // the next item has moved up, or the last one went
    if (this.at.n >= n) this.at.n = Math.max(0, n - 1);
    if (had) this.focus();
    this.tell();
  }

  private tell() {
    const { card, at } = this, i = this.list(at.side)[at.n];
    card.replaceChildren(); this.hint.replaceChildren();
    for (const side of ['shelf', 'bag'] as const) this.slots(side).forEach((b, n) => b.classList.toggle('shown', side === at.side && n === at.n && !!i));
    if (!i) { card.append(el('p', 'kind', this.trade ? 'All sold. New goods come while you are away.' : 'Nothing here yet.')); return; }
    card.style.setProperty('--c', RARITY[i.rarity].css);
    card.append(...title(i), ...versus(i, this.gear, this.stats));
    const stuck = this.stuck(at.side, i);
    if (stuck) this.hint.append(el('span', 'counter-stuck', stuck));
    else {
      const press = el('kbd', this.pad ? 'drawn' : '', this.pad ? '' : 'Click');
      if (this.pad) press.innerHTML = drawButton(hintName('yes', familyInUse()));
      this.hint.append(press, at.side === 'bag' ? 'Leave it here' : this.trade ? `Buy for ${count(this.price(i), 'ember')}` : 'Take it with you');
    }
  }
}
