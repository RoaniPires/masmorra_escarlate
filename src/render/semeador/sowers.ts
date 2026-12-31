import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { sculptSower } from "./sculpture";
import { createMaterials } from "./motion";

/** Alive and dying, on the screen at the same time. */
const MAX = 12;
const FLASH_TIME = 0.09;
/** Seconds the sac takes to burst and crumble. */
const DEATH_TIME = 2.4;
/** Seconds before the shot at which the sac starts to swell. */
const CHARGE_TIME = 0.8;
/** Seconds of the recoil after the shot. */
const RECOIL_TIME = 0.2;
/** Fraction of the animation at which the blob comes out (it is in the motion file). */
const SHOT_AT = 0.65;
const TURN_SPEED = 8;

interface Sower {
  x: number;
  z: number;
  heading: number;
  seed: number;
  lastHealth: number;
  flash: number;
  attack: number;
  death: number;
  walking: number;
}

/** Draws all the sowers. Returns the function that updates them every frame. */
export function createSowers(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { body, shadow } = createMaterials(clock, environment);
  const geometry = sculptSower();
  const state = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const flash = new InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aState", state);
  geometry.setAttribute("aFlash", flash);
  const mesh = new InstancedMesh(geometry, body, MAX);
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const alive = new Map<object, Sower>();
  let dying: Sower[] = [];
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const size = new Vector3(1, 1, 1);

  function draw(i: number, s: Sower): void {
    matrix.compose(spot.set(s.x, 0, s.z), rotation.setFromAxisAngle(axis, s.heading), size);
    mesh.setMatrixAt(i, matrix);
    state.setXYZW(i, s.seed, s.attack, s.death, s.walking);
    flash.setX(i, s.flash > 0 ? 1 : 0);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const gone = new Set(alive.keys());
    let i = 0;

    for (const entity of world.with("seeding", "position", "velocity", "health")) {
      if (i >= MAX) break;
      gone.delete(entity);
      const { seeding, position, velocity, health } = entity;
      let s = alive.get(entity);
      if (!s) {
        s = { x: 0, z: 0, heading: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, attack: 0, death: 0, walking: 1 };
        alive.set(entity, s);
      }
      s.x = position.x;
      s.z = position.z;
      // Always facing the player, with its eyes on them.
      if (player) {
        const target = Math.atan2(player.position.x - position.x, player.position.z - position.z);
        s.heading += Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading)) * Math.min(1, dt * TURN_SPEED);
      }
      // The animation follows the clock of the shot: it swells before it and recoils right after.
      const sinceShot = seeding.interval - seeding.timeLeft;
      if (seeding.timeLeft < CHARGE_TIME) s.attack = ((CHARGE_TIME - seeding.timeLeft) / CHARGE_TIME) * SHOT_AT;
      else if (sinceShot < RECOIL_TIME) s.attack = SHOT_AT + (sinceShot / RECOIL_TIME) * (1 - SHOT_AT);
      else s.attack = 0;
      s.walking += ((Math.hypot(velocity.x, velocity.z) > 0.5 ? 1 : 0) - s.walking) * Math.min(1, dt * 6);
      s.flash = health.remaining < s.lastHealth ? FLASH_TIME : Math.max(0, s.flash - dt);
      s.lastHealth = health.remaining;
      draw(i, s);
      i += 1;
    }

    // Only whoever really died bursts: when the match restarts, all vanish at once.
    const someDied = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "sower");
    for (const entity of gone) {
      const s = alive.get(entity);
      alive.delete(entity);
      if (s && someDied) dying.push({ ...s, attack: 0, flash: 0, walking: 0 });
      else dying = [];
    }
    for (const s of dying) s.death += dt / DEATH_TIME;
    dying = dying.filter((s) => s.death < 1);
    for (const s of dying) {
      if (i >= MAX) break;
      draw(i, s);
      i += 1;
    }

    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    state.needsUpdate = true;
    flash.needsUpdate = true;
  };
}
