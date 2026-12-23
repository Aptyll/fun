import type { ClassId } from '../classes/who';

// Who the adventurers are. All of them are emberfolk, wanderers with a small flame like the hero. What they say is in src/social/lines.ts, under the same ids.

/** How someone tends to be, each from 0 to 1. Nobody is only one thing, so these tip choices and never settle them. */
export interface Temper {
  /** Likes to have others about: waves first, says yes to company. */ warm: number;
  /** Walks into a fight that is not theirs, and stays in it when it hurts. */ bold: number;
  /** Never still for long: short rests, quick feet. */ brisk: number;
  /** Leaves the road for a corner they have not seen. */ curious: number;
}

export interface Role {
  /** The name in lower case. Lines, saves and the party know them by it. */ id: string;
  name: string;
  classId: ClassId;
  temper: Temper;
  /** Levels above or below the hero where they feel at home. */ apart: number;
  /** Colour of hood, cape and coat, and a tint for the plates. Gold, portal blue and hostile pink stay out of it. */
  cloth: string; plate: string;
  /** The blade in their hand, by look. */ blade: string;
  /** A little taller or shorter than the hero. */ tall: number;
}

const emberblade = 'emberblade' as const;
const role = (name: string, temper: [warm: number, bold: number, brisk: number, curious: number], apart: number, cloth: string, plate: string, blade: string, tall = 1): Role =>
  ({ id: name.toLowerCase(), name, classId: emberblade, temper: { warm: temper[0], bold: temper[1], brisk: temper[2], curious: temper[3] }, apart, cloth, plate, blade, tall });

export const CAST: readonly Role[] = [
  role('Wren', [0.6, 0.6, 1.0, 0.5], 1, '#4f7a34', '#e8e2d2', 'longblade-magic', 0.95),
  role('Bram', [0.9, 0.7, 0.3, 0.3], 3, '#7a4a26', '#c9b79c', 'cleaver-common', 1.06),
  role('Juniper', [0.7, 0.4, 0.5, 1.0], 0, '#2f7468', '#e2ddd0', 'longblade-common', 0.98),
  role('Pip', [1.0, 0.3, 0.8, 0.8], -2, '#c39a34', '#d8cfbd', 'greatsword-common', 0.9),
  role('Alder', [0.6, 0.5, 0.1, 0.4], 5, '#cfc6b2', '#b9b2a6', 'greatsword-rare', 1.03),
  role('Clover', [1.0, 0.5, 0.6, 0.4], 0, '#7f9a3a', '#efe8d8', 'longblade-magic', 0.96),
  role('Hazel', [0.5, 0.9, 0.7, 0.4], 2, '#9a6a2c', '#d9c9ae', 'greatsword-magic', 1),
  role('Tobin', [0.6, 0.1, 0.3, 0.4], 0, '#5a6a80', '#c4c6cc', 'greatsword-common', 1),
  role('Rook', [0.4, 1.0, 0.8, 0.7], 2, '#34323c', '#a9a4ae', 'cleaver-rare', 1.03),
  role('Linnet', [0.8, 0.3, 0.4, 0.5], -1, '#8d84a8', '#ece8ee', 'longblade-common', 0.94),
  role('Fen', [0.5, 0.6, 0.4, 0.5], 1, '#5d6434', '#beb79c', 'cleaver-magic', 1),
  role('Marlow', [0.1, 0.7, 0.5, 0.8], 4, '#4a3a5c', '#b7afbb', 'longblade-rare', 1.02),
];
