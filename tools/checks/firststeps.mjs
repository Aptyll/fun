// What a new player meets first: nobody on the way from bed past Barnaby, then one enemy alone.
export default {
  'the first fight is one enemy alone, well past Barnaby': async () => {
    const { MAPS } = places, { encounters, spawn } = MAPS.autumn, barnaby = { x: -4.4, z: -2.2 };
    const near = encounters.flatMap((e) => e.waves.flat().map((s) => Math.hypot(s.x - barnaby.x, s.z - barnaby.z)).filter((d) => d < 9 && e.at[0] < barnaby.x));
    if (near.length) return `Someone waits ${near[0].toFixed(1)} m from him`;
    const [first] = [...encounters].filter((e) => Math.abs(e.at[1]) < 9).sort((a, b) => b.at[0] - a.at[0]);
    if (first.waves[0].length !== 1) return `${first.waves[0].length} at once`;
    return encounters.some((e) => Math.hypot(e.at[0] - spawn.x, e.at[1] - spawn.z) < 40) ? 'A fight wakes near the bed' : '';
  },
};
