import '../ui/theme';
import css from './party.css?inline'; // as text, because a strict host allows no style files
import { hudScale, onHudScale } from '../ui/scale';
import type { Member, Party } from './party';

/** One frame, in pixels at full size: how tall with its gap, where the ring is, and how far the mouse may be from its middle. The same numbers are in party.css. */
const L = { each: 130, ring: [56, 42, 44] } as const;
const FAR = 30; // metres at which a member counts as away
export const face = (m: Member) => `${import.meta.env.BASE_URL}hud/face-${m.face ?? m.classId}.webp`;

interface Frame { who: Member; root: HTMLElement; bars: HTMLElement[]; level: HTMLElement; name: HTMLElement; shown: number; trail: number; wait: number; last: number; drawn: string; said: string; state: string }

/** The party down the left side: face, level, health and name of everyone, and nothing at all while the player is alone. */
export class Frames {
  private root = document.createElement('div');
  private frames: Frame[] = [];
  private size = 1;
  private mouse = { x: -1, y: -1, since: 0 };
  private over = -1;

  constructor(private party: Party, private leader: { pos: { x: number; z: number } }, before: Element) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.root.id = 'party';
    this.root.setAttribute('role', 'list');
    this.root.setAttribute('aria-label', 'Party');
    before.before(this.root);
    party.watch((c) => { if (c === 'members') this.fill(); });
    onHudScale(() => { this.size = Math.min(hudScale(), (innerHeight * 0.55 - innerHeight * 0.07) / (L.each * 3)); this.root.style.transform = `scale(${this.size})`; }); // three of them end above the chat, however large the text
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY, since: performance.now() }; }, { passive: true });
  }

  private fill() {
    const { members } = this.party;
    for (const f of this.frames) if (!members.includes(f.who)) f.root.remove();
    this.frames = members.map((who) => this.frames.find((f) => f.who === who) ?? this.make(who));
    this.root.append(...this.frames.map((f) => f.root).filter((r) => !r.isConnected));
    this.over = -1;
  }

  private make(who: Member): Frame {
    const root = document.createElement('div');
    root.className = 'member';
    root.setAttribute('role', 'listitem');
    root.innerHTML = `<img class="face" alt="" src="${face(who)}"><img class="frame" alt="" src="${import.meta.env.BASE_URL}hud/member.webp"><div class="bar"><i></i><i></i></div><div class="level"></div><div class="name"></div><button class="off" tabindex="-1">×<span></span></button>`;
    const part = (c: string) => root.querySelector<HTMLElement>(c)!, off = part('.off');
    off.setAttribute('aria-label', `Remove ${who.name} from the party`);
    part('.off span').textContent = `Remove ${who.name}`;
    off.addEventListener('pointerdown', (e) => e.stopPropagation());
    off.onclick = () => { off.blur(); this.party.dismiss(who); };
    const r = who.health / who.maxHealth;
    return { who, root, bars: [...root.querySelectorAll<HTMLElement>('i')], level: part('.level'), name: part('.name'), shown: r, trail: r, wait: 0, last: who.health, drawn: '', said: '', state: '' };
  }

  /** Writes to the page only where something changed. */
  update(dt: number) {
    if (!this.frames.length) return;
    const { helping } = this.party, { pos } = this.leader;
    for (const f of this.frames) {
      const { who } = f, r = who.down ? 0 : Math.min(1, who.health / who.maxHealth), help = helping?.who === who ? helping.done : 0;
      if (who.health < f.last) f.wait = 0.45; // what a blow cost stays pale for a moment, as it does for the player
      f.last = who.health;
      f.shown = Math.abs(f.shown - r) < 0.002 ? r : f.shown + (r - f.shown) * (1 - Math.exp(-(r < f.shown ? 26 : 7) * dt));
      if ((f.wait -= dt) <= 0) f.trail -= dt * (0.12 + (f.trail - f.shown) * 3.2);
      f.trail = Math.max(f.shown, f.trail);
      const bars = who.down ? `0 ${help.toFixed(2)}` : `${f.trail.toFixed(3)} ${f.shown.toFixed(3)}`;
      if (bars !== f.drawn) { f.drawn = bars; bars.split(' ').forEach((v, i) => { f.bars[i].style.transform = `scaleX(${v})`; }); }
      const said = `${who.level} ${who.down ? (help ? 'Helping up…' : `Help ${who.name} up`) : who.name}`;
      if (said !== f.said) { f.said = said; f.level.textContent = `${who.level}`; f.name.textContent = said.slice(said.indexOf(' ') + 1); }
      const state = who.down ? 'down' : Math.hypot(who.pos.x - pos.x, who.pos.z - pos.z) > FAR ? 'away' : '';
      if (state !== f.state) { f.state = state; f.root.classList.toggle('down', state === 'down'); f.root.classList.toggle('away', state === 'away'); }
    }
    this.point();
  }

  /** The frames let every click through to the world, so they look for the mouse themselves. Resting on one shows its button; a blow on its way past does not. */
  private point() {
    const { mouse, size } = this, x = (mouse.x - this.root.offsetLeft) / size - L.ring[0], y = (mouse.y - this.root.offsetTop) / size, i = Math.floor(y / L.each);
    const on = i >= 0 && i < this.frames.length && Math.hypot(x, y - i * L.each - L.ring[1]) < L.ring[2] + (this.over === i ? 14 : 0), over = on ? (this.over === i || performance.now() - mouse.since > 350 ? i : -1) : -1;
    if (over === this.over) return;
    this.over = over;
    this.frames.forEach((f, k) => f.root.classList.toggle('rests', k === over));
  }
}
