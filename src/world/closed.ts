import * as THREE from 'three';

/** Models that are closed bodies. Written by tools/closed.mjs; a model that is not here is drawn from both sides, which is never wrong, only less clean. */
const CLOSED = new Set(`
  ansel bows canyon cliffs crooks enemies/galewing enemies/geodling enemies/lampwright enemies/nightbloom enemies/padcroak enemies/scrapjaw errands
  finds/autumn finds/bellfrost finds/glasswood finds/moonwater frost garden harbour harbourmaster hearth hero heron hester ice machines millstone props
  reach refuge sage snuffer stone supper tamsin traces trees umber waterworks weapons wear worn/acorn-common worn/acorn-legendary worn/acorn-magic
  worn/acorn-rare worn/cloak-common worn/cloak-legendary worn/cloak-magic worn/cloak-rare worn/driftcloak-legendary worn/driftcloak-magic
  worn/geodemail-legendary worn/geodemail-magic worn/geodemail-rare worn/hourglass-legendary worn/hourglass-magic worn/hourglass-rare worn/lantern-common
  worn/lantern-legendary worn/lantern-magic worn/lantern-rare worn/leaf-common worn/leaf-legendary worn/leaf-magic worn/leaf-rare worn/mail-common
  worn/mail-legendary worn/mail-magic worn/mail-rare worn/moonshell-legendary worn/moonshell-magic worn/moonshell-rare worn/weathervane-legendary
  worn/weathervane-magic worn/weathervane-rare
`.trim().split(/\s+/));

/**
 * Draws only the near side of a closed body. Models arrive marked as two-sided, and along an outline single dots of the far side then win over
 * the near side, lit as if they faced us: every edge looked beaded. Shadows stay as they were.
 */
export function facing<T extends THREE.Material>(name: string, m: T): T {
  if (CLOSED.has(name)) { m.side = THREE.FrontSide; m.shadowSide = THREE.DoubleSide; }
  return m;
}
