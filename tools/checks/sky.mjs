// Light and weather over a map. Same rules as combat.mjs: each check runs inside the page and leaves the sky running freely.
export default {
  'the day passes without a jump, and golden light stays the usual look': () => {
    const { sky } = fun.world, minutes = 60;
    sky.hold();
    let golden = 0, rain = 0, last = null;
    for (let i = 0; i < minutes * 600; i++) {
      sky.advance(0.1);
      const { sunPower, sky: above, pale } = sky.live, now = [sunPower / 6, above.r, above.b, pale.r, pale.b];
      if (now.some((v) => !Number.isFinite(v) || v < 0)) return `The light broke after ${(i / 600).toFixed(1)} minutes: ${now}`;
      if (last && i > 100 && now.some((v, j) => Math.abs(v - last[j]) > 0.02)) return `The light jumped after ${(i / 600).toFixed(1)} minutes: ${last} to ${now}`;
      last = now;
      if (sky.share('golden') > 0.9) golden++;
      if (sky.weather.rain > 0.3) rain++;
    }
    const share = golden / (minutes * 600);
    if (share < 0.4) return `Only ${Math.round(share * 100)}% of the hour was golden`;
    if (!rain) return 'It never rained in an hour';
    if (rain / (minutes * 600) > 0.35) return 'It rained for more than a third of the hour';
  },
  'hurrying to the next hour gets there in seconds': () => {
    const { sky } = fun.world;
    for (const name of ['golden', 'dusk', 'night', 'dawn']) {
      if (sky.share(name) < 0.99) continue;
      const next = { golden: 'dusk', dusk: 'night', night: 'dawn', dawn: 'golden' }[name];
      sky.nextHour();
      for (let i = 0; i < 100; i++) sky.advance(0.1);
      return sky.share(next) > 0.95 ? undefined : `Ten seconds after leaving ${name} it was only ${Math.round(sky.share(next) * 100)}% ${next}`;
    }
    sky.nextHour(); // between two hours: this finishes the change
    for (let i = 0; i < 100; i++) sky.advance(0.1);
    const best = Math.max(...['golden', 'dusk', 'night', 'dawn'].map((n) => sky.share(n)));
    if (best < 0.95) return 'The change between two hours never finished';
  },
};
