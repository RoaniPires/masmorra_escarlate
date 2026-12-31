import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { createScarabs as buildScarabs } from "./sculpture";
import { randomBetween } from "../math";

/** How many fit on the screen at once. */
const MAX = 4;
/** Seconds of the shove and of the shovel falling. */
const SHOVE_TIME = 0.55;
const FALL_TIME = 1.4;
/** Seconds to curl the legs, tip onto its back and turn to ash. */
const DEATH_TIME = 1.8;
const TURN_SPEED = 10;

interface Beetle { x: number; z: number; death: number; heading: number; seed: number; walking: number; shove: number; cooldown: number; wounded: number; broken: number; flash: number; hitX: number; hitY: number; hadShovel: boolean }

/** Draws the scarabs. Returns the function that updates them every frame. */
export function createScarabs(scene: Scene, environment: Texture, glow: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { meshes, state, shield, death } = buildScarabs(MAX, clock, environment);
  let dying: Beetle[] = [];
  for (const mesh of meshes) {
    mesh.count = 0;
    scene.add(mesh);
  }
  const alive = new Map<object, Beetle>();
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const unit = new Vector3(1, 1, 1);

  /** Sparks where the shot hits the shovel. */
  function sparks(x: number, z: number, frontX: number, frontZ: number): void {
    glow.release({ x, y: 0.75, z, life: 0.16, size: [0.3, 1.2], color: ["#fff0c0", "#ff3a2a"], alpha: [1, 0], shape: 2 });
    for (let i = 0; i < 6; i++) glow.release({ x, y: 0.75, z, vx: frontX * randomBetween(1, 4) + randomBetween(-2, 2), vy: randomBetween(0, 3), vz: frontZ * randomBetween(1, 4) + randomBetween(-2, 2), gravity: -9, life: randomBetween(0.2, 0.4), size: [0.07, 0.02], color: ["#ffe08a", "#ff3a2a"], alpha: [1, 0.4] });
  }

  /** Chips of chitin and blood when the shovel breaks. */
  function shatter(x: number, z: number, frontX: number, frontZ: number): void {
    for (let i = 0; i < 30; i++) {
      const a = Math.atan2(frontX, frontZ) + randomBetween(-1.2, 1.2), v = randomBetween(2, 5);
      glow.release({ x: x + frontX * 1.3, y: randomBetween(0.3, 1.1), z: z + frontZ * 1.3, vx: Math.sin(a) * v, vy: randomBetween(1, 4), vz: Math.cos(a) * v, gravity: -14, life: randomBetween(0.5, 1), size: [0.12, 0.04], color: ["#ff8a4a", "#5a0a10"], alpha: [1, 0.5] });
    }
  }

  function draw(i: number, b: Beetle): void {
    matrix.compose(spot.set(b.x, 0, b.z), rotation.setFromAxisAngle(axis, b.heading), unit);
    for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
    state.setXYZW(i, b.seed, b.walking, Math.max(0, b.shove), b.wounded);
    shield.setXYZW(i, b.flash, b.broken, b.hitX, b.hitY);
    death.setX(i, b.death);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const events = [...world.with("event", "position")];
    const gone = new Set(alive.keys());
    let i = 0;

    for (const entity of world.with("scarab", "position")) {
      if (i >= MAX) break;
      gone.delete(entity);
      const { scarab, position, velocity, shovel } = entity;
      let b = alive.get(entity);
      if (!b) {
        b = { x: position.x, z: position.z, death: 0, heading: scarab.heading, seed: Math.random(), walking: 0, shove: -1, cooldown: 0, wounded: shovel ? 0 : 1, broken: shovel ? 0 : 1, flash: 0, hitX: 0, hitY: 0.75, hadShovel: shovel !== undefined };
        alive.set(entity, b);
      }
      b.x = position.x;
      b.z = position.z;
      b.heading += Math.atan2(Math.sin(scarab.heading - b.heading), Math.cos(scarab.heading - b.heading)) * Math.min(1, dt * TURN_SPEED);
      const frontX = Math.sin(b.heading), frontZ = Math.cos(b.heading);
      const moving = velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      b.walking += (moving - b.walking) * Math.min(1, dt * 6);

      // The shove: plays when the player touches it head-on and is thrown back.
      b.cooldown -= dt;
      const near = player !== undefined && Math.hypot(player.position.x - position.x, player.position.z - position.z) < 2.4;
      if (shovel && near && b.shove < 0 && b.cooldown <= 0 && events.some(({ event }) => event.kind === "knockback")) b.shove = 0;
      if (b.shove >= 0) {
        b.shove += dt / SHOVE_TIME;
        if (b.shove >= 1) {
          b.shove = -1;
          b.cooldown = 0.4;
        }
      }

      // The shot that hit the shovel: the flash is born where it hit.
      for (const { event, position: hit } of events) {
        if (event.kind !== "reflection") continue;
        const deltaX = hit.x - position.x, deltaZ = hit.z - position.z;
        if (Math.hypot(deltaX, deltaZ) > 2.5) continue;
        b.flash = 1;
        b.hitX = deltaX * frontZ - deltaZ * frontX;
        b.hitY = 0.75;
        sparks(hit.x, hit.z, frontX, frontZ);
      }
      b.flash = Math.max(0, b.flash - dt * 3);

      // The shovel broke: it falls, and the scarab is wounded.
      if (b.hadShovel && !shovel) shatter(position.x, position.z, frontX, frontZ);
      b.hadShovel = shovel !== undefined;
      if (!shovel) {
        b.broken = Math.min(1, b.broken + dt / FALL_TIME);
        b.wounded = Math.min(1, b.wounded + dt / 0.8);
      }

      draw(i, b);
      i += 1;
    }

    // Whoever really died tips over and turns to ash; whoever vanished because the match restarted just
    // vanishes.
    const someDied = events.some(({ event }) => event.kind === "death" && event.who === "scarab");
    for (const entity of gone) {
      const b = alive.get(entity);
      alive.delete(entity);
      if (b && someDied) dying.push({ ...b, walking: 0, shove: -1, flash: 0, death: 0.001 });
    }
    if (player === undefined || (gone.size > 0 && !someDied)) dying = [];
    for (const b of dying) b.death = Math.min(1, b.death + dt / DEATH_TIME);
    dying = dying.filter((b) => b.death < 1);
    for (const b of dying) {
      if (i >= MAX) break;
      draw(i, b);
      i += 1;
    }

    for (const mesh of meshes) {
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
    }
    state.needsUpdate = true;
    shield.needsUpdate = true;
    death.needsUpdate = true;
  };
}

