import * as THREE from 'three';
import { U } from '../render/material';
import type { SunShadow } from '../render/shadow';
import type { View } from '../scenes/stage';
import { heightAt } from '../world/layout';
import { wrap } from './ease';

const DIST = 33;
/** Nothing nearer than this many metres is drawn. Scenes come closer than the game ever does. */
const NEAR = 4;
/** The usual angle down at the ground, and the one while the gear screen is open: lower, to see the hero and not the hood. */
const PITCH = THREE.MathUtils.degToRad(47), CLOSE = THREE.MathUtils.degToRad(36);

/** Where the camera looks when the hero stands at height `y`: level with the main ground of a map, and following them well above or below it. */
const eyeline = (y: number) => 0.8 + y * THREE.MathUtils.smoothstep(Math.abs(y), 1.5, 3);

/** What the camera follows. */
interface Followed { readonly pos: THREE.Vector3; readonly vel: THREE.Vector3; heading: number; readonly doing: unknown }

/** The player's eye: follows the hero, comes close for the gear screen, and gives way to the title and to story scenes. */
export class Eye {
  readonly focus = new THREE.Vector3();
  /** What the picture is centred on after the last `aim`. */
  readonly look = new THREE.Vector3();
  /** Small push from hits. */
  readonly kick = new THREE.Vector3();
  zoom = 1;
  /** The zoom the player chose with the wheel. */
  chosen = 1;
  /** Whoever the hero is in conversation with: the camera comes closer and shows both above the window. */
  partner: THREE.Vector3 | null = null;
  /** The camera of the title or of a scene, and how much of it is mixed in. */
  intro: { view: Partial<View> & Pick<View, 'x' | 'y' | 'z' | 'zoom' | 'pitch'>; share: number } | null = null;
  /** How soft what is not in focus looks, and the distance that is sharp. Only scenes set it. */
  soft = 0; sharp = 10;
  private pitch = PITCH;

  constructor(private camera: THREE.PerspectiveCamera, private shadow: SunShadow) {}

  /** Looks straight at a place on the ground, without gliding there. */
  jump(x: number, z: number, ground = heightAt(x, z)) { this.focus.set(x, eyeline(ground), z); }

  /** Where something standing on the ground is on the page, in pixels: about its middle. */
  spot(p: THREE.Vector3) {
    const v = p.clone().setY(p.y + 0.9).project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  /** Angle down at the ground in degrees, or the usual one. */
  tilt(degrees?: number) { this.pitch = degrees ? THREE.MathUtils.degToRad(degrees) : PITCH; }

  /** Half the height of the picture in metres, at this zoom. */
  reach(zoom: number) { return DIST * zoom * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)); }

  /** Mouse wheel. */
  scroll(by: number) { this.chosen = THREE.MathUtils.clamp(this.chosen * Math.exp(by * 0.001), 0.5, 1.35); }

  /** Glides after the hero. `lean` moves the picture towards a boss, `screen` is the gear screen, `event` a world event that wants to be seen whole. */
  follow(dt: number, hero: Followed, lean: THREE.Vector3, screen: { readonly open: boolean; readonly cover: number }, event = { x: 0, z: 0, back: 0 }) {
    const { focus, camera } = this, k = 1 - Math.exp(-7 * dt);
    // with the gear screen open the hero stands close, in the part of the picture it leaves free, facing the player
    const { partner } = this, near = screen.open ? 0.34 : partner ? Math.min(this.chosen, 0.5) : this.chosen * (1 + event.back), aside = screen.open ? screen.cover * DIST * near * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect : 0;
    if (screen.open && !hero.doing) hero.heading += wrap(0.3 - hero.heading) * k;
    let x = hero.pos.x + hero.vel.x / 7 + (screen.open ? aside : lean.x + event.x), z = hero.pos.z + hero.vel.z / 7 + (screen.open ? 0 : lean.z + event.z);
    if (partner) { // both in the upper half of the picture, clear of the window, and looking at each other
      const dx = partner.x - hero.pos.x, dz = partner.z - hero.pos.z;
      if (!hero.doing) hero.heading += wrap(Math.atan2(dx, dz) - hero.heading) * k;
      x = hero.pos.x + dx / 2; z = hero.pos.z + dz / 2 + 2.1;
    }
    focus.x += (x - focus.x) * k;
    focus.z += (z - focus.z) * k;
    focus.y += (eyeline(hero.pos.y) - focus.y) * k;
    this.zoom += (near - this.zoom) * k;
    this.pitch += ((screen.open ? CLOSE : PITCH) - this.pitch) * k;
  }

  /** Puts the camera, and the ground the sun's shadow covers, where the eye is now. */
  aim() {
    const { camera, look, intro } = this;
    let d = DIST * this.zoom, tilt = this.pitch, turn = 0;
    look.copy(this.focus);
    if (intro) {
      const { view, share: k } = intro;
      look.lerp(new THREE.Vector3(view.x, view.y, view.z), k);
      d += (DIST * view.zoom - d) * k;
      tilt += (view.pitch - tilt) * k;
      turn = (view.yaw ?? 0) * k;
    }
    this.soft = (intro?.view.soft ?? 0) * (intro?.share ?? 0);
    this.sharp = d - (intro?.view.far ?? 0);
    const near = intro ? THREE.MathUtils.clamp(d * 0.2, 0.2, NEAR) : NEAR;
    if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
    camera.position.set(look.x + Math.sin(turn) * Math.cos(tilt) * d, look.y + Math.sin(tilt) * d, look.z + Math.cos(turn) * Math.cos(tilt) * d);
    camera.lookAt(look);
    camera.position.add(this.kick);
    camera.updateMatrixWorld();
    this.shadow.aim(look, U.uSunDir.value);
  }
}
