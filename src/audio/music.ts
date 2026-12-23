import { mixer } from './mixer';

/** The score: two pieces that take turns with a stretch of quiet between them. Volume, mute and pausing belong to the mixer. */
const PIECES = ['amber_road', 'above_the_mist'];
const VOLUME = 0.7; // the files are mastered quietly (-20 LUFS) to leave room for combat sounds
const REST: [number, number] = [14, 30]; // seconds of quiet between pieces
const RETRY = 20; // seconds before another go when a piece will not load

export class Music {
  private gain!: GainNode;
  private next = 0;
  private failures = 0;

  constructor() {
    mixer.onReady((ctx) => {
      this.gain = new GainNode(ctx, { gain: VOLUME });
      this.gain.connect(mixer.out('music'));
      void this.play(ctx);
    });
  }

  /** Fetches and decodes one piece at a time: decoded audio is large, so only the current one is kept. */
  private async play(ctx: AudioContext, rest = 0) {
    try {
      const reply = await fetch(`${import.meta.env.BASE_URL}music/${PIECES[this.next]}.mp3`);
      if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
      const src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(await reply.arrayBuffer());
      src.connect(this.gain);
      src.onended = () => { src.disconnect(); src.buffer = null; void this.play(ctx, REST[0] + Math.random() * (REST[1] - REST[0])); };
      src.start(ctx.currentTime + rest);
      this.failures = 0;
      this.next = (this.next + 1) % PIECES.length;
    } catch (e) {
      console.warn('Music could not load', e); // the game is fine without it
      if (++this.failures < 3) setTimeout(() => void this.play(ctx), RETRY * 1000);
    }
  }
}
