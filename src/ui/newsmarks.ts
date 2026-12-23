import * as THREE from 'three';
import type { Friend, News, Speaker } from './talk';

// A flame over an ember: someone has something to say. In a ring: they wait for the hero to come back. The shapes differ, not only the colours.
const FLAME = 'M16 3c1.2 4.6 6.6 7 6.6 13.2 0 4-2.7 7-6.6 7s-6.6-3-6.6-6.8c0-2.7 1.5-4.4 2.9-6.2.5 1.6 1.1 2.4 2 2.9C14.7 9.4 14.2 6 16 3z';
const SIGN: Record<News, string> = {
  new: `<circle class="b" cx="16" cy="18.5" r="19"/><path class="f" d="${FLAME}"/><circle class="f" cx="16" cy="30" r="3.7"/>`,
  done: `<circle class="r" cx="16" cy="18" r="13.5"/><path class="f" transform="translate(16 18) scale(.8) translate(-16 -13.6)" d="${FLAME}"/>`,
};

const CSS = `
.news { position: fixed; left: 0; top: 0; width: calc(44px * var(--text-size, 1)); pointer-events: none; opacity: 0; transition: opacity .25s; }
.news.on { opacity: 1; }
.news.on.other { opacity: .6; }
.news svg { display: block; width: 100%; overflow: visible; filter: drop-shadow(0 2px 3px #000b) drop-shadow(0 0 7px #ff9a3c90); animation: news 2.2s ease-in-out infinite; }
.news .f { fill: #ffd98a; stroke: #4a1d14; stroke-width: 2.4; paint-order: stroke; stroke-linejoin: round; }
.news .b { fill: #1b1320e0; stroke: #6b4a34; stroke-width: 1.6; }
.news .r { fill: #1b1320; stroke: #c08a45; stroke-width: 4.6; }
[data-calm] .news svg { animation: none; }
:is([data-title], [data-talking]) .news { opacity: 0; }
@keyframes news { 50% { transform: translateY(-5px); } }
@media (prefers-reduced-motion: reduce) { .news svg { animation: none; } }
`;

interface Mark { root: HTMLElement; kind: News | null; at: string }

/** Marks over the heads of everyone with something to say. */
export class NewsMarks {
  private marks = new Map<Friend, Mark>();
  private v = new THREE.Vector3();

  constructor(private view: HTMLCanvasElement, private camera: THREE.Camera) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
  }

  clear() { for (const m of this.marks.values()) m.root.remove(); this.marks.clear(); }

  /** After the camera has moved. `hidden`: whose place is taken by a bubble right now. `aim`: where the next step of the quest is; everybody else's sign steps back. */
  update(people: readonly Speaker[], hidden: (who: Friend) => boolean, aim: { x: number; z: number } | null = null) {
    const W = this.view.clientWidth, H = this.view.clientHeight, want = new Set<Friend>();
    for (const { who, news } of people) {
      const now = who.here && !hidden(who) && news(), kind: News | null = now === true ? 'new' : now || null;
      if (!kind) continue;
      const p = this.v.copy(who.pos).setY(who.pos.y + who.def.height + 0.5).project(this.camera), x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
      if (x < -20 || x > W + 20 || y < 0 || y > H + 60) continue;
      want.add(who);
      let m = this.marks.get(who);
      if (!m) {
        m = { root: document.createElement('div'), kind: null, at: '' };
        m.root.className = 'news';
        m.root.setAttribute('aria-hidden', 'true');
        document.body.append(m.root);
        this.marks.set(who, m);
      }
      if (m.kind !== kind) { m.kind = kind; m.root.innerHTML = `<svg viewBox="0 0 32 34">${SIGN[kind]}</svg>`; }
      const at = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      if (at !== m.at) m.root.style.transform = m.at = at;
    }
    for (const [who, m] of this.marks) {
      m.root.classList.toggle('on', want.has(who));
      m.root.classList.toggle('other', !!aim && Math.hypot(who.pos.x - aim.x, who.pos.z - aim.z) > 2);
    }
  }
}
