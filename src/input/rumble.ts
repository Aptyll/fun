import type { Combat } from '../game/combat';
import type { Pad } from './pad';

const KEY = 'fun.vibration';

/** Gentle vibration for blows that matter. Silent where the browser or controller has none (Firefox, iPhone and iPad). */
export class Rumble {
  private wanted = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
  private until = 0;
  private force = 0;

  constructor(private pad: Pad, private inUse: () => boolean) {}

  /** The player's choice, remembered between visits. */
  get on() { return this.wanted; }
  set on(v: boolean) {
    this.wanted = v;
    try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* private window: lasts for this visit */ }
    if (v) this.play(0.3, 0.3, 120);
  }

  /** `heavy` drives the slow, deep motor and `light` the fast one, both 0 to 1. A weaker shake never cuts a stronger one short. */
  play(heavy: number, light: number, ms: number) {
    const now = performance.now(), force = heavy + light * 0.5, motor = this.pad.current?.vibrationActuator;
    if (!this.wanted || !motor?.playEffect || !this.inUse() || (now < this.until && force < this.force)) return;
    this.until = now + ms; this.force = force;
    // rejects when the page is hidden or the controller has no motors
    motor.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: heavy, weakMagnitude: light }).catch(() => {});
  }

  listen(fight: Combat) {
    fight.on('hit', (h) => {
      if (h.echo) return;
      if (h.target.side === 'hero') this.play(h.fatal ? 0.8 : h.power > 1.4 ? 0.6 : 0.4, 0.35, h.fatal ? 380 : 170);
      else if (h.from?.side === 'hero') this.play(h.power > 1.4 ? 0.4 : h.fatal ? 0.25 : 0.08, h.power > 1.4 ? 0.35 : 0.28, h.power > 1.4 ? 120 : 65);
    });
    fight.on('swing', (s) => { if (s.move === 'slam' || s.move === 'leap') this.play(0.3, 0.2, 110); }); // the blade meets the ground even when it meets nobody
  }
}
