import * as THREE from 'three';

const CSS = `
#event { position: fixed; left: 50%; top: 30px; width: min(300px, 60vw); transform: translateX(-50%); zoom: var(--text-size, 1); opacity: 0; transition: opacity .6s; pointer-events: none; text-align: center; color: #f6e6d0; font: 500 17px/1.3 var(--text, Georgia, serif); letter-spacing: .05em; text-shadow: 0 1px 3px #000, 0 1px 8px #000c; }
#event i { display: block; height: 3px; margin: 5px auto 0; width: 180px; background: #1a1119b0; }
#event i::after { content: ''; display: block; height: 100%; background: linear-gradient(90deg, #b8713a, #f0c878); transform: scaleX(var(--k, 0)); transform-origin: left; }
#event small { display: block; margin-top: 3px; font-size: 15px; color: #d8c3aa; letter-spacing: 0; }
#event-line { position: fixed; left: 50%; top: 21%; transform: translateX(-50%); zoom: var(--text-size, 1); width: min(620px, 84vw); opacity: 0; transition: opacity .8s; pointer-events: none; text-align: center; text-wrap: balance; color: #fbeedb; font: italic 500 23px/1.35 var(--text, Georgia, serif); text-shadow: 0 1px 3px #000, 0 2px 14px #000c; }
#event-way { position: fixed; left: 0; top: 0; opacity: 0; transition: opacity .4s; pointer-events: none; text-align: center; color: #f6e6d0; font: 500 calc(15px * var(--text-size, 1))/1.2 var(--text, Georgia, serif); text-shadow: 0 1px 3px #000, 0 0 6px #000; }
#event-way svg { display: block; width: 26px; height: 26px; margin: 0 auto 2px; filter: drop-shadow(0 1px 3px #000c); }
`;
const EDGE = 58, SAY = 5.5; // pixels between the way mark and the edge of the picture, and seconds a line stays
const P = new THREE.Vector3();

/** What the player sees of a world event: a line when something happens, its name and progress while they are there, and a mark at the edge of the picture that points the way while they are not. */
export class Notice {
  private box = document.createElement('div'); private line = document.createElement('div'); private way = document.createElement('div');
  private left = 0;
  private shown = '';

  constructor(private camera: THREE.Camera) {
    const css = document.createElement('style');
    css.textContent = CSS;
    this.box.id = 'event'; this.line.id = 'event-line'; this.way.id = 'event-way';
    this.box.innerHTML = '<b></b><i></i><small></small>';
    this.way.innerHTML = '<svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="M0-10 8 6 0 2-8 6Z" fill="#f0c878" stroke="#1a1119" stroke-width="1.5" stroke-linejoin="round"/></svg><span></span>';
    this.line.setAttribute('role', 'status');
    document.head.append(css);
    const veil = document.querySelector('#veil');
    for (const e of [this.box, this.line, this.way]) { e.setAttribute('data-event', ''); if (veil) veil.before(e); else document.body.append(e); }
  }

  say(text: string) { this.line.textContent = text; this.line.style.opacity = '1'; this.left = SAY; }

  /** `now` is the event going on, or null. `away`: metres from the hero to its rim, 0 inside it. */
  update(dt: number, now: { title: string; state?: string; progress: number; at: THREE.Vector3 } | null, away: number) {
    if (this.left > 0 && (this.left -= dt) <= 0) this.line.style.opacity = '0';
    const here = now && away < 8;
    this.box.style.opacity = here ? '1' : '0';
    if (here) {
      const words = `${now.title}|${now.state ?? ''}`;
      if (words !== this.shown) { this.shown = words; this.box.children[0].textContent = now.title; this.box.children[2].textContent = now.state ?? ''; }
      (this.box.children[1] as HTMLElement).style.setProperty('--k', now.progress.toFixed(3));
    }
    this.point(now && !here ? now.at : null, away);
  }

  private point(at: THREE.Vector3 | null, away: number) {
    const { way, camera } = this;
    if (at) {
      const w = innerWidth, h = innerHeight;
      P.copy(at).applyMatrix4(camera.matrixWorldInverse);
      const behind = P.z > -1;
      if (behind) P.z = -1;
      P.applyMatrix4(camera.projectionMatrix);
      const x = P.x * w / 2, y = (behind ? -Math.abs(P.y) - 9 : P.y) * h / 2, k = Math.min(1, (w / 2 - EDGE) / Math.max(1, Math.abs(x)), (h / 2 - EDGE) / Math.max(1, Math.abs(y)));
      if (k < 1) {
        way.style.transform = `translate(${(w / 2 + x * k).toFixed(1)}px, ${(h / 2 - y * k).toFixed(1)}px) translate(-50%, -50%)`;
        (way.firstElementChild as SVGElement).style.transform = `rotate(${Math.atan2(x, y).toFixed(3)}rad)`;
        way.lastElementChild!.textContent = `${Math.max(5, Math.round(away / 5) * 5)} m`;
        way.style.opacity = '0.9';
        return;
      }
    }
    way.style.opacity = '0';
  }

  clear() { this.left = 0; for (const e of [this.box, this.line, this.way]) e.style.opacity = '0'; }
}
