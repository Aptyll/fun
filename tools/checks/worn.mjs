// Gear on the hero's body. See combat.mjs for how checks work.
export default {
  'every cloak, mail and charm can be worn, and comes off again': async () => {
    const { hero, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, { worn } = hero;
    hero.place(spawn.x, spawn.z, 0);
    for (const slot of ['cloak', 'mail', 'charm']) await worn.wear(slot); // whatever another check left on
    const before = worn.sheets.length, bones = hero.root.children.length;
    for (const rarity of ['common', 'magic', 'rare', 'legendary']) for (const [slot, kind] of [['cloak', 'cloak'], ['mail', 'mail'], ['charm', 'lantern'], ['charm', 'acorn'], ['charm', 'leaf'], ['cloak', 'driftcloak'], ['mail', 'geodemail'], ['charm', 'weathervane'], ['charm', 'moonshell'], ['charm', 'hourglass']]) {
      if (rarity === 'common' && !['cloak', 'mail', 'lantern', 'acorn', 'leaf'].includes(kind)) continue; // nothing plain is made in one place
      const look = `${kind}-${rarity}`;
      if (!(await worn.wear(slot, look)) || worn.looks[slot] !== look) return `${look} did not go on`;
      if (worn.sheets.length !== before) return `With ${look} on, ${worn.sheets.length} sheets hang on the hero instead of ${before}`;
      for (let i = 0; i < 3; i++) hero.update(1 / 60, 100 + i / 60, still);
      for (const { cloth } of worn.sheets) if (!cloth.mesh.geometry.getAttribute('position').array.every(Number.isFinite)) return `The cloth of ${look} broke`;
    }
    for (const slot of ['cloak', 'mail', 'charm']) await worn.wear(slot);
    if (hero.root.children.length !== bones || worn.sheets.length !== before) return 'Taking everything off left something behind';
    if (hero.root.children.some((m) => !m.visible)) return 'Taking everything off did not bring the hero\'s own clothes back';
  },
  'changing gear quickly ends on the last choice': async () => {
    const { worn } = fun.hero;
    await Promise.all(['cloak-rare', 'cloak-common', 'cloak-rare', undefined, 'cloak-magic'].map((l) => worn.wear('cloak', l)));
    const got = worn.looks.cloak;
    await worn.wear('cloak');
    if (got !== 'cloak-magic') return `The hero ended up in ${got}`;
  },
};
