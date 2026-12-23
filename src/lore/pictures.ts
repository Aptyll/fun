import type { Page } from './pages';

const WINDOWS = [[52, 122], [96, 134], [86, 102], [128, 112], [122, 76], [160, 88], [172, 128], [202, 106], [236, 128], [148, 54], [190, 70]];
/** Uneven strokes of crayon over a shape. */
const strokes = (n: number, at: (k: number) => string) => Array.from({ length: n }, (_, k) => `<path d="${at(k)}"/>`).join('');

/** Drawings in the book, as markup. */
export const PICTURES: Record<NonNullable<Page['picture']>, string> = {
  hill: `<svg viewBox="0 0 280 160" role="img" aria-label="A child’s drawing of a dark hill with a light in every window">
    <defs><clipPath id="hill"><path d="M4 158 L6 112 Q38 96 66 92 Q88 60 116 40 Q146 22 168 38 Q196 58 222 88 Q250 96 276 118 L276 158 Z"/></clipPath>
      <filter id="wax" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter></defs>
    <g filter="url(#wax)" fill="none" stroke-linecap="round">
      <g clip-path="url(#hill)" stroke="#2c2a44" stroke-width="7">${strokes(44, (k) => `M${-60 + k * 8} 166 L${-10 + k * 8 + (k % 3) * 5} ${14 + (k % 4) * 3}`)}</g>
      <path d="M4 158 L6 112 Q38 96 66 92 Q88 60 116 40 Q146 22 168 38 Q196 58 222 88 Q250 96 276 118" stroke="#1d1b30" stroke-width="4"/>
      <path d="M150 34 Q132 52 140 66 Q158 80 142 98 Q116 118 110 156" stroke="#8a7a6a" stroke-width="3" stroke-dasharray="7 5"/>
      ${WINDOWS.map(([x, y], i) => `<path d="M${x - 9} ${y - 7} L${x} ${y - 16} L${x + 9} ${y - 7}" stroke="#6a4034" stroke-width="3"/><path d="M${x - 5} ${y - 4 + (i % 2)} h10 v3 h-10 v3 h10 v3 h-10" stroke="#f2b41e" stroke-width="4"/>`).join('')}
      <g stroke="#a8322a" stroke-width="3"><circle cx="149" cy="24" r="3.4"/><path d="M149 28 v9 M149 31 l-5 3 M149 31 l5 2 M149 37 l-3 6 M149 37 l4 6"/></g>
    </g></svg>`,
};
