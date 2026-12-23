// Walking to where the player clicked, whatever stands in between.
export default {
  'a walk to a click ends when something is in the way, and not while the hero is only slow': () => {
    const { THREE } = fun, Click = fun.input.sources.find((s) => s.left).left.constructor, out = new THREE.Vector3(), here = new THREE.Vector3();
    const click = new Click(() => new THREE.Ray(new THREE.Vector3(6, 10, 0), new THREE.Vector3(0, -1, 0)), new Set(), () => {});
    /** Seconds walked, at most ten, when each second brings the hero this much nearer. */
    const walk = (speed) => {
      here.set(0, 0, 0); click.press(false); click.release();
      let t = 0;
      while (t < 10 && click.steer(out, here, false, 1 / 60)) { here.addScaledVector(out, speed / 60); t += 1 / 60; }
      return t;
    };
    const stuck = walk(0);
    if (stuck > 2) return `with no way through he walked on the spot for ${stuck.toFixed(0)} s`;
    if (stuck < 1) return `he gave up after ${stuck.toFixed(1)} s, sooner than an attack is over`;
    walk(1);
    if (here.x < 5.7) return `walking slowly he stopped ${(6 - here.x).toFixed(1)} m short`;
    click.press(false);
    for (let i = 0; i < 300; i++) if (!click.steer(out, here.set(0, 0, 0), false, 1 / 60)) return 'he stopped while the button was held';
    return '';
  },
};
