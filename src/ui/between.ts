import * as THREE from 'three';
import { settings } from '../game/settings';
import { clouds, flake, land, paint, sheet } from './vista';

/**
 * What every change of place is made of. A light closes over the picture from one point and opens from one point: blue from a teleporter,
 * the land's own mist at the start, dusk round the hero's last ember after a fall. In between stands the land ahead (vista.ts) with a small
 * fire that grows as it comes closer. Everything moves by itself in the browser, because the game cannot draw while it builds a land.
 */
type RGB = [number, number, number];
/** From the middle outwards. */
export type Light = readonly [core: RGB, body: RGB, edge: RGB];
export const PORTAL: Light = [[222, 243, 255], [66, 134, 238], [17, 34, 96]];
export const DUSK: Light = [[104, 58, 54], [50, 30, 54], [30, 19, 42]];
/** The mist of a land. */
export const mistOf = (id: string): Light => { const [, middle, low, glow] = land(id).sky.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB); return [glow, low, middle]; };

/** A point on the page, in pixels. */
export interface Spot { x: number; y: number }

/** People who asked for less movement get a plain fade everywhere. */
export const calm = () => settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

const SIZE = 384, HOLE = 0.11;
let grain: Uint8ClampedArray | null = null;
const kept = new Map<string, HTMLCanvasElement>();

/** A ragged round of light, or with `hole` everything but a ragged round. Its middle is where the light comes from. */
function round(light: Light, hole: boolean): HTMLCanvasElement {
  const key = `${light}${hole}`, had = kept.get(key);
  if (had) return had;
  const cloud = (grain ??= clouds(SIZE, SIZE, 5, 0.1, 0.95).getContext('2d')!.getImageData(0, 0, SIZE, SIZE).data), [c, g] = sheet(SIZE, SIZE), px = g.createImageData(SIZE, SIZE), D = px.data, { smoothstep } = THREE.MathUtils;
  const [core, body, edge] = light;
  for (let y = 0, o = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, o += 4) {
    const u = (x / SIZE) * 2 - 1, v = (y / SIZE) * 2 - 1, r = Math.hypot(u, v), n = cloud[o + 3] / 255 - 0.5;
    // rays leave the middle, longest upwards; the light between them sinks into the edge's colour
    const turn = Math.atan2(u, -v), ray = (Math.sin(turn * 9 + 1.3) * 0.5 + Math.sin(turn * 17 + 4) * 0.3 + Math.sin(turn * 31) * 0.2) * smoothstep(r, 0.02, 0.2), long = 1 + 0.35 * Math.max(0, Math.cos(turn)) ** 3;
    const a = hole ? smoothstep(r + n * 0.09, HOLE * 0.55, HOLE * 1.7) : 1 - smoothstep(r + n * 0.3 - ray * 0.05, 0.42, 0.9);
    const near = hole ? 1 - smoothstep(r + n * 0.06, HOLE * 0.9, HOLE * 2.2) : Math.exp(-((Math.max(0, r + n * 0.05) / (0.12 * long * (1 + ray * 0.55))) ** 1.3)), far = hole ? THREE.MathUtils.clamp(0.2 + r * 0.75 + n * 0.8 - ray * 0.55 * (1.1 - r), 0, 1) : smoothstep(r / long + n * 0.4 - ray * 0.09, 0.05, 0.52);
    const deep = far * (hole ? 0.8 : 0.66 * (1 - smoothstep(r, 0.45, 0.8))); // where it is thin it is bright: light, not ink
    for (let k = 0; k < 3; k++) { const b = body[k] + (edge[k] - body[k]) * deep; D[o + k] = b + (core[k] - b) * near * (hole ? 0.55 : 0.9); }
    D[o + 3] = a * 255;
  }
  g.putImageData(px, 0, 0);
  if (kept.size > 7) kept.clear();
  kept.set(key, c);
  return c;
}

/** The furthest corner of the page from a point. */
const reach = ({ x, y }: Spot) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

/** Lays a round of light over `host` with its middle at `at`. */
function lay(host: HTMLElement, light: Light, hole: boolean, at: Spot) {
  const from = round(light, hole), [c, g] = sheet(SIZE, SIZE), half = reach(at) * (hole ? 3 : 2.5);
  g.drawImage(from, 0, 0);
  c.className = 'light';
  Object.assign(c.style, { left: `${at.x - half}px`, top: `${at.y - half}px`, width: `${half * 2}px`, height: `${half * 2}px` });
  host.prepend(c); // under the land ahead, which fades from it
  return c;
}
/** Resolves when an animation has ended, was taken away, or ought to have ended: in a window nobody sees they stand still, and a journey must not. */
const done = (a: Animation, ms: number) => Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms + 250))]);

/** Light rises from `at` and fills the page. */
export function flood(host: HTMLElement, light: Light, at: Spot, ms: number) {
  const c = lay(host, light, false, at);
  if (calm()) return done(c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, fill: 'both' }), ms).then(() => c);
  // first a column standing in the well, then the light it brings spreads out
  const [beam, g] = sheet(64, 128), w = Math.min(innerWidth, innerHeight) * 0.34, across = g.createLinearGradient(0, 0, 64, 0), up = g.createLinearGradient(0, 0, 0, 128), rgb = (v: RGB, a: number) => `rgb(${v.join(' ')} / ${a})`;
  for (const [at2, a, col] of [[0, 0, 1], [0.3, 0.35, 1], [0.44, 0.85, 1], [0.5, 1, 0], [0.56, 0.85, 1], [0.7, 0.35, 1], [1, 0, 1]] as const) across.addColorStop(at2, rgb(light[col], a));
  up.addColorStop(0, '#0000'); up.addColorStop(0.55, '#000b'); up.addColorStop(0.94, '#000'); up.addColorStop(1, '#0000');
  g.fillStyle = across; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'destination-in'; g.fillStyle = up; g.fillRect(0, 0, 64, 128);
  beam.className = 'light';
  Object.assign(beam.style, { left: `${at.x - w / 2}px`, top: `${-innerHeight * 0.1}px`, width: `${w}px`, height: `${at.y + innerHeight * 0.13}px`, transformOrigin: '50% 100%' });
  c.after(beam);
  void done(beam.animate([{ transform: 'scale(.3, 0)', opacity: 0.9, easing: 'cubic-bezier(.1, .7, .3, 1)' }, { transform: 'scale(.7, 1)', opacity: 1, offset: 0.45 }, { transform: 'scale(2.4, 1)', opacity: 0 }], { duration: ms, fill: 'both' }), ms).then(() => beam.remove());
  return done(c.animate([{ transform: 'scale(.02)', opacity: 0 }, { transform: 'scale(.08)', opacity: 0.8, offset: 0.3, easing: 'cubic-bezier(.5, 0, .7, .6)' }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, fill: 'both' }), ms).then(() => c);
}

/** The light thins out from `at` until the whole picture is free. */
export function thin(host: HTMLElement, light: Light, at: Spot, ms: number) {
  const c = lay(host, light, true, at);
  return done(c.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'scale(.36)', opacity: 1, easing: 'cubic-bezier(.45, 0, .5, 1)' }, { transform: 'scale(1.5)', opacity: 0.96, offset: 0.55, easing: 'cubic-bezier(.4, 0, .8, 1)' }, { transform: 'scale(4.6)', opacity: 0 }], { duration: ms, fill: 'both' }), ms).then(() => c.remove());
}

/** The dark draws in until only `at` is left. */
export function gather(host: HTMLElement, light: Light, at: Spot, ms: number) {
  const c = lay(host, light, true, at);
  return done(c.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(4.6)', opacity: 0, easing: 'cubic-bezier(.2, .3, .4, 1)' }, { transform: 'scale(1.6)', opacity: 0.95, offset: 0.5, easing: 'cubic-bezier(.4, 0, .4, 1)' }, { transform: 'scale(.36)', opacity: 1 }], { duration: ms, fill: 'both' }), ms).then(() => c);
}

/** The land ahead, with its air moving. `lit`: its great lamp burns again. */
export function view(id: string, lit = false): HTMLElement {
  const root = document.createElement('div'), quiet = calm(), kind = land(id).drift;
  root.className = 'vista';
  root.append(paint(id, lit));
  if (quiet) return root;
  const mist = clouds(480, 130, 5, 0.4, 0.95);
  const g = mist.getContext('2d')!, soft = g.createLinearGradient(0, 0, 0, 130);
  soft.addColorStop(0, '#0000'); soft.addColorStop(0.5, '#000'); soft.addColorStop(1, '#0000');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = soft; g.fillRect(0, 0, 480, 130);
  mist.className = 'drift';
  root.append(mist);
  mist.animate([{ transform: 'translateX(-9%)' }, { transform: 'translateX(9%)' }], { duration: 24000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  // a few things cross the picture, the near ones larger, quicker and out of focus
  const count = kind === 'snow' ? 30 : kind === 'mote' ? 18 : 15;
  const chance = (i: number, n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < count; i++) {
    const c = flake(kind), near = chance(i, 1) ** 3, s = (kind === 'snow' || kind === 'mote' ? 5 : 11) + near * (kind === 'snow' ? 13 : 26), y = chance(i, 2) * 100, turn = kind === 'leaf' || kind === 'petal' ? 540 * (i % 2 ? 1 : -1) : 0;
    c.className = 'flake';
    Object.assign(c.style, { width: `${s}px`, height: `${s}px`, opacity: `${0.9 - near * 0.45}`, filter: near > 0.4 ? 'blur(1.5px)' : '' });
    root.append(c);
    const at = (x: number, down: number, r: number) => ({ transform: `translate(${x}vw, ${down}vh) rotate(${r}deg)` }), time = (kind === 'sand' ? 5200 : 15000) * (1.25 - near * 0.7);
    const path = kind === 'snow' ? [at(y * 1.2 - 15, -6, 0), at(y * 1.2 - 4, 50, 0), at(y * 1.2 - 12, 106, 0)] : kind === 'mote' ? [at(y, 104, 0), at(y + 5, 55, 0), at(y - 2, -8, 0)] : kind === 'sand' ? [at(-6, 48 + y * 0.45, -3), at(106, 42 + y * 0.45, 3)] : [at(-6, y * 0.8 - 18, 0), at(48, y * 0.8 + 10, turn * 0.5), at(106, y * 0.8 + 24, turn)];
    c.animate(path, { duration: time, iterations: Infinity, delay: -chance(i, 3) * time });
  }
  return root;
}

/** A small fire that floats by itself: `grow(0)` is an ember, `grow(1)` a flame. */
export function ember() {
  const root = document.createElement('div'), [halo, h] = sheet(128, 128), [fire, g] = sheet(96, 144), glow = h.createRadialGradient(64, 64, 0, 64, 64, 64);
  root.className = 'ember';
  for (const [at, a, col] of [[0, 0.75, '255 196 110'], [0.16, 0.42, '255 158 66'], [0.45, 0.13, '240 110 44'], [1, 0, '220 80 40']] as const) glow.addColorStop(at, `rgb(${col} / ${a})`);
  h.fillStyle = glow; h.fillRect(0, 0, 128, 128);
  const tongue = (k: number, col: string, soft: number) => { // one leaning flame inside another
    const w = 25 * k, t = 104 * k, y = 126;
    g.filter = `blur(${soft}px)`; g.fillStyle = col;
    g.beginPath(); g.moveTo(48, y); g.bezierCurveTo(48 - w * 1.5, y - 2, 48 - w * 1.25, y - t * 0.44, 48 - w * 0.2, y - t * 0.62); g.bezierCurveTo(48 + w * 0.1, y - t * 0.74, 48 + w * 0.02, y - t * 0.9, 48 + w * 0.22, y - t); g.bezierCurveTo(48 + w * 0.5, y - t * 0.72, 48 + w * 1.5, y - t * 0.5, 48 + w * 1.12, y - t * 0.2); g.bezierCurveTo(48 + w * 0.9, y - 2, 48 + w * 0.4, y, 48, y); g.fill();
  };
  tongue(1, '#f0702ad0', 3); tongue(0.82, '#ff9c3a', 1.5); tongue(0.58, '#ffcf6e', 1.5); tongue(0.32, '#fff6dc', 1.5);
  halo.className = 'halo';
  root.append(halo, fire);
  if (!calm()) {
    fire.animate([{ transform: 'none' }, { transform: 'scale(.94, 1.07) skewX(2deg)' }, { transform: 'scale(1.04, .95) skewX(-2deg)' }, { transform: 'scale(.97, 1.03) skewX(1deg)' }, { transform: 'none' }], { duration: 1150, iterations: Infinity, easing: 'ease-in-out' });
    halo.animate([{ opacity: 0.85 }, { opacity: 1 }, { opacity: 0.8 }, { opacity: 0.95 }, { opacity: 0.85 }], { duration: 1700, iterations: Infinity });
  }
  return { root, grow: (k: number) => { root.style.transform = `scale(${0.34 + 0.66 * k})`; } };
}

/** The traveller on the last rise before the land ahead, seen from behind and dark against it, one hand up to carry the fire. */
export function traveller(): HTMLCanvasElement {
  const [c, g] = sheet(200, 280), fill = (col: string, draw: () => void) => { g.fillStyle = col; g.beginPath(); draw(); g.fill(); };
  const cloak = (d: number) => { // hood, shoulders and a cloak the wind takes to the right
    g.moveTo(96 + d, 24); g.bezierCurveTo(76 + d, 34, 72 + d, 62, 78 + d, 80); g.bezierCurveTo(60 + d, 92, 56 + d, 118, 58 + d, 146); g.bezierCurveTo(58 + d, 184, 48 + d, 220, 40 + d, 250);
    g.lineTo(58 + d, 244); g.lineTo(70 + d, 256); g.lineTo(90 + d, 247); g.lineTo(106 + d, 258); g.lineTo(126 + d, 246); g.lineTo(142 + d, 252); g.quadraticCurveTo(160 + d, 238, 184 + d, 236);
    g.bezierCurveTo(158 + d, 208, 146 + d, 172, 142 + d, 138); g.bezierCurveTo(142 + d, 112, 134 + d, 92, 118 + d, 80); g.bezierCurveTo(126 + d, 58, 118 + d, 34, 104 + d, 28); g.quadraticCurveTo(102 + d, 18, 92 + d, 12); g.quadraticCurveTo(98 + d, 18, 96 + d, 24);
  };
  const arm = (d: number) => { g.moveTo(70 + d, 100); g.quadraticCurveTo(44 + d, 100, 30 + d, 78); g.lineTo(18 + d, 74); g.lineTo(22 + d, 84); g.quadraticCurveTo(34 + d, 118, 66 + d, 132); };
  fill('#120c1a', () => { g.rect(78, 236, 13, 40); g.rect(108, 236, 13, 40); });
  fill('#ffb765', () => cloak(-2.5)); fill('#ffb765', () => arm(-1.5)); // the fire's light along one side
  fill('#3a1520', () => cloak(0)); fill('#2c111c', () => arm(1.5));
  g.globalCompositeOperation = 'source-atop';
  const warm = g.createRadialGradient(24, 62, 4, 24, 62, 120); warm.addColorStop(0, '#ff9c4ab0'); warm.addColorStop(0.5, '#e0602840'); warm.addColorStop(1, '#e0602800');
  g.fillStyle = warm; g.fillRect(0, 0, 200, 280);
  g.strokeStyle = '#1a0b1480'; g.lineWidth = 3; g.lineCap = 'round';
  for (const [x, a, b] of [[84, 100, 70], [100, 108, 94], [116, 104, 124], [130, 120, 152]]) { g.beginPath(); g.moveTo(x, a); g.quadraticCurveTo(x + 2, 180, b, 244); g.stroke(); }
  c.className = 'who';
  return c;
}
