import * as THREE from 'three';
import type { Mood } from '../maps/map';
import { finish, type Pieces } from '../world/land';
import { fbm2 } from '../world/layout';
import css from './mist.css?inline';

/**
 * Mist that closes round the picture while the hero crosses from one land to the next. The browser moves its clouds by itself, so they keep
 * drifting while the next land is being built and the game cannot draw.
 */
let root: HTMLElement | null = null;

/** A cloud that repeats at its edges. */
function* cloud(seed: number): Pieces<string> {
  const S = 256, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d')!, d = g.createImageData(S, S);
  const wave = (x: number, y: number) => fbm2((x / S) * 5, (y / S) * 5, seed);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (x === 0 && y % 16 === 0) yield;
    const u = x / S, v = y / S, n = (wave(x, y) * (1 - u) + wave(x - S, y) * u) * (1 - v) + (wave(x, y - S) * (1 - u) + wave(x - S, y - S) * u) * v;
    const a = THREE.MathUtils.smoothstep(n, 0.36, 0.64), o = (y * S + x) * 4;
    d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = a * 48;
  }
  g.putImageData(d, 0, 0);
  return `url(${c.toDataURL()})`;
}

/** The colour the mist of a land has on screen. */
function tone(m: Mood) {
  const c = m.pale.clone().multiplyScalar(m.exposure * 0.95).convertLinearToSRGB(), b = (v: number) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * 255);
  return `rgb(${b(c.r)} ${b(c.g)} ${b(c.b)})`;
}

const SEEDS = [301, 302], clouds: string[] = [];
/** Draws the clouds ahead of time. */
export function* draw(): Pieces<void> { for (const [i, s] of SEEDS.entries()) clouds[i] ??= yield* cloud(s); }

function gather() {
  if (root) return root;
  finish(draw());
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  root = Object.assign(document.createElement('div'), { id: 'mist', ariaHidden: 'true' });
  for (const c of clouds) { const i = document.createElement('i'); i.style.backgroundImage = c; root.append(i); }
  root.append(document.createElement('h2'));
  document.querySelector('#view')!.after(root); // over the world, under the health and everything else to read
  return root;
}
/** Closes in the colour of the land being left; resolves when nothing else can be seen. */
export function close(m: Mood) {
  const el = gather();
  el.style.backgroundColor = tone(m);
  void el.offsetWidth; // so that it fades in, also the first time
  el.querySelector('h2')!.textContent = '';
  el.classList.add('on');
  document.documentElement.dataset.mist = 'closed';
  return new Promise((r) => setTimeout(r, 750));
}
/** Turns to the colour of the land ahead, and its name rises in the mist. */
export function turn(m: Mood, name: string) {
  const el = gather(), h = el.querySelector('h2')!;
  el.style.backgroundColor = tone(m);
  h.textContent = name;
  h.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-out', fill: 'backwards' });
}
export function open() {
  root?.classList.remove('on');
  document.documentElement.dataset.mist = 'open';
}
