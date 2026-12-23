import * as THREE from 'three';
import type { Person } from './social';

/** A small lantern: whoever carries it by their name is played by the game. */
export const MARK = '<svg viewBox="0 0 10 14" aria-label="played by the game" role="img"><path d="M5 0v2M2.6 2h4.8L8.4 4H1.6zM2 4.6h6v6H2zM1.4 11.2h7.2l-.8 1.8H2.2z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M5 5.6c1.5 1.7 1.2 3.4 0 3.8-1.2-.4-1.5-2.1 0-3.8z" fill="currentColor"/></svg>';

const CSS = `
#people { position: fixed; inset: 0; overflow: hidden; pointer-events: none; user-select: none; -webkit-user-select: none; }
#people > * { position: absolute; left: 0; top: 0; width: max-content; opacity: 0; transition: opacity .25s; will-change: transform; }
#people > .on { opacity: 1; }
#people .plate { color: #f6e6d0; font: 500 calc(15px * var(--text-size, 1))/1.2 var(--text); text-shadow: 0 0 3px #000c, 0 1px 3px #000; }
#people .plate svg, #chat svg { width: .62em; height: .87em; margin-right: .32em; color: var(--gold); vertical-align: -.06em; }
#people .plate small { margin-left: .35em; color: var(--ink-soft); font-size: .86em; }
#people .said { max-width: min(calc(270px * var(--text-size, 1)), 60vw); padding: 7px 13px 8px; border-radius: 13px; background: #1b1320d9; color: var(--ink); font: 500 calc(17px * var(--text-size, 1))/1.3 var(--text); text-wrap: balance; }
#people .said::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: #1b1320d9; }
`;
const NEAR = 15, HEAR = 24, MOST = 8; // metres in which names and speech show, and how many names at once

/** An element that touches the page only when something about it changed. */
class Tag {
  readonly el = document.createElement('div');
  w = 0; h = 0;
  private text = ''; private spot = ''; private shown = false;
  constructor(private kind: string, parent: HTMLElement) { this.el.className = kind; parent.append(this.el); }
  fill(key: string, draw: (el: HTMLElement) => void) { if (key === this.text) return; this.text = key; draw(this.el); this.w = this.el.offsetWidth; this.h = this.el.offsetHeight; }
  put(x: number, y: number) { const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (s !== this.spot) this.el.style.transform = this.spot = s; }
  show(on: boolean) { if (on !== this.shown) { this.shown = on; this.el.className = on ? `${this.kind} on` : this.kind; } }
}

/** Names over heads, and what people say above them. */
export class Plates {
  private root = document.createElement('div');
  private tags = new Map<Person, { plate: Tag; said: Tag; left: number }>();
  private v = new THREE.Vector3();

  constructor(private camera: THREE.Camera, private view: HTMLElement) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.root.id = 'people';
    document.body.append(this.root);
  }

  add(p: Person) { if (!this.tags.has(p)) this.tags.set(p, { plate: new Tag('plate', this.root), said: new Tag('said', this.root), left: 0 }); }
  drop(p: Person) { const t = this.tags.get(p); t?.plate.el.remove(); t?.said.el.remove(); this.tags.delete(p); }

  say(p: Person, text: string) {
    this.add(p);
    const t = this.tags.get(p)!;
    t.left = 2 + text.length * 0.06;
    t.said.fill(text, (el) => { el.textContent = text; });
  }
  speaking(p: Person) { return (this.tags.get(p)?.left ?? 0) > 0; }

  /** After the camera has moved. `asked`: whoever the talk hint stands over, whose name it already shows. `hidden`: a menu or scene has the screen. */
  update(dt: number, hero: Person, asked: Person | null, hidden: boolean) {
    const W = this.view.clientWidth, H = this.view.clientHeight, far = (p: Person) => Math.hypot(p.pos.x - hero.pos.x, p.pos.z - hero.pos.z);
    const named = new Set([...this.tags.keys()].filter((p) => p !== hero && !p.gone && !p.nameless && far(p) < NEAR).sort((a, b) => far(a) - far(b)).slice(0, MOST));
    for (const [p, t] of this.tags) {
      t.left = Math.max(0, t.left - dt);
      const near = !hidden && !p.gone && far(p) < HEAR, talks = near && t.left > 0, plate = !hidden && named.has(p) && p !== asked;
      if (!talks && !plate) { t.plate.show(false); t.said.show(false); continue; }
      const v = this.v.copy(p.pos).setY(p.pos.y + (p.tall ?? 1.9) + 0.32).project(this.camera), x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H, seen = v.z < 1 && x > -40 && x < W + 40 && y > -20 && y < H + 60;
      if (plate) t.plate.fill(`${p.name}|${p.level ?? ''}|${p.adventurer}`, (el) => {
        el.innerHTML = p.adventurer ? MARK : '';
        el.append(p.name);
        if (p.level) { const s = document.createElement('small'); s.textContent = String(p.level); el.append(s); }
      });
      t.plate.show(plate && seen);
      t.said.show(talks && seen);
      if (!seen) continue;
      t.plate.put(x - t.plate.w / 2, y - t.plate.h);
      if (talks) t.said.put(THREE.MathUtils.clamp(x - t.said.w / 2, 8, Math.max(8, W - t.said.w - 8)), Math.max(8, y - t.said.h - (plate ? t.plate.h + 9 : asked === p ? 62 : 8)));
    }
  }
}
