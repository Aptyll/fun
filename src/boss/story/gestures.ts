import { clip } from '../../hero/pose';
import { GAZE } from '../../scenes/poses';

/** The hero never speaks. A slow shake of the head: no. */
export const no = clip('no', GAZE, [
  [0, {}], [0.45, { head: [-0.2, 0.06, 0] }], [0.8, { head: [-0.16, 0.42, 0] }], [1.2, { head: [-0.14, -0.4, 0] }], [1.6, { head: [-0.12, 0.2, 0] }], [2.1, { head: [-0.02, 0, 0] }],
]);
