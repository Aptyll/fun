import type * as THREE from 'three';
import { CHOICES, type Level } from '../render/governor';
import type { Quality } from '../render/quality';

/** What the benchmark needs from the game. */
export interface BenchRig {
  renderer: THREE.WebGLRenderer; quality: Quality; map: string;
  /** Places to look at: the start, then along the map. */
  spots: { x: number; z: number }[];
  /** Draws one frame looking at a spot, `n` frames into a slow walk past it. */
  draw(spot: { x: number; z: number }, n: number): void;
}

const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
const middle = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1];

/**
 * Measures how long a frame really takes. Browsers never draw faster than the screen refreshes, so counting frames hides any room to spare.
 * Here several frames are drawn back to back and one pixel is read back, which makes the browser wait until the graphics card has finished them all.
 */
export async function bench({ renderer, quality, map, spots, draw }: BenchRig): Promise<string> {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4);
  const settle = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  let n = 0;
  const time = async (spot: { x: number; z: number }, ms = 700) => {
    draw(spot, n); settle(); draw(spot, ++n); settle(); // first frames build shadows and sizes
    const runs: number[] = [], until = performance.now() + ms;
    let batch = 1;
    while (performance.now() < until || runs.length < 3) {
      const t0 = performance.now();
      for (let i = 0; i < batch; i++) draw(spot, ++n);
      settle();
      const each = (performance.now() - t0) / batch;
      runs.push(each);
      batch = Math.max(1, Math.min(12, Math.round(60 / each)));
      await frame();
    }
    return middle(runs);
  };

  const info = gl.getExtension('WEBGL_debug_renderer_info'), card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const lines = [`Fun speed test, map ${map}`, `Graphics: ${card}`, `Browser: ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')}`,
    `Window: ${innerWidth}x${innerHeight} at ${devicePixelRatio}x, ${navigator.hardwareConcurrency} threads`, ''];
  let places = spots;
  const row = async (label: string, level: Level) => {
    quality.hold(level);
    await frame();
    const each: number[] = [];
    for (const s of places) {
      each.push(await time(s));
      if (each[0] > 150) places = spots.slice(0, 1); // very slow: one place is enough to know
      if (each.length >= places.length) break;
    }
    const worst = Math.max(...each), { width: w, height: h } = renderer.domElement;
    lines.push(`${label.padEnd(16)} ${each.map((v) => v.toFixed(1).padStart(6)).join('')}  ms   ${`${w}x${h}`.padEnd(10)} about ${Math.round(1000 / worst)} fps at worst`);
    return worst;
  };
  await row('high', CHOICES.high);
  await row('medium', CHOICES.medium);
  await row('low', CHOICES.low);
  // the same world in a tiny picture: what is left is the cost of shapes, shadows and the processor
  await row('high, tiny', { ...CHOICES.high, pixels: 6e4 });
  // time to prepare a frame, without waiting for the card
  quality.hold(CHOICES.high);
  draw(spots[0], ++n); settle();
  const cpu: number[] = [];
  for (let i = 0; i < 8; i++) { const t0 = performance.now(); draw(spots[0], ++n); cpu.push(performance.now() - t0); settle(); }
  const beat: number[] = [];
  let last = await frame();
  for (let i = 0; i < 30; i++) { const t = await frame(); beat.push(t - last); last = t; }
  lines.push(`processor ${middle(cpu).toFixed(1)} ms a frame, screen refreshes ${Math.round(1000 / middle(beat))} times a second`);
  quality.hold(null);
  return lines.join('\n');
}

/** Runs the benchmark and shows the result with a button to copy it. */
export async function showBench(rig: BenchRig) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:auto 0 0 0;margin:auto;max-width:56rem;padding:1.1rem 1.3rem;background:#120d14f2;color:#f2e6d6;font:14px/1.5 ui-monospace,monospace;z-index:50;border-radius:10px 10px 0 0';
  const text = document.createElement('pre'), copy = document.createElement('button'), play = document.createElement('button');
  text.style.cssText = 'margin:0 0 .8rem;white-space:pre-wrap;user-select:text;-webkit-user-select:text';
  text.textContent = 'Measuring, about 20 seconds. Please leave this tab in front.';
  for (const b of [copy, play]) b.style.cssText = 'font:inherit;padding:.4rem .9rem;margin-right:.6rem;border:1px solid #b98d5a;border-radius:6px;background:#2a1d22;color:inherit;cursor:pointer';
  copy.textContent = 'Copy result'; play.textContent = 'Play';
  box.append(text); document.body.append(box);
  try { text.textContent = await bench(rig); } catch (e) { text.textContent = `The speed test stopped: ${e}`; rig.quality.hold(null); }
  copy.onclick = () => {
    navigator.clipboard?.writeText(text.textContent!).then(() => { copy.textContent = 'Copied'; }, () => getSelection()?.selectAllChildren(text));
  };
  box.append(copy, play);
  await new Promise<void>((done) => { play.onclick = () => { box.remove(); done(); }; });
}
