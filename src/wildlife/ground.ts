import { edgeDist, heightAt, pathDist, SHEET, TELEPORTER } from '../world/layout';

/** Where small feet rest: on top of the paving, not in it. */
export const footing = (x: number, z: number) => {
  const d = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
  if (d < 2.7) return heightAt(...TELEPORTER) + (d < 1.1 ? 0.5 : 0.62);
  return Math.max(SHEET, heightAt(x, z) + (pathDist(x, z) < 0 ? 0.075 : 0.015));
};
export const safe = (x: number, z: number, room = 1) => edgeDist(x, z) > room;
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Beyond this distance from the hero nothing is moved or drawn. The camera sees about 20 m at its widest, and a little more up the screen. */
export const NEAR = 34;

/** Someone who may frighten animals. */
export interface Walker { x: number; z: number; /** Metres per second. */ speed: number }
