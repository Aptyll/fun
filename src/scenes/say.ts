import type { Actor } from './actors';

/** Seconds a line has to stay for everybody to read it, without hurry. */
export const reading = (text: string) => Math.max(1.8, 1.1 + text.length * 0.058);

export interface Said { t: number; for: number; text: string; by?: Actor; /** When it is gone. */ end: number }

/** Lines one after another: how long to wait before each, who says it (null is the story itself), and the words. Shots and gestures hang on their `t` and `end`. */
export function say(lines: [number, Actor | null, string][]): Said[] {
  let t = 0;
  return lines.map(([wait, by, text]) => { const from = t + wait, long = reading(text); t = from + long; return { t: from, for: long, text, by: by ?? undefined, end: t }; });
}
