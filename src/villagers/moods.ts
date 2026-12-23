/** Everything in a face that moves. Lengths are in eye sizes, angles in radians. */
export interface Face {
  /** How far the upper lids are open (1 as usual), how far the lower ones stay down (1), and how much the lids slope down outwards. */
  lid: number; low: number; droop: number;
  /** Brows up, and how much their inner ends lift: worry above 0, anger below. */
  brow: number; tilt: number;
  /** Corners of the mouth, -1 to 1, and the jaw, 0 shut to 1. */
  smile: number; jaw: number;
  /** Ears back (left, right), their upper halves, and how far they fall sideways. */
  ears: [number, number]; tips: [number, number]; splay: number;
  /** Where the eyes look within the head: sideways, down. */
  look: [number, number];
  winkL: number; winkR: number;
}
export type Mood = 'plain' | 'warm' | 'glad' | 'sad' | 'worried' | 'surprised' | 'listening';
/** The part of a face, and of how someone stands, that a mood decides. */
export interface Feeling { lid: number; low: number; droop: number; brow: number; tilt: number; smile: number; jaw: number; ear: number; splay: number; slouch: number; nod: number; wag: number;
  /** How far ears that usually hang are lifted, 0 to 1. */
  perk: number }

export const MOODS: Record<Mood, Feeling> = {
  plain: { lid: 0.76, low: 0.74, droop: 0, brow: 0.06, tilt: 0, smile: -0.05, jaw: 0, ear: 0, splay: 0, slouch: 0, nod: 0, wag: 0.3, perk: 0 },
  /** At peace, and pleased with the company. */
  warm: { lid: 0.76, low: 0.52, droop: 0.02, brow: 0.14, tilt: 0.05, smile: 0.36, jaw: 0, ear: 0, splay: 0, slouch: -0.02, nod: -0.02, wag: 0.5, perk: 0 },
  glad: { lid: 0.84, low: 0.20, droop: -0.04, brow: 0.30, tilt: 0.06, smile: 0.7, jaw: 0.16, ear: -0.06, splay: -0.04, slouch: -0.05, nod: -0.04, wag: 1, perk: 0 },
  sad: { lid: 0.52, low: 0.76, droop: 0.22, brow: 0.05, tilt: 0.42, smile: -1.0, jaw: 0, ear: 0.50, splay: 0.34, slouch: 0.17, nod: 0.05, wag: 0, perk: 0 },
  worried: { lid: 0.92, low: 0.86, droop: 0.12, brow: 0.34, tilt: 0.38, smile: -0.75, jaw: 0.04, ear: 0.28, splay: 0.16, slouch: 0.07, nod: 0.02, wag: 0.1, perk: 0 },
  surprised: { lid: 1.22, low: 1.0, droop: 0, brow: 0.72, tilt: 0.10, smile: -0.35, jaw: 0.42, ear: -0.16, splay: -0.05, slouch: -0.08, nod: -0.07, wag: 0, perk: 0 },
  /** Keeps quite still for a sound far off: the face hopes and fears at once, and nothing moves but the brows. */
  listening: { lid: 0.94, low: 0.80, droop: 0.06, brow: 0.44, tilt: 0.34, smile: -0.35, jaw: 0.06, ear: -0.14, splay: -0.05, slouch: -0.02, nod: -0.04, wag: 0, perk: 1 },
};

export const blank = (): Face => ({ lid: 1, low: 1, droop: 0, brow: 0, tilt: 0, smile: 0, jaw: 0, ears: [0, 0], tips: [0, 0], splay: 0, look: [0, 0], winkL: 0, winkR: 0 });
