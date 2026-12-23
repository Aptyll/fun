import { sounds } from '../audio/sounds';
import { CLASSES } from '../classes/classes';
import type { Input } from '../input/input';
import '../input/hints'; // <button-hint> shows the player's key, or the controller's button
import '../ui/frame';
import { face } from './frames';
import type { Party } from './party';

/** The card of someone who asks to come along. Nothing stops for it; left alone it goes by itself, and so does the one who asked. */
export class AskCard {
  private root = document.createElement('div');
  private time!: HTMLElement;
  private total = 1; private drawn = '';
  private free = false; // whether the talk button had nothing else to do before this press, which may just have ended a talk

  /** `taken`: the talk button already has something to do here, so on a controller it does not also say yes. */
  constructor(private party: Party, private input: Input, private taken: () => boolean, before: Element) {
    this.root.id = 'asks';
    this.root.setAttribute('role', 'status');
    before.before(this.root);
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    party.watch(() => this.show());
    input.on('welcome', () => this.say(true));
    input.on('decline', () => this.say(false));
    input.on('interact', () => { if (input.device === 'gamepad' && this.free) this.say(true); });
    input.onDevice(() => { if (party.asking) this.draw(); });
  }

  private say(yes: boolean) {
    if (!this.party.asking || this.input.paused) return;
    sounds.play(yes ? 'ui.select' : 'ui.close');
    this.party.answer(yes);
  }

  private show() {
    const { asking } = this.party, on = !!asking;
    if (on === this.root.classList.contains('on')) return;
    if (asking) this.root.classList.add('ui-frame'); // only now, so that its picture is no part of the first download
    if (asking) { this.total = asking.left; this.draw(); sounds.play('ui.open'); }
    this.root.classList.toggle('on', on);
  }

  private draw() {
    const { who } = this.party.asking!, pad = this.input.device === 'gamepad';
    this.root.innerHTML = `<img alt="" src="${face(who)}"><b></b><span class="about"></span><p>would like to join your party.</p>
      <div class="row"><button tabindex="-1">Welcome<kbd><button-hint for="${pad ? 'interact' : 'welcome'}"></button-hint></kbd></button><button tabindex="-1">Not now${pad ? '' : '<kbd><button-hint for="decline"></button-hint></kbd>'}</button></div><div class="time"></div>`;
    this.root.querySelector('b')!.textContent = who.name;
    this.root.querySelector('.about')!.textContent = `Level ${who.level} ${CLASSES[who.classId].name}`;
    this.root.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { b.blur(); this.say(!i); }; });
    this.time = this.root.querySelector('.time')!;
    this.drawn = '';
  }

  update() {
    this.free = !this.taken();
    const { asking } = this.party;
    if (!asking) return;
    const left = (asking.left / this.total).toFixed(2);
    if (left !== this.drawn) this.time.style.transform = `scaleX(${this.drawn = left})`;
  }
}
