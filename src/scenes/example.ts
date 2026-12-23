import { Vector3 } from 'three';
import { toward } from './actors';
import { say } from './say';
import type { Script } from './stage';

/**
 * A short meeting that shows everything a scene can do, to copy from. Players never see it: `node tools/scene.mjs example` draws it, and
 * `?map=autumn&scene=example` plays it. docs/SCENES.md goes through it step by step.
 */
export const example: Script = ({ me, cast }) => {
  const barnaby = cast('Barnaby');
  if (!barnaby) return { length: 0.1, home: [0, 0.1], lines: [], shots: [{ t: 0, on: me, size: 'full' }] }; // not here yet: straight back to play
  const spot = { x: barnaby.pos.x + Math.sin(barnaby.heading) * 1.9, z: barnaby.pos.z + Math.cos(barnaby.heading) * 1.9 }, facing = toward(spot, barnaby.pos);

  // what is said sets the pace: every line stays as long as it takes to read, and the shots hang on the lines
  const [hello, lost, ask, well] = say([
    [3.2, barnaby, 'You walked here? Through that?'],
    [1.4, barnaby, 'A whole village went into the mist one night. They can’t see the way back.'],
    [1.0, barnaby, 'That flame of yours. Does it get smaller when you share it?'],
    [3.6, barnaby, 'No. I didn’t think so.'],
  ]);
  const listens = hello.end + 0.2, answers = ask.end + 0.1, end = well.end + 0.6;

  return {
    length: end + 2.4, away: [0, 1.8], home: [end, end + 2.3], quiet: 1,
    lines: [hello, lost, ask, well],
    shots: [
      { t: 0, on: [me, barnaby], size: 'full', from: -34, pitch: 13 },
      { t: hello.t - 0.2, on: [me, barnaby], size: 'full', from: -26, pitch: 8 },
      { t: hello.t - 0.1, cut: true, on: barnaby, over: me, size: 'bust', pitch: 14, up: 0.15 },
      { t: listens, cut: true, on: me, facing: barnaby, size: 'bust', from: -24, side: -0.2, pitch: 2 },
      { t: lost.t + 1.6, on: me, facing: barnaby, size: 'face', from: -20, side: -0.16, pitch: 0 },
      { t: lost.t + 1.7, cut: true, on: barnaby, facing: me, size: 'bust', from: 20, side: 0.2, pitch: 1 },
      { t: ask.t, on: barnaby, facing: me, size: 'face', from: 22, side: 0.16, pitch: -2, dim: 0.35, key: 0.5 },
      { t: answers, cut: true, on: me, facing: barnaby, size: 'face', from: -26, side: -0.18, pitch: -3, dim: 0.35, key: 0.35 },
      { t: well.t - 0.4, on: me, facing: barnaby, size: 'bust', from: -30, side: -0.2, pitch: 0, dim: 0.2, key: 0.35 },
      { t: well.t - 0.3, cut: true, on: [me, barnaby], size: 'waist', from: -12, pitch: 6 },
      { t: end, on: [me, barnaby], size: 'full', from: -24, pitch: 12 },
    ],
    cues: [
      [0, () => { me.walkTo(spot.x, spot.z); me.lookAt(barnaby); barnaby.lookAt(me); }],
      [0.6, () => barnaby.gesture('wave')],
      [hello.t - 0.6, () => me.face(facing)],
      [listens + 0.5, () => me.gesture('nod')],
      [ask.t - 0.6, () => me.mood('worried')],
      [answers - 0.3, () => me.glance(new Vector3(spot.x, me.pos.y, spot.z).lerp(barnaby.pos, 0.4))], // looks down to think it over
      [answers + 0.7, () => { me.glance(null); me.gesture('shake'); }],
      [answers + 2.1, () => { me.mood('glad'); me.gesture('heart', { hold: 1 }); }],
      [well.end - 1, () => barnaby.gesture('nod')],
    ],
    marks: [[me, spot.x, spot.z, facing]],
  };
};
