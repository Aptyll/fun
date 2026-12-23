import '../ui/theme';

const CSS = `
#stage { position: fixed; inset: 0; z-index: 10; pointer-events: none; color: var(--ink); overflow: hidden; }
#stage[hidden] { display: none; }
#stage .bar { position: absolute; left: 0; right: 0; height: 9.5vh; background: #08060b; transition: transform 1.3s cubic-bezier(.3,0,.2,1); }
#stage .bar:first-child { top: 0; transform: translateY(-101%); }
#stage .bar + .bar { bottom: 0; transform: translateY(101%); }
#stage.open .bar { transform: none; }
#stage .dark { position: absolute; inset: 0; background: #050407; opacity: 0; }
#stage .cut { transition: opacity .38s; }
#stage .slow { transition: opacity 1.2s; }
#stage p { position: absolute; left: 50%; bottom: 0; min-height: 9.5vh; display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translateX(-50%); margin: 0; width: calc(100vw - 440px); opacity: 0; transition: opacity 1.1s;
  font: 400 calc(clamp(18px, 3.2vh, 40px) * var(--text-size, 1))/1.25 var(--text); text-align: center; text-wrap: balance; text-shadow: 0 1px 3px #08060b, 0 0 22px #08060bdd, 0 0 44px #08060baa; } /* in the lower bar, clear of the picture and of the way to skip. Large text and a second line grow upwards */
#stage p.on { opacity: 1; }
#stage p.told { transition-duration: .35s; }
#stage p b { display: block; margin-bottom: .25em; color: #ffd68c; font-size: .74em; font-weight: 600; letter-spacing: .1em; }
#stage p b:empty { display: none; }
#stage h2 { position: absolute; left: 0; right: 0; bottom: calc(9.5vh + 5vh); margin: 0; opacity: 0; transition: opacity .5s; text-align: center; color: var(--ink);
  font: 500 calc(clamp(38px, 7.6vh, 92px) * min(var(--text-size, 1), 1.25))/1.1 var(--text); letter-spacing: .06em; text-shadow: 0 1px 4px #000, 0 2px 14px #000, 0 0 40px #000c; }
#stage h2.on { opacity: 1; }
#stage h2 small { display: block; margin-top: .3em; color: #ffd68c; font-size: .4em; letter-spacing: .08em; }
#stage button { position: absolute; right: 26px; bottom: 0; height: 9.5vh; min-height: 40px; padding: 0 12px; border: 0; background: none; color: var(--ink-soft); font: 500 calc(17px * var(--text-size, 1))/1 var(--text); opacity: 0; transition: opacity .3s; cursor: pointer; }
#stage button.on { opacity: 1; pointer-events: auto; }
#stage button:hover { color: var(--gold); }
/* Whatever else the game has to say waits behind a scene, also what is added later: only the picture, the scene itself and full screens stay. */
[data-scene] body > :not(canvas, audio, #stage, #veil, #fallen, #mist, #fps, [data-screen]) { opacity: 0 !important; pointer-events: none !important; transition: opacity .5s; }
[data-scene] #newability, [data-aftermath] #newability { opacity: 0 !important; animation: none !important; } /* it arrives anew once the scene is over and what it showed has been looked at */
`;
const AFTERMATH = 9000; // ms after a scene that belong to what it left behind, before news of the hero's own
const ASK = 4000; // ms the way to skip stays on screen

/** What a scene puts in front of the picture: the wide frame, the lines, black, and the way to skip. */
export class Curtain {
  private root = document.createElement('div');
  private words: HTMLElement; private night: HTMLElement; private title: HTMLElement; private skip: HTMLButtonElement;
  private text = ''; private depth = 0;
  private timer = 0; private rest = 0;
  asking = false;

  constructor(skip: () => void) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.root.id = 'stage';
    this.root.hidden = true;
    this.root.innerHTML = '<div class="bar"></div><div class="bar"></div><div class="dark"></div><h2><span></span><small></small></h2><p role="status"><b></b><span></span></p><button tabindex="-1">Press again to skip</button>';
    this.night = this.root.querySelector('.dark')!; this.words = this.root.querySelector('p')!; this.title = this.root.querySelector('h2')!; this.skip = this.root.querySelector('button')!;
    this.skip.onclick = skip;
    document.body.append(this.root);
  }

  raise() {
    clearTimeout(this.timer);
    this.root.hidden = false;
    this.night.classList.remove('cut');
    this.words.classList.remove('on');
    this.text = '';
    document.documentElement.dataset.scene = '';
    clearTimeout(this.rest);
    void this.root.offsetWidth; // so the bars slide in
    this.root.classList.add('open');
  }

  /** `who` is written above the words, for lines that somebody says. */
  show(text: string, who: string, dark: number, over: boolean) {
    if (text !== this.text) {
      this.text = text;
      if (text) { this.words.firstElementChild!.textContent = who; this.words.lastElementChild!.textContent = text; this.words.classList.toggle('told', who !== ''); }
      this.words.classList.toggle('on', text !== '');
    }
    if (dark !== this.depth && !this.night.classList.contains('cut')) { this.depth = dark; this.night.style.opacity = dark.toFixed(3); }
    if (over && this.root.classList.contains('open')) this.root.classList.remove('open');
  }

  /** Writes a name large, or takes it away. */
  name(card: { name: string; under: string } | null) {
    if (card) { this.title.firstElementChild!.textContent = card.name; this.title.lastElementChild!.textContent = card.under; }
    this.title.classList.toggle('on', card !== null);
  }

  /** Says how to skip, for a few seconds. */
  ask() {
    this.asking = true;
    this.skip.classList.add('on');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hush(), ASK);
  }
  private hush() { this.asking = false; this.skip.classList.remove('on'); clearTimeout(this.timer); }

  /** Black at once, for a skip. */
  async blackout() {
    this.hush();
    this.words.classList.remove('on');
    this.name(null);
    this.night.classList.add('cut');
    this.night.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 420));
  }

  /** Black, slowly, before a scene that starts in the dark. */
  async fall() {
    this.raise();
    this.night.classList.add('slow');
    this.night.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 1300));
    this.night.classList.remove('slow');
    this.depth = 1;
  }

  /** Hands the picture back to the game. */
  drop() {
    this.hush();
    this.words.classList.remove('on');
    this.name(null);
    this.root.classList.remove('open');
    this.night.classList.add('cut');
    this.night.style.opacity = '0';
    this.depth = 0;
    delete document.documentElement.dataset.scene;
    document.documentElement.dataset.aftermath = '';
    this.rest = window.setTimeout(() => { delete document.documentElement.dataset.aftermath; }, AFTERMATH);
    this.timer = window.setTimeout(() => { this.root.hidden = true; }, 1400);
  }
}
