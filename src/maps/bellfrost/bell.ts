import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { heightAt } from '../../world/layout';
import { BELL } from './plan';

export const TURN = 0.16; // the belfry's, and so the beam's the bell swings on
const CROWN = 5.48; // metres from the ground to where the bell hangs

/** Name of the group that swings. Rotate it around x; whatever hangs on it goes along. */
export const GREAT_BELL = 'great-bell';

/** The great bell, apart from its frame so that it can swing. Its quest is in src/quests/bell.ts. */
export function buildBell(A: Assets): THREE.Group {
  const root = new THREE.Group(), swing = new THREE.Group(), { geo, mat } = A.own.frost, bell = new THREE.Mesh(geo.bell, mat);
  root.position.set(BELL[0], heightAt(...BELL) + CROWN, BELL[1]);
  root.rotation.y = TURN;
  swing.name = GREAT_BELL;
  bell.rotation.y = 0.3;
  bell.castShadow = bell.receiveShadow = true;
  root.add(swing.add(bell));
  return root;
}
