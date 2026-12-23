import type { Music } from '../audio/music';
import type { BossFights } from '../boss';
import { bossEvents, type BossEvent } from '../boss/events';
import { FREED } from '../boss/snuffer/tuning';
import type { Hero } from '../hero/hero';
import { found } from '../props/found';
import type { Pipeline } from '../render/pipeline';
import type { Assets } from '../world/assets';
import type { World } from '../world/world';
import { villageLit } from '../quests/villages';
import { afterwards, ending, type GreatLamp, LAMP } from './ending';
import { fetchHearth, forgetHearth } from './hearth';
import { homecoming } from './homecoming';
import { opening } from './opening';
import { seen } from './seen';
import type { Stage } from './stage';

/** What the storyline needs from the game. The getters stand for what changes with the map or is made later. */
export interface Telling {
  A: Assets; pipe: Pipeline; hero: Hero; boss: BossFights;
  readonly world: World; readonly stage: Stage; readonly music: Music;
}

const ofSnuffer = (e: Event) => (e as BossEvent).detail.boss === 'snuffer';

/** When the opening, the lighting of a village's lamp and the ending play. The ending follows the last fight, and waits by the great lamp for a player who left before it. */
export class Storyline {
  /** The great lamp at the end of the road, once it has been opened. */
  lamp: GreatLamp | null = null;
  private owed = false;
  private at = ''; // the map whose music has been asked for

  constructor(private telling: Telling) {}

  /** Call once there is music: from then on the ending follows the last fight. */
  begin() {
    bossEvents.addEventListener('calm', (e) => { if (ofSnuffer(e)) this.telling.music.prepare('ending'); });
    bossEvents.addEventListener('end', (e) => { if (ofSnuffer(e) && !seen.has('ending')) void this.playEnding(); });
  }

  /** Call when a map has its boss: whoever has seen the ending finds the lamp burning, and whoever missed it can still go there. */
  arrive() {
    const { A, pipe, world: here } = this.telling, freed = here.map.id === 'glasswood' && found.has(FREED);
    this.owed = freed && !seen.has('ending');
    if (freed && !this.owed) void this.openLamp().then(() => { if (here === this.telling.world) afterwards({ A, world: here, pipe }, this.lamp); });
  }

  openLamp = async () => { this.lamp = await this.telling.boss.finale(); };

  /** `remember` is off when someone only wants to look at it. */
  async playEnding(remember = true) {
    const { music, stage } = this.telling;
    this.owed = false;
    music.prepare('ending');
    await Promise.all([this.openLamp(), stage.close()]);
    await music.scene('ending'); // so the first step falls on the first beat
    await stage.play(ending(() => this.lamp));
    if (remember) seen.add('ending');
    void music.scene(null);
  }

  /** The hero lights the great lamp of the village here. A village without a scene of its own wakes by itself. */
  async light() {
    const { music, stage, world } = this.telling, village = world.village!;
    if (world.map.id !== 'hearthwick') { village.relight(); return; }
    village.at(0); // the scene keeps its time from here on
    music.prepare('relight');
    await stage.close();
    await music.scene('relight');
    await stage.play(homecoming);
    void music.scene(null);
  }

  /** While the player reads the title: fetches the village a new game opens in. */
  prepare() { if (!seen.has('opening')) void fetchHearth().catch(() => {}); }

  /** Plays the opening, unless this player has seen it. */
  async open() {
    if (seen.has('opening')) return;
    seen.add('opening');
    const { stage } = this.telling;
    void stage.close();
    await Promise.race([fetchHearth().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]); // on a very slow line the scene goes on without the village
    await stage.play(opening);
    forgetHearth();
  }

  /** Call every frame while nothing else has the screen. */
  update() {
    const { hero: { pos }, world: { map: { id } }, music } = this.telling;
    if (id !== this.at && music.ready) { this.at = id; if (id === 'hearthwick' && !villageLit(id)) music.prepare('relight'); }
    if (this.owed && Math.hypot(pos.x - LAMP.x, pos.z - LAMP.z) < 7) void this.playEnding();
  }
}
