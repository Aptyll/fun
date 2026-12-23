import type { VillagerLook } from './villager';

/** The people of Hearthwick. Who they are and what they remember: docs/VILLAGERS.md. */
export const PEOPLE = {
  /** The baker, who stayed. Planted, broad, always about to do something; hands on her apron. */
  nell: { name: 'Nell', from: 'at the Loaf', model: 'nell', height: 1.62, manner: { walk: 1.15, run: 2.4, sway: 0.13, bounce: 1.2, wide: 0.10, hip: 0, skirt: true, lean: -0.03, stride: 0.95, lively: 0.7, hands: { armL: 'belly', armR: 'belly' } } },
  /** The lamplighter. Tall and stooped, long careful steps, a tail that hardly dares to move. */
  corin: { name: 'Corin', from: 'at the Two Foxes', model: 'corin', height: 2.05, manner: { walk: 1.25, run: 3.6, sway: 0.03, bounce: 0.7, lean: 0.20, stoop: 0.16, hip: 0.5, stride: 1.08, ears: 0.25, lively: 0.5 } },
  /** His daughter. On her toes, leaning into whatever comes next. */
  posy: { name: 'Posy', from: 'at the Two Foxes', model: 'posy', portrait: { up: 0.66, show: 0.62 }, height: 1.38, manner: { walk: 1.3, run: 3.3, sway: 0.08, bounce: 2.0, lean: 0.16, toes: 0.26, hip: 0.1, awake: 1.22, stride: 0.9, lively: 1.6, hands: { armL: [0.42, -0.80, -0.12], armR: [0.42, -0.80, -0.12] } } },
  /** The postman. Narrow, pulled to one side by his bag, ears half down. */
  linden: { name: 'Linden', from: 'at the Boot', model: 'linden', portrait: { up: 0.70, show: 0.54 }, height: 1.98, manner: { walk: 1.5, run: 5, sway: 0.03, bounce: 1.7, lean: 0.05, stoop: 0.08, hip: 0.8, tug: -0.12, awake: 1.1, stride: 1.12, ears: 0.55, lively: 1.2, hands: { armL: [0.42, -0.72, 0.20] } } },
  /** The keeper who gave her hood away. Small, upright, brisk: nothing about her asks for pity. */
  maren: { name: 'Maren', model: 'maren', height: 1.36, manner: { walk: 1.1, run: 2.2, sway: 0.05, bounce: 0.8, lean: 0.04, hip: 0.1, skirt: true, stride: 0.9, ears: 0.1, lively: 0.5 } },
  /** The smith. The largest hands in the village, and the most careful. */
  orla: { name: 'Orla', model: 'orla', height: 2.25, manner: { walk: 1.05, run: 2.8, sway: 0.09, bounce: 0.9, wide: 0.05, hip: 0.2, lean: 0.04, stride: 0.95, ears: 0.1, lively: 0.6 } },
  /** The trader. All ears; stands on a crate behind his stall. */
  pim: { name: 'Pim', model: 'pim', height: 1.26, manner: { walk: 1.35, run: 3, sway: 0.05, bounce: 1.7, toes: 0.12, hip: 0.6, awake: 1.18, lively: 1.8, hands: { armR: 'belly' } } },
  /** Builds. Bends the ribs of every home, and lets people hang their lanterns on his antlers. Ducks under doors that are high enough. */
  hale: { name: 'Hale', model: 'hale', height: 2.5, manner: { walk: 1.1, run: 2.9, sway: 0.05, bounce: 0.8, stoop: 0.12, hip: 0.4, stride: 0.95, ears: 0.15, lively: 0.7, awake: 1.1 } },
  /** Measures and sews, and corrects Hale. Has never finished walking anywhere: she runs. */
  nib: { name: 'Nib', model: 'nib', height: 0.92, manner: { walk: 1.5, run: 3.4, sway: 0.03, bounce: 1.9, toes: 0.10, hip: -0.3, awake: 1.25, lively: 2, hands: { armL: 'hip', elbow: [0.9, 0] } } },
  /** Keeps the Warm Kettle, and hums, badly. */
  moss: { name: 'Moss', from: 'at the Warm Kettle', model: 'moss', height: 1.24, manner: { walk: 0.95, run: 2, sway: 0.13, bounce: 1.1, wide: 0.10, hip: 0, lean: -0.05, awake: 1, brow: -0.7, lively: 0.4 } },
  /** Keeps what others leave with her, and her youngest close by. */
  wenna: { name: 'Wenna', model: 'wenna', height: 1.5, manner: { walk: 1.05, run: 2.2, sway: 0.08, bounce: 0.9, hip: 0.3, skirt: true, stride: 0.9, awake: 1.08, lively: 0.8 } },
  /** Her youngest. Asks why, and then why again. */
  bean: { name: 'Bean', model: 'bean', height: 0.86, manner: { walk: 1.15, run: 2.9, sway: 0.09, bounce: 1.8, toes: 0.06, hip: 0.5, awake: 1.25, lively: 2 } },
  /** Old, complains about everything, and counts heads at every supper. */
  thistle: { name: 'Thistle', model: 'thistle', height: 1.7, manner: { walk: 0.9, run: 1.7, sway: 0.05, bounce: 0.6, lean: 0.16, stoop: 0.16, wide: 0.05, stride: 0.8, awake: 0.95, ears: 0.3, lively: 0.6, hands: { armR: 'hip', elbow: [0, 0.5] } } },
} satisfies Record<string, VillagerLook>;
export type Person = keyof typeof PEOPLE;
export type Who = keyof typeof PEOPLE;
