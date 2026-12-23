// The two small sums that everything moving in the game uses.

/** Moves `a` towards `b`, quickly at first and slower as it gets close, the same at every frame rate. A higher `k` is quicker. */
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** The same direction as an angle from -PI to PI, so the difference of two headings is always the short way round. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
