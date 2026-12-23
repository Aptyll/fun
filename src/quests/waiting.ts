import * as THREE from 'three';
import { PLACE } from '../boss/tuning';
import { floorAt } from '../game/ground';
import { social } from '../social/social';
import { COUNTING, WAITING } from '../story/firsthour';
import { hasWick } from './hearthwick';
import type { Here } from './quests';

const LINE = { x: -41.6, z: 9.2 }; // the middle of what the forty put down before the gate (src/maps/autumn/traces.ts)
const DUCK = { x: -44.1, z: 7.7 }; // on the gate's side of the wooden duck that waits first in line, away from the letter
const NEAR = 6.5, SLOWLY = 7; // metres from the line at which the voice begins, and seconds from one number to the next
const SITS = [12, 28]; // seconds of sitting there after which somebody says something

/**
 * Before the gate: baskets in a line, and a voice that counts without a name or a face. Whoever wants to can sit down beside the duck and wait as well.
 * Nothing asks for it, nothing is gained by it, and only the Gatewarden will remember.
 */
export function waitAtTheGate({ hero, talk }: Here, danger: () => boolean) {
  const { memory } = talk, seat = new THREE.Vector3(DUCK.x, floorAt(DUCK.x, DUCK.z), DUCK.z), gate = PLACE.gate;
  const voice = { pos: new THREE.Vector3(PLACE.home.x, floorAt(PLACE.home.x, PLACE.home.z), PLACE.home.z), def: { name: '', height: 3.4 } };
  let counted = memory.has('gate.counted') ? COUNTING.length : 0, next = 0, sat = -1, said = 0;
  const waits = () => sat >= 0 && social.showing === 'sit';

  talk.offer({
    at: seat, height: 0.7, reach: 1.1,
    label: () => (hasWick() || waits() || talk.calling || danger() ? '' : 'Sit down'),
    run() { if (social.sit('ground')) { sat = 0; said = 0; } },
  });

  return {
    /** The hero sits there now, and nothing should ask them to go on. */
    get sits() { return waits(); },
    update(dt: number) {
      if (hasWick()) { // freed: it tells what it noticed, once, to a hero who walks up to it
        if (memory.has('gate.waited') && !memory.has('gate.thanked') && !talk.with && !danger() && Math.hypot(hero.pos.x - PLACE.rested.x, hero.pos.z - PLACE.rested.z) < 7) {
          memory.add('gate.thanked');
          voice.pos.set(PLACE.rested.x, floorAt(PLACE.rested.x, PLACE.rested.z), PLACE.rested.z);
          talk.call(voice, WAITING.kept, 5);
        }
        return;
      }
      if (counted < COUNTING.length && !talk.with && !danger() && Math.hypot(hero.pos.x - LINE.x, hero.pos.z - LINE.z) < NEAR + (counted ? 4 : 0) && (next -= dt) <= 0) {
        talk.call(voice, COUNTING[counted++], 3.6);
        next = SLOWLY;
        if (counted === COUNTING.length) memory.add('gate.counted');
      }
      if (!waits()) { sat = -1; return; }
      const turn = Math.atan2(gate.x - hero.pos.x, gate.z - hero.pos.z) - hero.heading;
      hero.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt)); // looks where the duck looks
      sat += dt;
      if (said < SITS.length && sat > SITS[said]) {
        talk.call(voice, WAITING.said[said++], 4.5);
        if (said === SITS.length) memory.add('gate.waited');
      }
    },
  };
}
