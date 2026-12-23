import { any } from '../game/save';
import { NAME } from '../game/name';
import type { Input } from '../input/input';
import { credits } from './credits';
import { heroes, several } from './heroes';
import { newGame } from './newgame';
import { settingsScreen } from './options';
import { close, open } from './screens';

/** Where the title camera looks, and where the hero stands in the picture. */
const SCENE = { hero: { x: 2.7, z: -1.6, heading: 1.95 }, x: 8.3, z: -3.2, y: 2, zoom: 0.96, pitch: 26 };
const TALL = { x: 5.2, z: -3, y: 4.2, zoom: 1.2, pitch: 24 }; // a narrow window: the name goes in the mist above the ledge
const GLIDE = 2.6; // seconds from the title view to the game view

export interface View { x: number; y: number; z: number; zoom: number; pitch: number }

/** The first thing a player sees: the living world, the name, and one way in. */
export class Title {
  static readonly hero = SCENE.hero;
  private root = document.createElement('section');
  private left = 1; // 1 on the title, falling to 0 as the camera reaches the hero
  private going = false;
  private view: View = { ...SCENE };

  constructor(private begin: () => void, input: Input) {
    this.root.dataset.screen = 'title';
    this.root.innerHTML = `
      <h1>${NAME}</h1>
      <div class="ui-list">
        <button class="ui-item" autofocus>${any() ? 'Continue' : 'Begin'}</button>
        <button class="ui-item" data-heroes>Heroes</button>
        <button class="ui-item">New game</button>
        <button class="ui-item">Settings</button>
        <button class="ui-item">Credits</button>
      </div>`;
    const [go, who, over, options, thanks] = this.root.querySelectorAll('button');
    const fresh = several() && !any(); // a first game starts with the choice
    go.onclick = () => { if (fresh) heroes(() => this.leave()); else this.leave(); };
    who.onclick = () => heroes(() => this.leave());
    if (fresh || !several()) who.remove();
    if (any()) over.onclick = newGame; else over.remove();
    options.onclick = () => settingsScreen(input);
    thanks.onclick = () => credits();
    this.root.style.setProperty('--longest', `${Math.max(3, ...NAME.split(' ').map((w) => w.length))}`); // so any name fits
    document.documentElement.dataset.title = '';
    open(this.root, { pauses: false, back: null });
  }

  /** Goes into the game. */
  leave() {
    if (this.going) return;
    this.going = true;
    this.root.classList.add('leaving');
    delete document.documentElement.dataset.title;
    this.begin();
    close(this.root);
    this.root.hidden = false; // it fades while the player already has control
    this.root.inert = true;
    setTimeout(() => this.root.remove(), 900);
  }

  /** How much of the title view is still in the picture, from 1 to 0. */
  get share() { const k = this.left; return k * k * k * (k * (6 * k - 15) + 10); }

  update(dt: number, t: number): View {
    if (this.going) this.left = Math.max(0, this.left - dt / GLIDE);
    // the frame keeps its subject whatever the window's shape, and breathes a little
    const tall = Math.min(1, Math.max(0, (1.35 - innerWidth / innerHeight) / 0.6)), mix = (a: number, b: number) => a + (b - a) * tall, v = this.view;
    v.x = mix(SCENE.x, TALL.x) + Math.sin(t * 0.11) * 0.55;
    v.y = mix(SCENE.y, TALL.y);
    v.z = mix(SCENE.z, TALL.z);
    v.zoom = mix(SCENE.zoom, TALL.zoom) + Math.sin(t * 0.083 + 1) * 0.02;
    v.pitch = (mix(SCENE.pitch, TALL.pitch) + Math.sin(t * 0.07) * 0.8) * Math.PI / 180;
    return v;
  }
}
