// The hero's eyes: part of the head's mesh, found by src/hero/eyes.ts when the game starts.
export default {
  'the eyes shut, look aside, and come back as they were': () => {
    const { hero, THREE } = fun, still = new THREE.Vector3(), { eyes } = hero, pos = eyes.body.getAttribute('position');
    if (eyes.found.some((n) => n < 20)) return `Eyes with ${eyes.found.join(' and ')} corners: they were not found in the model`;
    let t = 5;
    const read = () => { // width, height and middle of his left eye
      hero.update(1 / 60, t += 1 / 60, still);
      const b = new THREE.Box3();
      for (const i of eyes.eyes[0].ids) b.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i));
      return { size: b.getSize(new THREE.Vector3()), at: b.getCenter(new THREE.Vector3()) };
    };
    hero.staged = () => {}; // as in a scene, so he does not blink by himself
    try {
      const open = read();
      hero.lids = 0.3; const narrow = read();
      hero.lids = 0; const shut = read();
      hero.lids = 1; hero.gaze.set(1, 0); const left = read();
      hero.gaze.set(0, 1); const up = read();
      hero.gaze.set(0, 0); hero.gentle = 1; const gentle = read();
      hero.gentle = 0; const again = read();
      if (narrow.size.y > open.size.y * 0.85) return 'Narrowed eyes are as tall as open ones';
      if (narrow.size.x < open.size.x * 0.75) return 'The eyes close from the sides';
      if (shut.size.length() > 1e-4) return 'Something of a shut eye is left';
      if (left.at.x - open.at.x < 0.01) return 'Looking left does not move the eyes to his left';
      if (up.at.y - open.at.y < 0.01) return 'Looking up does not move the eyes up';
      if (gentle.size.x > open.size.x * 1.05 || gentle.at.distanceTo(open.at) > 0.01) return 'Gentle eyes are wider or in another place';
      if (again.at.distanceTo(open.at) > 1e-5 || again.size.distanceTo(open.size) > 1e-5) return 'The eyes did not come back to where they were';
    } finally { hero.staged = null; hero.lids = 1; hero.gentle = 0; hero.gaze.set(0, 0); }
  },
  'gentle eyes do not look cross on a bowed head': () => {
    const { hero, THREE } = fun, { eyes } = hero, pos = eyes.body.getAttribute('position'), bow = 0.9, p = new THREE.Vector3();
    try {
      eyes.set(0.4, 0, 0, 1, bow);
      const seen = eyes.eyes[0].ids.map((i) => { p.fromBufferAttribute(pos, i); return [p.x, p.y * Math.cos(bow) - p.z * Math.sin(bow)]; }).sort((a, b) => a[0] - b[0]); // from in front, inner end first
      const end = Math.ceil(seen.length / 6), mean = (part) => part.reduce((sum, [, y]) => sum + y, 0) / part.length, rise = mean(seen.slice(-end)) - mean(seen.slice(0, end));
      if (rise > 0.004) return `The outer end of a tired eye is ${rise.toFixed(3)} m higher than the inner one`;
    } finally { eyes.set(1, 0, 0); }
  },
  'he blinks now and then, and not in a fight': () => {
    const { hero, THREE } = fun, still = new THREE.Vector3(), count = (alert) => {
      let blinks = 0, was = 1;
      for (let i = 0; i < 1800; i++) {
        if (alert) hero.alertFor = 1;
        hero.update(1 / 60, 40 + i / 60, still);
        const { lids } = hero.eyes.shown;
        if (lids < 0.3 && was >= 0.3 && i > 60) blinks++;
        was = lids;
      }
      return blinks;
    };
    hero.alertFor = 0;
    for (let i = 0; i < 200; i++) hero.update(1 / 60, 30 + i / 60, still);
    const calm = count(false), fight = count(true);
    hero.alertFor = 0;
    if (calm < 4 || calm > 9) return `${calm} blinks in 30 calm seconds`;
    if (fight) return `${fight} blinks in a fight`;
  },
};
