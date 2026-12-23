import * as THREE from 'three';

/**
 * The land ahead as a traveller first sees it: far off, in its own colours, with one landmark standing against the light. It is painted
 * here while the hero is on the way, so it needs no download and can be shown before anything of the game has arrived.
 */
export const W = 1280, H = 720;

type G = CanvasRenderingContext2D;
type RGB = [number, number, number];
type Shape = (g: G, x: number, y: number, s: number) => void;

/** The same picture every time: a small random number generator. */
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a: number, b: number) => a + (b - a) * rnd();

export const sheet = (w: number, h: number) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return [c, c.getContext('2d', { willReadFrequently: w * h < 400000 })!] as const;
};

const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = ([r, g, b]: RGB, a = 1) => `rgb(${r | 0} ${g | 0} ${b | 0} / ${a})`;
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

/** What the brush holds: leaves from shade to light, a second kind of leaf, wood and stone, and cloth or metal that catches the eye. */
let brush: { leaf: RGB[]; other: RGB[]; body: RGB; bright: RGB } = { leaf: [], other: [], body: [0, 0, 0], bright: [0, 0, 0] };
/** Whether the great lamp of the land burns again. */
let awake = false;
/** Where the light stands, in pixels. */
let light = { x: 0, y: 0 };

/** Soft clouds as see-through white, from a few layers of blurred dots. */
export function clouds(w: number, h: number, grain: number, from = 0.42, to = 0.72): HTMLCanvasElement {
  const [c, g] = sheet(w, h);
  g.imageSmoothingQuality = 'high';
  for (let n = grain, a = 1; n < 90; n *= 2, a *= 0.55) {
    const m = Math.max(2, Math.round((n * h) / w)), [dots, d] = sheet(n + 2, m + 2), px = d.createImageData(n + 2, m + 2);
    for (let i = 0; i < px.data.length; i += 4) { px.data[i] = px.data[i + 1] = px.data[i + 2] = rnd() * 255; px.data[i + 3] = 255; }
    d.putImageData(px, 0, 0);
    g.globalAlpha = n === grain ? 1 : a * 0.6;
    g.drawImage(dots, 0.5, 0.5, n + 1, m + 1, 0, 0, w, h);
  }
  const all = g.getImageData(0, 0, w, h), D = all.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < D.length; i += 4) { lo = Math.min(lo, D[i]); hi = Math.max(hi, D[i]); }
  for (let i = 0; i < D.length; i += 4) { D[i + 3] = THREE.MathUtils.smoothstep((D[i] - lo) / (hi - lo), from, to) * 255; D[i] = D[i + 1] = D[i + 2] = 255; }
  g.putImageData(all, 0, 0);
  return c;
}

// ---------------------------------------------------------------- shapes, filled in one colour, standing on (x, y), `s` pixels high

const poly = (g: G, p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
/** The same, in shares of the shape's height. */
const cut = (g: G, x: number, y: number, s: number, p: number[]) => poly(g, p.map((v, i) => (i % 2 ? y - v * s : x + v * s)));
const line = (g: G, w: number, p: number[]) => { g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length > 4) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else g.lineTo(p[2], p[3]); g.stroke(); };
/** A clump of leaves in short dabs, lighter above and on the side of the light. */
const blob = (g: G, x: number, y: number, r: number, squash = 0.8, colours = brush.leaf) => {
  const side = Math.sign(light.x - x), dab = Math.max(1.4, r * 0.15), n = Math.round(16 + r * 1.1);
  for (let i = 0; i < n; i++) {
    const a = between(0, 6.283), d = Math.sqrt(i / n), dx = Math.cos(a) * d, dy = Math.sin(a) * d, k = THREE.MathUtils.clamp(0.42 - dy * 0.45 + dx * side * 0.25 + between(-0.22, 0.22) - (1 - i / n) * 0.18, 0, 1) * 2;
    g.fillStyle = css(k < 1 ? mix(colours[0], colours[1], k) : mix(colours[1], colours[2], k - 1));
    g.beginPath(); g.ellipse(x + dx * r, y + dy * r * squash, dab * between(0.9, 1.7), dab * between(0.55, 0.9), a + between(-0.6, 0.6), 0, 7); g.fill();
  }
};

const maple: Shape = (g, x, y, s) => {
  const lean = between(-0.12, 0.12) * s;
  line(g, s * 0.055, [x, y + 4, x + lean * 0.2, y - s * 0.3, x + lean, y - s * 0.62]);
  line(g, s * 0.03, [x + lean * 0.4, y - s * 0.35, x + s * 0.12, y - s * 0.45, x + s * 0.24, y - s * 0.6]);
  blob(g, x + lean, y - s * 0.68, s * 0.17); // the trunk always ends in leaves
  for (let i = 0; i < 9; i++) blob(g, x + lean + between(-0.33, 0.33) * s, y - s * between(0.58, 0.88), s * between(0.1, 0.19));
};
const fir: Shape = (g, x, y, s) => {
  g.beginPath(); g.moveTo(x, y - s);
  const steps = 7, side = (d: 1 | -1, i: number) => { const k = i / steps, w = s * 0.24 * k * between(0.85, 1.15); g.lineTo(x + d * w, y - s * (1 - k * 0.93)); g.lineTo(x + d * w * 0.55, y - s * (1 - k * 0.93) - s * 0.015); };
  for (let i = 1; i <= steps; i++) side(1, i);
  g.lineTo(x + s * 0.02, y - s * 0.07); g.lineTo(x + s * 0.02, y + 4); g.lineTo(x - s * 0.02, y + 4); g.lineTo(x - s * 0.02, y - s * 0.07);
  for (let i = steps; i >= 1; i--) { const k = i / steps, w = s * 0.24 * k * between(0.85, 1.15); g.lineTo(x - w * 0.55, y - s * (1 - k * 0.93) - s * 0.015); g.lineTo(x - w, y - s * (1 - k * 0.93)); }
  g.fill();
  const [shade, , snow] = brush.leaf, sunny = light.x > x ? 1 : -1;
  for (let i = 1; i <= steps; i++) for (let j = 0; j < 5; j++) {
    const k = i / steps, u = between(-0.9, 0.9), w = s * 0.2 * k;
    g.fillStyle = css(u * sunny > -0.25 ? mix(shade, snow, between(0.45, 1)) : mix(shade, snow, 0.22), 0.85);
    g.beginPath(); g.ellipse(x + u * w, y - s * (1 - k * 0.93) - s * 0.012 - (1 - Math.abs(u)) * s * 0.035, s * 0.03 * (0.5 + k), s * 0.009 * (0.6 + k), u * 0.5, 0, 7); g.fill();
  }
  g.fillStyle = css(brush.body);
};
const willow: Shape = (g, x, y, s) => {
  line(g, s * 0.07, [x, y + 4, x - s * 0.06, y - s * 0.3, x + s * 0.05, y - s * 0.66]);
  const leaves = rnd() < 0.4 ? brush.other : brush.leaf;
  for (let i = 0; i < 6; i++) blob(g, x + between(-0.28, 0.34) * s, y - s * between(0.66, 0.86), s * between(0.12, 0.2), 0.7, leaves);
  for (let i = 0; i < 44; i++) { g.strokeStyle = css(mix(leaves[0], leaves[1 + (i & 1)], rnd())); const a = between(-0.44, 0.5), top = 0.8 - Math.abs(a) * 0.45; line(g, s * between(0.007, 0.016), [x + a * s, y - top * s, x + a * s * 1.08, y - (top - 0.18) * s, x + a * s * 1.06, y - (top - between(0.2, 0.5)) * s]); }
  g.strokeStyle = css(brush.body);
};
const shards: Shape = (g, x, y, s) => {
  g.fillStyle = css(brush.leaf[0]);
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.2 + between(-0.06, 0.06), h = s * between(0.5, 1) * (1 - Math.abs(i - 2.5) * 0.13), w = s * between(0.045, 0.085), tx = x + Math.sin(a) * h, ty = y - Math.cos(a) * h; poly(g, [x + a * s * 0.2 - w, y + 6, x + a * s * 0.2 + w, y + 6, tx + w * 0.8, ty + h * 0.16, tx, ty, tx - w * 0.7, ty + h * 0.12]); const lit = light.x > x ? 1 : -1; g.fillStyle = css(mix(brush.leaf[1], brush.leaf[2], rnd() * 0.7), 0.75); poly(g, [x + a * s * 0.2 + w * lit * 0.1, y + 6, x + a * s * 0.2 + w * lit, y + 6, tx + w * lit * 0.75, ty + h * 0.14, tx, ty]); g.fillStyle = css(brush.leaf[0]); }
  g.fillStyle = css(brush.body);
};
const cap: Shape = (g, x, y, s) => {
  line(g, s * 0.09, [x, y + 4, x + s * 0.06, y - s * 0.4, x, y - s * 0.75]);
  const top = g.createLinearGradient(0, y - s, 0, y - s * 0.66); top.addColorStop(0, css(brush.other[2])); top.addColorStop(1, css(brush.other[0])); g.fillStyle = top;
  g.beginPath(); g.moveTo(x - s * 0.44, y - s * 0.66); g.bezierCurveTo(x - s * 0.36, y - s * 1.02, x + s * 0.34, y - s * 1.08, x + s * 0.46, y - s * 0.68); g.quadraticCurveTo(x, y - s * 0.8, x - s * 0.44, y - s * 0.66); g.fill();
  g.fillStyle = css(brush.body);
};
const pillar: Shape = (g, x, y, s) => cut(g, x, y, s, [-0.13, -0.05, -0.13, 0.08, -0.09, 0.1, -0.08, 0.84, -0.13, 0.88, -0.13, 0.95, 0.0, 1, 0.12, 0.93, 0.12, 0.88, 0.08, 0.84, 0.09, 0.1, 0.13, 0.08, 0.13, -0.05]);

/** The Gatewarden's arch on its cliff. */
const arch: Shape = (g, x, y, s) => {
  g.beginPath(); g.rect(x - s * 0.5, y - s * 0.72, s * 0.24, s * 0.8); g.rect(x + s * 0.26, y - s * 0.66, s * 0.24, s * 0.74); g.fill();
  g.beginPath(); g.moveTo(x - s * 0.58, y - s * 0.68); g.lineTo(x - s * 0.52, y - s * 0.86); g.lineTo(x - s * 0.3, y - s); g.lineTo(x + s * 0.2, y - s * 1.02); g.lineTo(x + s * 0.4, y - s * 0.92); g.lineTo(x + s * 0.57, y - s * 0.7); g.lineTo(x + s * 0.55, y - s * 0.62);
  g.lineTo(x + s * 0.27, y - s * 0.6); g.quadraticCurveTo(x, y - s * 0.92, x - s * 0.27, y - s * 0.6); g.lineTo(x - s * 0.56, y - s * 0.6); g.fill();
};
/** The great bell in its frame. */
const bell: Shape = (g, x, y, s) => {
  cut(g, x, y, s, [-0.52, -0.05, -0.44, -0.05, -0.37, 0.86, -0.45, 0.86]); cut(g, x, y, s, [0.52, -0.05, 0.44, -0.05, 0.37, 0.86, 0.45, 0.86]);
  cut(g, x, y, s, [-0.6, 0.84, 0.6, 0.84, 0.56, 0.93, 0.02, 1.0, -0.56, 0.93]); g.fillRect(x - s * 0.025, y - s * 0.86, s * 0.05, s * 0.14);
  g.fillStyle = css(brush.bright);
  g.beginPath(); g.moveTo(x - s * 0.24, y - s * 0.26); g.quadraticCurveTo(x - s * 0.15, y - s * 0.36, x - s * 0.14, y - s * 0.56); g.quadraticCurveTo(x - s * 0.12, y - s * 0.74, x, y - s * 0.75); g.quadraticCurveTo(x + s * 0.12, y - s * 0.74, x + s * 0.14, y - s * 0.56); g.quadraticCurveTo(x + s * 0.15, y - s * 0.36, x + s * 0.24, y - s * 0.26); g.fill();
  g.beginPath(); g.arc(x, y - s * 0.24, s * 0.05, 0, 7); g.fill();
};
/** A garden bridge between two terraces, with its lantern. */
const bridge: Shape = (g, x, y, s) => {
  g.beginPath(); g.moveTo(x - s * 1.5, y + 6); g.lineTo(x - s * 1.5, y - s * 0.3); g.lineTo(x - s * 0.95, y - s * 0.3); g.quadraticCurveTo(x, y - s * 0.92, x + s * 0.95, y - s * 0.3); g.lineTo(x + s * 1.5, y - s * 0.3); g.lineTo(x + s * 1.5, y + 6);
  g.lineTo(x + s * 0.72, y + 6); g.quadraticCurveTo(x, y - s * 0.86, x - s * 0.72, y + 6); g.fill();
  for (const k of [-0.95, -0.5, 0, 0.5, 0.95]) g.fillRect(x + k * s - s * 0.025, y - s * (0.79 - Math.abs(k) ** 2 * 0.32), s * 0.05, s * 0.2);
};
/** The sky-ship that lies in the dunes. */
const ship: Shape = (g, x, y, s) => {
  g.save(); g.translate(x, y); g.rotate(-0.13);
  g.beginPath(); g.moveTo(-s * 0.95, -s * 0.34); g.quadraticCurveTo(-s * 0.3, -s * 0.16, s * 0.5, -s * 0.24); g.quadraticCurveTo(s * 0.85, -s * 0.3, s * 1.06, -s * 0.5); g.quadraticCurveTo(s * 0.86, s * 0.02, s * 0.5, s * 0.22); g.lineTo(-s * 0.72, s * 0.22); g.closePath(); g.fill();
  line(g, s * 0.04, [-s * 0.18, 0, -s * 0.14, -s * 1.04]); line(g, s * 0.035, [s * 0.38, 0, s * 0.42, -s * 0.8]); line(g, s * 0.022, [s * 0.95, -s * 0.44, s * 1.3, -s * 0.62]);
  g.fillStyle = css(brush.bright);
  g.beginPath(); g.moveTo(-s * 0.12, -s * 1.0); g.quadraticCurveTo(s * 0.24, -s * 0.7, s * 0.26, -s * 0.36); g.quadraticCurveTo(s * 0.04, -s * 0.42, -s * 0.13, -s * 0.36); g.fill();
  g.beginPath(); g.moveTo(-s * 0.2, -s * 0.92); g.quadraticCurveTo(-s * 0.62, -s * 0.66, -s * 0.72, -s * 0.36); g.quadraticCurveTo(-s * 0.44, -s * 0.42, -s * 0.21, -s * 0.38); g.fill();
  g.beginPath(); g.moveTo(s * 0.44, -s * 0.76); g.quadraticCurveTo(s * 0.72, -s * 0.56, s * 0.74, -s * 0.36); g.lineTo(s * 0.44, -s * 0.34); g.fill();
  g.restore();
};
/** The giant crystal tree. */
const crystal: Shape = (g, x, y, s) => {
  line(g, s * 0.09, [x - s * 0.05, y + 6, x - s * 0.1, y - s * 0.3, x, y - s * 0.62]);
  for (const [a, b] of [[-0.42, 0.62], [0.4, 0.6], [-0.2, 0.86], [0.2, 0.84]]) line(g, s * 0.035, [x - s * 0.03, y - s * 0.4, x + a * s * 0.4, y - s * 0.5, x + a * s, y - b * s]);
  for (let i = 0; i < 120; i++) { const a = between(0, 6.283), d = Math.sqrt(rnd()), cx = x + Math.cos(a) * d * s * 0.52, cy = y - s * 0.76 + Math.sin(a) * d * s * 0.25, r = s * between(0.035, 0.085), t = between(0, 3); g.fillStyle = css(mix(brush.leaf[0], brush.leaf[2], THREE.MathUtils.clamp(0.5 - Math.sin(a) * d * 0.5 + between(-0.3, 0.3), 0, 1))); poly(g, [0, 1, 2, 3, 4].flatMap((k) => [cx + Math.cos(t + k * 1.257) * r * (k % 2 ? 0.75 : 1.2), cy + Math.sin(t + k * 1.257) * r * (k % 2 ? 0.7 : 1)])); }
};
/** One home of Hearthwick: two unequal hands of rope that curve toward each other, the round board between them, and the way through left open. `d` is the side of the larger hand. */
const hold = (g: G, x: number, y: number, s: number, d: 1 | -1) => {
  const { body, bright } = brush, straw = mix(body, bright, 0.36), at = (side: number, h: number, p: [number, number]): [number, number] => [x + side * p[0] * s, y - p[1] * s * h];
  const hand = (side: number, h: number) => {
    // from the outer foot over the back to the tip, and from the tip down the hollow of the hand; ropes run between the two
    const back: [number, number][] = [[1.04, -0.05], [1.3, 0.62], [0.86, 1.16], [0.2, 1.0]], palm: [number, number][] = [[0.3, -0.05], [0.42, 0.3], [0.44, 0.62], [0.24, 0.8]];
    const curve = (k: number) => back.map((p, i) => at(side, h, [p[0] + (palm[i][0] - p[0]) * k, p[1] + (palm[i][1] - p[1]) * k])), [p, q] = [curve(0), curve(1)];
    g.fillStyle = css(mix(body, straw, 0.35)); g.beginPath(); g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[2], ...p[3]); g.lineTo(...q[3]); g.bezierCurveTo(...q[2], ...q[1], ...q[0]); g.closePath(); g.fill();
    for (let i = 0; i <= 6; i++) { const c = curve(i / 6.4 + 0.03); g.strokeStyle = css(mix(straw, body, i / 8)); g.lineWidth = s * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(...c[0]); g.bezierCurveTo(...c[1], ...c[2], ...c[3]); g.stroke(); }
  };
  line(g, s * 0.03, [x - d * s * 0.05, y, x - d * s * 0.05, y - s * 0.62]);
  g.fillStyle = css(mix(body, bright, 0.7)); g.beginPath(); g.ellipse(x - d * s * 0.05, y - s * 0.66, s * 0.165, s * 0.185, 0, 0, 7); g.fill();
  g.strokeStyle = css(body); g.lineWidth = s * 0.03; g.stroke();
  hand(d, 1.0); hand(-d, 0.76);
  g.fillStyle = g.strokeStyle = css(body);
};
/** Hearthwick: its homes stand about the great lamp, which burns once it has been lit again. */
const village: Shape = (g, x, y, s) => {
  hold(g, x - s * 1.2, y, s * 0.72, -1); hold(g, x + s * 1.02, y, s * 0.56, 1);
  cut(g, x, y, s, [-0.2, -0.05, -0.14, 0.05, -0.05, 0.1, -0.035, 0.7, 0.035, 0.7, 0.05, 0.1, 0.14, 0.05, 0.2, -0.05]);
  cut(g, x, y, s, [-0.08, 0.68, -0.13, 0.9, 0.13, 0.9, 0.08, 0.68]); cut(g, x, y, s, [-0.18, 0.89, 0, 1.06, 0.18, 0.89]);
  if (!awake) return;
  const glow = g.createRadialGradient(x, y - s * 0.8, 0, x, y - s * 0.8, s * 1.5);
  for (const [k, a] of [[0, 0.9], [0.1, 0.5], [0.4, 0.16], [1, 0]]) glow.addColorStop(k, `rgb(255 190 92 / ${a})`);
  g.fillStyle = glow; g.fillRect(x - s * 1.5, y - s * 2.3, s * 3, s * 3);
  g.fillStyle = '#ffe3a0'; cut(g, x, y, s, [-0.055, 0.71, -0.095, 0.87, 0.095, 0.87, 0.055, 0.71]);
};

/** How a land is seen from afar. `far` is the line of its horizon: 0 to 1 over x, 0 to 1 up. */
interface Land { mark: Shape; /** Half as wide as this many times its height, if it needs more room than most. */ wide?: number; at: [x: number, size: number]; far: (x: number, row: number) => number; grow: Shape[]; crowd: number; near: Shape[]; light: [x: number, y: number, r: number]; disc?: number; drift: Drift; sky: [top: string, middle: string, low: string, glow: string]; leaf: string[]; other?: string[]; ground: [shade: string, light: string]; dark: string; bright: string }
export type Drift = 'leaf' | 'snow' | 'petal' | 'sand' | 'mote';

const wave = (x: number, row: number) => Math.sin(x * 5 + row * 2.3) * 0.5 + Math.sin(x * 11.3 + row * 5.1) * 0.25 + Math.sin(x * 23 + row) * 0.1;
/** Flat tops and steep sides. */
const mesas = (x: number, row: number) => { const v = Math.sin(x * 9 + row * 2.6) + Math.sin(x * 17 + row * 1.3) * 0.6; return THREE.MathUtils.smoothstep(v, -0.25, 0.1) * 0.55 + THREE.MathUtils.smoothstep(v, 0.75, 0.95) * 0.35 + wave(x * 3, row) * 0.03; };
const peaks = (x: number, row: number) => { let h = 0; for (const [c, w, t] of [[0.12, 0.2, 0.8], [0.3, 0.16, 0.6], [0.52, 0.26, 1], [0.76, 0.2, 0.75], [0.95, 0.17, 0.9]]) { const d = Math.abs(((x + row * 0.23) % 1.05) - c) / w; h = Math.max(h, t * (1 - d) + Math.sin(d * 21) * 0.03); } return h; };
const dunes = (x: number, row: number) => { const p = (x * 1.7 + row * 0.41) % 1; return (p < 0.68 ? THREE.MathUtils.smoothstep(p, 0, 0.7) : 1 - THREE.MathUtils.smoothstep(p, 0.66, 1)) * 0.55; };
const hills = (x: number, row: number) => 0.35 + wave(x, row) * 0.4;

export const VISTAS: Record<string, Land> = {
  autumn: { mark: arch, at: [0.66, 118], far: mesas, grow: [maple, maple, pillar], crowd: 11, near: [maple], light: [0.66, 0.5, 0.5], drift: 'leaf', sky: ['#33213f', '#8d4f68', '#e39a68', '#ffdca6'], leaf: ['#74281c', '#cf5a22', '#fbb045'], ground: ['#4b2b3a', '#d58a4c'], dark: '#22142a', bright: '#c9804a' },
  hearthwick: { mark: village, wide: 2.3, at: [0.665, 122], far: hills, grow: [maple], crowd: 7, near: [maple], light: [0.665, 0.5, 0.46], drift: 'leaf', sky: ['#262447', '#655a94', '#d3a09a', '#ffdfae'], leaf: ['#64301f', '#b8602b', '#efab4c'], ground: ['#3b3354', '#b08a7c'], dark: '#1b1732', bright: '#e8b070' },
  bellfrost: { mark: bell, at: [0.655, 132], far: peaks, grow: [fir], crowd: 24, near: [fir], light: [0.66, 0.46, 0.46], drift: 'snow', sky: ['#26346a', '#6a7fbd', '#e2b6c6', '#ffe9df'], leaf: ['#24405e', '#5c83a4', '#eef5ff'], ground: ['#5b6fa6', '#eef4ff'], dark: '#18224a', bright: '#c98a3c' },
  moonwater: { mark: bridge, at: [0.64, 92], far: hills, grow: [willow], crowd: 8, near: [willow], light: [0.64, 0.36, 0.5], disc: 0.105, drift: 'petal', sky: ['#0b1c36', '#22506f', '#7fb0c4', '#e4f2f6'], leaf: ['#123648', '#37808a', '#9adcc6'], other: ['#33306e', '#7a62b8', '#d3b4f0'], ground: ['#123546', '#63a3aa'], dark: '#0a182c', bright: '#e8d9a8' },
  reach: { mark: ship, at: [0.65, 150], far: dunes, grow: [], crowd: 0, near: [], light: [0.62, 0.5, 0.56], drift: 'sand', sky: ['#372c60', '#a5689a', '#f3b27a', '#ffe5ae'], leaf: ['#5a3a2a', '#a07038', '#e8b860'], ground: ['#91553c', '#f7cc84'], dark: '#2a1936', bright: '#4f9c98' },
  glasswood: { mark: crystal, at: [0.655, 235], far: hills, grow: [shards, cap, shards], crowd: 12, near: [shards], light: [0.655, 0.5, 0.46], drift: 'mote', sky: ['#0a1036', '#123f60', '#2f9f9e', '#a8f4e4'], leaf: ['#0e4458', '#27a39a', '#b4f8e2'], other: ['#8a4a1e', '#d98a3a', '#ffd488'], ground: ['#103250', '#35898c'], dark: '#080e2c', bright: '#ffd488' },
};
export const land = (id: string) => VISTAS[id] ?? VISTAS.autumn;

/** Paints the land called `id`. In the middle, low down, the ground stays dark and clear, for a small flame. */
export function paint(id: string, lit = false): HTMLCanvasElement {
  seed = 7; awake = lit;
  const L = land(id), [c, g] = sheet(W, H), [top, middle, low, shine] = L.sky.map(hex), [shade, sunny] = L.ground.map(hex), dark = hex(L.dark), leaf = L.leaf.map(hex), other = (L.other ?? L.leaf).map(hex), [lx, ly, lr] = L.light;
  light = { x: lx * W, y: ly * H };

  // the sky: dark above, where the name stands, and lightest behind the landmark
  const sky = g.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, css(top)); sky.addColorStop(0.55, css(middle)); sky.addColorStop(1, css(mix(middle, low, 0.8)));
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = (to: G, r: number, a: number, col = shine) => { const f = to.createRadialGradient(light.x, light.y, 0, light.x, light.y, r); f.addColorStop(0, css(col, a)); f.addColorStop(0.25, css(mix(col, low, 0.35), a * 0.62)); f.addColorStop(0.6, css(low, a * 0.2)); f.addColorStop(1, css(low, 0)); to.fillStyle = f; to.fillRect(0, 0, W, H); };
  glow(g, lr * W, 0.95);
  /** A bank of cloud or mist across the picture. */
  const bank = (col: RGB, grain: number, a: number, y: number, h: number, from?: number, to?: number) => {
    const t = clouds(320, 120, grain, from, to), q = t.getContext('2d')!, f = q.createLinearGradient(0, 0, 0, 120);
    q.globalCompositeOperation = 'source-in'; q.fillStyle = css(col); q.fillRect(0, 0, 320, 120);
    f.addColorStop(0, '#0000'); f.addColorStop(0.45, '#000'); f.addColorStop(1, '#0000');
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = f; q.fillRect(0, 0, 320, 120);
    g.globalAlpha = a; g.drawImage(t, 0, y, W, h); g.globalAlpha = 1;
  };
  bank(mix(middle, top, 0.5), 5, 0.55, -H * 0.1, H * 0.5); bank(mix(low, shine, 0.5), 4, 0.5, H * 0.08, H * 0.42, 0.5, 0.8); bank(mix(middle, low, 0.7), 7, 0.45, H * 0.2, H * 0.3, 0.46, 0.7);
  if (L.disc) { // a full moon
    const r = L.disc * H, { x, y } = light, f = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    f.addColorStop(0, '#fffdf2'); f.addColorStop(0.75, '#e6eff4'); f.addColorStop(1, '#c4d8e6'); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    bank(mix(low, middle, 0.4), 6, 0.6, y - r * 0.3, r * 1.9, 0.44, 0.7);
  }

  // rows of land, each a step darker than the one behind and rising out of its own mist
  const ROWS = 4;
  for (let row = 0; row < ROWS; row++) {
    const near = row / (ROWS - 1), base = H * (0.53 + row * 0.075), high = H * (0.23 - row * 0.05), air = mix(mix(middle, low, 0.55), dark, near * 0.25), haze = 0.72 - near * 0.42, thick = (col: RGB, k = haze) => mix(mix(col, dark, near * 0.34), air, k), [s, q] = sheet(W, H);
    const body = thick(shade), sun = thick(sunny);
    brush = { leaf: leaf.map((v) => thick(v, haze * 0.8)), other: other.map((v) => thick(v, haze * 0.8)), body: thick(mix(shade, dark, 0.55)), bright: thick(hex(L.bright), haze * 0.6) };
    const height = (x: number) => base - high * Math.max(0, L.far(x / W, row)) * (row > 1 ? 0.5 : 1) - wave((x / W) * 3, row) * 3;
    q.fillStyle = css(body); q.beginPath(); q.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) q.lineTo(x, height(x) + between(-1, 1));
    q.lineTo(W, H); q.fill();
    // brush strokes along the ground, bright on slopes that face the light
    q.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 420; i++) {
      const x = rnd() * W, y = height(x), slope = (height(x + 9) - height(x - 9)) / 18, toward = THREE.MathUtils.clamp(0.42 + slope * Math.sign(x - light.x) * -1.1 - Math.abs(x - light.x) / W * 0.45, 0, 1), down = rnd() ** 1.7 * H * 0.13;
      q.strokeStyle = css(mix(body, sun, toward * between(0.5, 1.1)), 0.34 * (1 - down / (H * 0.16)));
      const w = between(14, 60); line(q, between(2, 7), [x - w / 2, y + down - slope * w / 2, x, y + down + between(-2, 2), x + w / 2, y + down + slope * w / 2]);
    }
    q.globalCompositeOperation = 'source-over';
    if (row === 2) { // the landmark stands in the light, with nothing beside it
      const [mx, ms] = L.at, x = mx * W, y = Math.max(height(x - ms * 0.4), height(x + ms * 0.4), height(x)) + 5;
      q.fillStyle = css(body); q.beginPath(); q.moveTo(x - ms * 2.4, H); q.bezierCurveTo(x - ms * 1.7, y + ms * 0.2, x - ms, y, x, y); q.bezierCurveTo(x + ms, y, x + ms * 1.7, y + ms * 0.2, x + ms * 2.4, H); q.fill();
      const ink = brush, draw = (col: RGB, bright: RGB, dy: number) => { seed = 99; q.fillStyle = q.strokeStyle = css(col); brush = { ...ink, body: col, bright }; L.mark(q, x, y + dy, ms); };
      draw(mix(sun, shine, 0.55), mix(sun, shine, 0.7), -2.5); draw(mix(ink.body, dark, 0.25), ink.bright, 0); brush = ink;
      // the ground in front covers its feet
      if (L.drift === 'sand') { q.fillStyle = css(body); q.beginPath(); q.ellipse(x, y + ms * 0.2, ms * 1.7, ms * 0.17, 0, 0, 7); q.fill(); }
      for (let i = 0; i < ms * (L.wide ?? 1.5); i++) {
        const fx = x + between(-1, 1) * ms * (L.wide ?? (L.mark === crystal ? 0.7 : 1.75)), lift = y + ms * 0.04 + Math.max(0, Math.abs(fx - x) / ms - (L.wide ? 1.5 : 0.6)) ** 2 * ms * 0.12, tone = mix(body, sun, between(0.05, 0.75));
        q.fillStyle = q.strokeStyle = css(tone);
        if (L.drift === 'snow' || L.drift === 'sand') { q.beginPath(); q.ellipse(fx, lift + between(2, 10), between(8, 30), between(3, 8), 0, 0, 7); q.fill(); }
        else line(q, between(1.2, 2.6), [fx, lift + 5, fx + between(-2, 2), lift - 2, fx + between(-4, 5), lift - between(3, 11)]);
      }
    }
    q.fillStyle = q.strokeStyle = css(brush.body);
    if (row > 0 && L.grow.length) for (let i = 0; i < L.crowd * (row === 1 ? 1.4 : 1); i++) {
      const x = rnd() * W, clear = Math.abs(x - L.at[0] * W) < L.at[1] * (L.wide ?? (row === 1 ? 0.75 : 1.5)) || (row === 3 && Math.abs(x - W / 2) < 230);
      q.fillStyle = q.strokeStyle = css(brush.body);
      if (!clear) L.grow[i % L.grow.length](q, x, height(x) + 4, (26 + row * 26) * between(0.75, 1.3));
    }
    // the light washes over what is near it, and mist gathers at the foot
    q.globalCompositeOperation = 'source-atop';
    glow(q, W * 0.3, 0.34 - row * 0.07);
    const foot = q.createLinearGradient(0, base - high * 0.4, 0, base + H * 0.16); foot.addColorStop(0, css(air, 0)); foot.addColorStop(1, css(mix(air, low, 0.5), 0.66 - row * 0.13)); q.fillStyle = foot; q.fillRect(0, 0, W, H);
    g.drawImage(s, 0, 0);
    bank(mix(mix(middle, low, 0.7), shine, 0.18), 5 + row, 0.62 - row * 0.1, base - H * 0.06, H * 0.22, 0.4, 0.75);
  }

  // a dark, clear place for a small flame, and the ground it stands over: the darkest row, framing both sides
  const still = g.createLinearGradient(0, H * 0.56, 0, H * 0.86); still.addColorStop(0, css(dark, 0)); still.addColorStop(1, css(dark, 0.7)); g.fillStyle = still; g.fillRect(0, 0, W, H);
  const front = mix(dark, shade, 0.12), edge = (x: number) => H * (0.85 + 0.03 * wave(x / W, 9)) - H * 0.4 * Math.abs(x / W - 0.5) ** 2;
  const g0 = g.createLinearGradient(0, H * 0.74, 0, H); g0.addColorStop(0, css(mix(dark, shade, 0.34))); g0.addColorStop(0.5, css(front)); g0.addColorStop(1, css(mix(front, [10, 6, 16], 0.3))); g.fillStyle = g0;
  g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, edge(x) + between(-1.5, 1.5)); g.lineTo(W, H); g.fill();
  for (let i = 0; i < 260; i++) { const x = rnd() * W, d = rnd() ** 2 * H * 0.1; g.strokeStyle = css(mix(front, shade, between(0.2, 0.6)), 0.3); line(g, between(2, 6), [x, edge(x) + d + 4, x + between(12, 46), edge(x + 30) + d + 4]); }
  brush = { leaf: leaf.map((v, i) => mix(v, dark, 0.8 - i * 0.12)), other: other.map((v, i) => mix(v, dark, 0.8 - i * 0.12)), body: front, bright: front };
  g.fillStyle = g.strokeStyle = css(front);
  seed = 41;
  if (L.near.length) for (const [x, s] of [[0.02, 330], [0.115, 210], [0.93, 215], [0.99, 350]]) { g.fillStyle = g.strokeStyle = css(front); L.near[0](g, x * W, edge(x * W) + 8, s); }
  return c;
}

/** One thing that drifts through the air of a land. */
export function flake(kind: Drift): HTMLCanvasElement {
  const [c, g] = sheet(48, 48), pick = <T,>(...o: T[]) => o[Math.floor(rnd() * o.length)];
  g.translate(24, 24);
  if (kind === 'leaf') { g.fillStyle = pick('#e8792c', '#f0a53a', '#c9481f', '#e2902e'); g.beginPath(); g.moveTo(-20, 2); g.quadraticCurveTo(-6, -15, 18, -3); g.quadraticCurveTo(2, 13, -20, 2); g.fill(); g.strokeStyle = '#7a2c14a0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-22, 3); g.quadraticCurveTo(-2, -1, 14, -3); g.stroke(); }
  else if (kind === 'petal') { g.fillStyle = pick('#e9aedb', '#c9a6f0', '#f6d3e6'); g.beginPath(); g.moveTo(-14, 0); g.bezierCurveTo(-6, -14, 14, -12, 15, 1); g.bezierCurveTo(8, 9, -6, 9, -14, 0); g.fill(); }
  else {
    const col: RGB = kind === 'snow' ? [240, 246, 255] : kind === 'sand' ? [255, 222, 160] : pick<RGB>([130, 240, 235], [255, 206, 120]), f = g.createRadialGradient(0, 0, 0, 0, 0, 20);
    f.addColorStop(0, css(col, kind === 'sand' ? 0.8 : 1)); f.addColorStop(kind === 'mote' ? 0.15 : 0.3, css(col, kind === 'mote' ? 0.6 : 0.8)); f.addColorStop(1, css(col, 0));
    g.fillStyle = f; if (kind === 'sand') g.scale(1.15, 0.28); g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill();
  }
  return c;
}
