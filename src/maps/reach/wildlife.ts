import type { WildlifePlan } from '../../wildlife';

/** Larks on the warm paving, sand foxes that slip between the rocks, dragonflies over the pool and butterflies in the flowers round it. */
export const WILDLIFE: WildlifePlan = {
  flocks: [{ kind: 'lark', n: 6, spots: [[-12.6, 5.4], [-27.4, 6.6], [-41.4, 4.2], [-22.8, -17.4], [-53.2, 0.4]], r: 1.4 }],
  beasts: [
    { kind: 'sandfox', n: 2, haunts: [[-9.4, 4.2], [-20.6, 8.6], [-33.2, 1.8], [-31.4, -17.4]] },
    { kind: 'sandfox', haunts: [[-46.4, 2], [-54.4, -7.6], [-43, -13.6], [-38.2, 6]] },
  ],
  flutter: [
    { kind: 'dragonfly', patches: [[-45.4, 12.4, 4, 7], [-41, 10, 2.4, 3]] },
    { kind: 'butterfly', patches: [[-50, 7.6, 2.6, 4], [-39.6, 11.4, 2.4, 4], [-12, 9, 2.6, 3], [4.6, 1.6, 2.6, 3]] },
  ],
};
