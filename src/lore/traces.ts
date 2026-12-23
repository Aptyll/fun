import * as THREE from 'three';
import { peopleHome } from '../quests/hearthwick';
import { PropGlow, Shine } from '../props/glow';
import { social } from '../social/social';
import type { Errand, Here } from '../quests/quests';
import { showPage } from '../ui/book';
import { BLOCKERS, heightAt } from '../world/layout';
import { pagesFound } from './found';
import type { PageId } from './pages';

type Spot = [x: number, z: number];
/** Something to read on a map. */
export interface Trace {
  page: PageId; at: Spot;
  /** Metres above the ground, for the glint on it. */ height: number;
  /** What the hero does, as a short order. */ label: string;
  reach?: number;
}

/** What people left behind on a map, and how it changes once they are home. Things that never change are built with the map; the rest is built here. */
export interface TracePlan {
  finds: Trace[];
  /** Builds what depends on whether the village's people are back. Asked once, as the hero arrives. */
  settle(home: boolean): { solid: THREE.Object3D; /** Where nobody can walk while it stands. */ stops?: { x: number; z: number; r: number }[]; /** Flames: x, metres above the ground, z. */ candles?: [number, number, number][] };
}

const GLINT = new THREE.Color(1.0, 0.72, 0.34), CANDLE = new THREE.Color(1.0, 0.56, 0.2);

/** Lays out what there is to find on the map being played, and opens the book when the hero reads something. */
export function leaveTraces({ world, hero, fight, log, talk, pipe, fx }: Here): Errand {
  const plan = world.map.traces!, home = peopleHome(log, world.map.id); // the village's people are back
  const { solid, stops = [], candles = [] } = plan.settle(home), glow = new PropGlow(pipe);
  world.solid.add(solid);
  fx.add(glow.mesh);
  BLOCKERS.push(...stops);
  const at = (x: number, up: number, z: number) => new THREE.Vector3(x, heightAt(x, z) + up, z);
  const glints = plan.finds.map(({ at: [x, z], height }) => glow.add(Shine.Halo, at(x, height, z), GLINT, 0.4));
  const flames = candles.flatMap(([x, y, z]) => [glow.add(Shine.Halo, at(x, y, z), CANDLE, 0.8), glow.add(Shine.Pool, at(x, y - 0.22, z), CANDLE, 1.1)]);
  const danger = () => fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep); // nobody reads in a fight
  for (const { page, at: [x, z], height, label, reach } of plan.finds) {
    talk.offer({ at: at(x, 0, z), height: height + 0.1, reach, label: () => (danger() || social.showing === 'sit' ? '' : label), run: () => showPage(page) });
  }
  return {
    folk: [],
    update(_, t) {
      plan.finds.forEach(({ page }, i) => { glints[i].power = pagesFound.has(page) ? 0 : 0.42 + 0.3 * Math.sin(t * 2.1 + i * 1.7); });
      flames.forEach((f, i) => { f.power = (i % 2 ? 0.5 : 0.75) * (0.9 + 0.1 * Math.sin(t * 9 + i + Math.sin(t * 5.3) * 2)); });
      glow.update();
    },
    dispose() { glow.dispose(); }, // the rest goes with the world
  };
}
