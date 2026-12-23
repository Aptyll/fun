import { settings } from '../game/settings';
import type { Input } from '../input/input';

// One control at a time, when the player needs it and has not used it yet. Someone who knows the controls sees almost nothing.

type Lesson = 'walk' | 'attack' | 'dodge';
type Way = 'keys' | 'desktop' | 'gamepad'; // `desktop` walks with the mouse; the name is the one saves already hold
const TEXT: Record<Way, Record<Lesson, string>> = {
  keys: { walk: '<button-hint for="move"></button-hint> to walk', attack: '<button-hint for="walkTo"></button-hint> to attack', dodge: '<button-hint for="dodge"></button-hint> to dodge' },
  desktop: { walk: '<button-hint for="walkTo"></button-hint> or <button-hint for="move"></button-hint> to walk', attack: '<button-hint for="walkTo"></button-hint> an enemy to attack', dodge: '<button-hint for="dodge"></button-hint> to dodge' },
  gamepad: { walk: '<button-hint for="move"></button-hint> to walk', attack: '<button-hint for="attack"></button-hint> to attack', dodge: '<button-hint for="dodge"></button-hint> to dodge' },
};
const KEY = 'fun.learned', WAIT = 2, STAY = 4, SAID = 9; // seconds: before the first line, a line's shortest stay, and how long other news stays

/** The quiet line above the health bar. */
export class HelpLine {
  private view = document.querySelector<HTMLElement>('#hint')!;
  private learned = new Set<string>(); // per way to play: knowing the keys says nothing about a controller
  private now: string | null = null;
  private left = 0;  // seconds the line stays at least
  private walked = 0;
  private wait = WAIT;

  constructor(private input: Input) {
    try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) this.learned.add(id); } catch { /* private window or damaged: teach again */ }
  }

  private get way(): Way { return this.input.device === 'desktop' && settings.moveWith === 'keyboard' ? 'keys' : this.input.device; }

  /** The player did it, so it need not be said again. */
  did(what: Lesson) {
    const id = `${this.way}.${what}`;
    if (this.learned.has(id)) return;
    this.learned.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...this.learned])); } catch { /* lasts for this visit */ }
  }

  /** Shows something else for a moment, ahead of the lessons. */
  say(html: string) { this.show('news', html, SAID); }
  /** Takes back what `say` put there. */
  hush() { if (this.now === 'news') this.hide(); }

  private told = false; // the attack line had its full time, so a dodge may be taught even if no blow was struck

  /** Once a frame while the player has control. `hunted`: an enemy is after the hero. `danger`: a blow is announced close by. */
  update(dt: number, hunted: boolean, danger: boolean) {
    const { input, learned, way: device } = this, knows = (l: Lesson) => learned.has(`${device}.${l}`);
    if (input.move.lengthSq() > 0 && (this.walked += dt) > 0.6) this.did('walk');
    this.wait -= dt; this.left -= dt;
    if (this.now === 'news') { if (this.left <= 0) this.hide(); return; }
    const attacking = this.now === `${device}.attack`;
    if (attacking && this.left <= 0) this.told = true;
    // attacking comes first: enemies strike as soon as they wake, and a dodge can be taught at the next warning.
    // A warning lasts a second, so its line stays long enough to read
    const want: Lesson | null = danger && !knows('dodge') && (!hunted || knows('attack') || this.told) ? 'dodge' : hunted && !knows('attack') ? 'attack' : !hunted && this.wait <= 0 && !knows('walk') ? 'walk' : null;
    if (want && this.now !== `${device}.${want}` && (this.left <= 0 || (want === 'dodge' && !attacking))) this.show(`${device}.${want}`, TEXT[device][want], STAY);
    else if (this.now && (learned.has(this.now) || !this.now.startsWith(device) || (!want && this.left <= 0))) this.hide();
  }

  private show(id: string, html: string, seconds: number) {
    this.now = id; this.left = seconds;
    this.view.innerHTML = html;
    this.view.style.opacity = '1';
  }

  private hide() { this.now = null; this.left = 0; this.view.style.opacity = '0'; }
}
