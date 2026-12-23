// What the work on speed must not break.
// Nothing may freeze a running game. three builds every shader again when the number of lights changes, which takes a second or more on a slow
// computer, so characters bring their lamps when the map opens, before they arrive themselves (src/folk/folk.ts). Same rules for checks as in combat.mjs.
const steady = (map) => new Function(`return (async () => {
  const { quests, scene } = fun, home = places.world.map.id;
  const lights = () => { let n = 0; scene.traverseVisible((o) => { if (o.isLight) n++; }); return n; };
  await fun.travel('${map}');
  const start = lights(), wrong = [], look = (when) => { if (lights() !== start) wrong.push(when + ': ' + lights()); };
  await quests.everyone();
  look('after the characters arrived');
  quests.show(false);
  look('with the characters hidden for a scene');
  quests.show(true);
  look('with the characters back');
  const people = quests.errands.reduce((n, e) => n + e.folk.length, 0);
  await fun.travel(home);
  if (!people) return 'Found no characters, so this check needs an update';
  if (wrong.length) return 'The map opened with ' + start + ' lights. ' + wrong.join(', ');
})()`);

export default {
  // a post the Harbourmaster broke stays in the list with a size below zero, and once threw the hero 13 metres
  'a blocker that is switched off lets everyone through': () => {
    const { hero, THREE } = fun, { BLOCKERS } = places.layout, still = new THREE.Vector3(), { spawn } = places.world.map, off = { x: spawn.x + 0.5, z: spawn.z + 0.5, r: -9 };
    hero.place(spawn.x, spawn.z, 0);
    BLOCKERS.push(off);
    for (let i = 0; i < 30; i++) hero.update(1 / 60, 900 + i / 60, still);
    BLOCKERS.splice(BLOCKERS.indexOf(off), 1);
    const far = Math.hypot(hero.pos.x - spawn.x, hero.pos.z - spawn.z);
    if (far > 0.5) return `It moved a hero who stood still by ${far.toFixed(1)} m`;
  },
  ...Object.fromEntries(['autumn', 'bellfrost', 'glasswood'].map((map) => [`the number of lights never changes in ${map}`, steady(map)])),
};
