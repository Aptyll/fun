import * as THREE from 'three';

/**
 * The colours of the hero's fire. An ability burns orange until it takes a shape. Of its two shapes one turns gold and the other deep red, and each
 * has an outline of its own, so they are told apart by form first and by colour second. Pink is left to enemies and blue to the teleporter.
 */
export const TONE = {
  fire: new THREE.Color(1.0, 0.25, 0.03),
  gold: new THREE.Color(1.0, 0.36, 0.055),
  coal: new THREE.Color(0.88, 0.115, 0.012),
};
