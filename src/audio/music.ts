import { loudness, onSetting, settings } from '../game/settings';

/** The score: two pieces that take turns with a stretch of quiet between them. M turns it off and on. */
const PIECES = ['amber_road', 'above_the_mist'];
const FADE = 1.2; // the files are mastered quietly (-20 LUFS) to leave room for combat sounds
const REST: [number, number] = [14, 30]; // seconds of quiet between pieces
const KEY = 'fun.music';

const remembered = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };

export class Music {
  on = remembered();
  private ctx: AudioContext | null = null;
  private gain!: GainNode;
  private next = 0;
  private started = false;
  private failures = 0;
  private pausing = 0;
  private note = document.createElement('div');
  private noteTimer = 0;

  constructor() {
    this.note.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);color:#f3dfc6;opacity:0;font:500 16px/1.4 Alegreya,Georgia,serif;text-shadow:0 1px 4px #000a;transition:opacity .4s;pointer-events:none';
    this.note.setAttribute('role', 'status');
    document.body.append(this.note);
    // listens before wake() does, so that M as the very first key means "play", not "stop what has not started"
    addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.toggle(); });
    // browsers keep sound off until the player does something
    for (const e of ['pointerup', 'keydown', 'touchend'] as const) addEventListener(e, () => this.wake());
    onSetting('music', (v) => { if (this.ctx && this.on && !this.pausing) this.fade(loudness(v)); });
    document.addEventListener('visibilitychange', () => (document.hidden ? this.pause() : this.wake()));
  }

  toggle() {
    this.on = !this.on || !this.ctx;
    try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { /* private window: lasts for this visit */ }
    this.note.textContent = this.on ? 'Music on' : 'Music off';
    this.note.style.opacity = '0.8';
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { this.note.style.opacity = '0'; }, 1300);
    if (this.on) this.wake(); else this.pause();
  }

  private wake() {
    if (!this.on || document.hidden) return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'playback' });
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.ctx.destination);
    }
    const fresh = this.ctx.state !== 'running' || this.pausing;
    clearTimeout(this.pausing);
    this.pausing = 0;
    if (!fresh && this.started) return;
    void this.ctx.resume().then(() => { if (this.on && !document.hidden) this.fade(loudness(settings.music)); }).catch(() => {});
    if (!this.started && this.failures < 3) { this.started = true; void this.play(); }
  }

  /** Fades out, then freezes the clock, so the piece carries on from the same place. */
  private pause() {
    if (!this.ctx || this.pausing) return;
    this.fade(0);
    this.pausing = window.setTimeout(() => { this.pausing = 0; void this.ctx!.suspend(); }, FADE * 1000);
  }

  private fade(to: number) {
    const g = this.gain.gain, t = this.ctx!.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, FADE / 4);
  }

  /** Fetches and decodes one piece at a time: decoded audio is large, so only the current one is kept. */
  private async play(rest = 0) {
    const ctx = this.ctx!;
    try {
      const reply = await fetch(`${import.meta.env.BASE_URL}music/${PIECES[this.next]}.mp3`);
      if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
      const src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(await reply.arrayBuffer());
      src.connect(this.gain);
      src.onended = () => { src.disconnect(); src.buffer = null; void this.play(REST[0] + Math.random() * (REST[1] - REST[0])); };
      src.start(ctx.currentTime + rest);
      this.failures = 0;
      this.next = (this.next + 1) % PIECES.length;
    } catch (e) {
      console.warn('Music could not load', e); // the game is fine without it; the next key press or click tries again
      this.started = false;
      this.failures++;
    }
  }
}
