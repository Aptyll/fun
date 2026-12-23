/** Hit points for anything that can be hurt. The interface reads it; combat calls `hit` and `heal`. */
export class Health {
  current: number;

  /** Told how much of a healing found no room. */
  spill?: (amount: number) => void;

  constructor(public max: number) { this.current = max; }

  get ratio() { return this.max > 0 ? this.current / this.max : 0; }
  get dead() { return this.current <= 0; }

  /** Removes health and returns how much was really lost. */
  hit(amount: number) { return -this.shift(-Math.max(0, amount)); }
  /** Restores health and returns how much was really gained. */
  heal(amount: number) {
    const got = this.shift(Math.max(0, amount));
    if (this.spill && amount > got) this.spill(amount - got);
    return got;
  }

  /** Changes the maximum and keeps the same share of it filled. */
  resize(max: number) { const r = this.ratio; this.max = Math.max(1, max); this.current = r * this.max; }

  private raised = 1;
  /** Makes an enemy tougher for a party: `by` 1.25 is a quarter more than against the player alone, however often it is asked. */
  raise(by: number) { this.resize(this.worth * by); this.raised = by; }
  /** The maximum against the player alone. What an enemy brings goes by this, so a party changes neither experience nor loot. */
  get worth() { return this.max / this.raised; }

  private shift(by: number) {
    const before = this.current;
    this.current = Math.min(this.max, Math.max(0, before + by));
    return this.current - before;
  }
}
