import type { Balance } from '../game/balance';
import type { Health } from '../game/health';
import { addStyle } from './dom';

const CSS = `
#boss { position: fixed; left: 50%; top: 30px; width: min(440px, 62vw); transform: translateX(-50%); opacity: 0; transition: opacity .8s; pointer-events: none; text-align: center; color: #f6e6d0; font: 500 17px/1.3 Alegreya, Georgia, serif; letter-spacing: .08em; text-shadow: 0 1px 6px #000c; }
#boss .bar { position: relative; height: 9px; margin-top: 7px; background: #1a1119; padding: 1.5px; clip-path: polygon(0 50%, 5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%); }
#boss .in { position: relative; height: 100%; background: #2a161f; overflow: hidden; clip-path: inherit; }
#boss i { position: absolute; inset: 0; transform-origin: left; background: #ffd9e6; }
#boss i + i { background: linear-gradient(#ff8ab8, #f0307e 45%, #a01050); }
#boss .steady { position: relative; height: 7px; width: calc(100% - 20px); margin: 2px auto 0; background: #1a1119; overflow: hidden; clip-path: polygon(0 0, 100% 0, calc(100% - 4px) 100%, 4px 100%); }
#boss .steady u { position: absolute; inset: 1.5px 0; transform-origin: left; background: linear-gradient(90deg, #b9771f, #ffc85a); transform: scaleX(0); }
#boss .steady.near u { background: linear-gradient(90deg, #e09a2c, #ffe7a6); }
#boss .steady.open u { background: linear-gradient(#fff0c2, #ffcf5e); }
#boss b { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #1a1119; }
#says { position: fixed; left: 50%; top: 84px; /* under the bar: lower down it would lie over warnings on the ground */ transform: translateX(-50%); max-width: 84vw; opacity: 0; transition: opacity .5s; pointer-events: none; text-align: center; color: #fbeedb; font: italic 500 21px/1.3 Alegreya, Georgia, serif; text-shadow: 0 1px 3px #000, 0 2px 12px #000c; }
`;

/** A boss's name and health, on screen only while the fight lasts, and the few words it speaks. */
export class BossBar {
  private root = document.createElement('div');
  private words = document.createElement('div');
  private fills: HTMLElement[];
  private steady: HTMLElement | null;
  private worn = 0;
  private trail = 1;
  private shown = 1;
  private open = false;
  private until = 0;

  constructor(name: string, private health: Health, parts: number[], private balance?: Balance) {
    const style = addStyle(CSS);
    this.root.id = 'boss'; this.words.id = 'says';
    this.words.setAttribute('role', 'status');
    this.root.innerHTML = `<div></div><div class="bar"><div class="in"><i></i><i></i>${parts.map((p) => `<b style="left:${p * 100}%"></b>`).join('')}</div></div>${balance ? '<div class="steady"><u></u></div>' : ''}`;
    this.root.firstElementChild!.textContent = name;
    this.root.setAttribute('role', 'meter');
    this.root.setAttribute('aria-label', name);
    this.root.setAttribute('aria-hidden', 'true');
    this.fills = [...this.root.querySelectorAll('i')];
    this.steady = this.root.querySelector('.steady');
    document.body.append(this.root, this.words);
    this.dispose = () => { style.remove(); this.root.remove(); this.words.remove(); };
  }
  dispose: () => void;

  show(on: boolean) { this.open = on; this.root.style.opacity = on ? '1' : '0'; this.root.setAttribute('aria-hidden', String(!on)); }

  say(text: string, t: number, seconds = 3.6) { this.words.textContent = text; this.words.style.opacity = '1'; this.until = t + seconds; }

  update(dt: number, t: number) {
    if (this.until && t > this.until) { this.until = 0; this.words.style.opacity = '0'; }
    if (this.balance && this.steady && this.open) { // the gold line fills with every blow. Full, the boss falls open, and the line runs out with the time that is left
      const { ratio, open } = this.balance;
      this.worn = open ? ratio : ratio + (this.worn - ratio) * Math.exp(-18 * dt);
      (this.steady.firstElementChild as HTMLElement).style.transform = `scaleX(${this.worn.toFixed(4)})`;
      this.steady.classList.toggle('open', open); this.steady.classList.toggle('near', !open && ratio > 0.75);
    }
    if (!this.open && this.shown === this.health.ratio) return;
    const r = this.health.ratio;
    this.shown = r;
    this.trail = r > this.trail ? r : Math.max(r, this.trail - dt * (0.03 + (this.trail - r) * 1.6));
    this.fills[0].style.transform = `scaleX(${this.trail.toFixed(4)})`;
    this.fills[1].style.transform = `scaleX(${r.toFixed(4)})`;
    this.root.setAttribute('aria-valuenow', String(Math.round(r * 100)));
  }
}
