/** Hit points for anything that can be hurt. The interface reads it; combat calls `hit` and `heal`. */
export class Health {
  current: number;

  constructor(public max: number) { this.current = max; }

  get ratio() { return this.max > 0 ? this.current / this.max : 0; }
  get dead() { return this.current <= 0; }

  /** Removes health and returns how much was really lost. */
  hit(amount: number) { return -this.shift(-Math.max(0, amount)); }
  /** Restores health and returns how much was really gained. */
  heal(amount: number) { return this.shift(Math.max(0, amount)); }

  private shift(by: number) {
    const before = this.current;
    this.current = Math.min(this.max, Math.max(0, before + by));
    return this.current - before;
  }
}
