import { at } from './plan';
import type { P2 } from '../../world/layout';
import type { WildlifePlan } from '../../wildlife';

const beds = (...l: [number, number, number, number][]) => l.map(([u, v, r, n]): [number, number, number, number] => [...at(u, v), r, n]);
const spots = (...l: P2[]) => l.map(([u, v]) => at(u, v));

/** Night animals. Haunts keep to paving and dry lawn, because animals do not know about water. Moths circle the lamps, dragonflies the lilies. */
export const WILDLIFE: WildlifePlan = {
  flocks: [{ kind: 'kingfisher', n: 3, spots: spots([-16.6, -0.6], [-31, 5], [1.4, -1], [-22, 14.2]), r: 0.9 }],
  beasts: [{ kind: 'moonhare', n: 4, haunts: spots([-1, -5.2], [-30, 4.6], [-47, 1], [-23.4, -14], [-38, 3.4], [-12, 1], [-33, -13.6]) }],
  flutter: [
    { kind: 'moth', patches: beds([-12.6, 2.9, 1.6, 5], [-25.6, -3.2, 1.6, 5], [-28.2, 6.6, 1.6, 5], [-6.6, 10.6, 1.6, 5], [-11, -13, 2.6, 5]) },
    { kind: 'dragonfly', patches: beds([-9, -5, 3, 5], [-2, 4.6, 2.6, 5], [-20, 3.4, 1.8, 3], [-14, 9.6, 3, 4], [-46, -6, 2, 3]) },
  ],
};
