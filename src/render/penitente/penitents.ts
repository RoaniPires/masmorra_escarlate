import { chill, hasBlizzard } from "../ice-shader";
import { InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { sculptPenitent } from "./sculpture";
import { createMaterials } from "./motion";

const { smoothstep, damp } = MathUtils;

/** Alive and dying, on the screen at the same time. */
const MAX = 180;
const SIZE = 0.85;
const FLASH_TIME = 0.09;
/** Seconds the robe takes to fall and crumble. */
const DEATH_TIME = 1.1;
/** At this distance from the player, in tiles, it pounces. */
const NEAR = 1.7;
const POUNCE_TIME = 0.62;
const REST_TIME = 0.45;

interface Penitent {
  ice?: number;
  frozenAt?: number;
  x: number;
  z: number;
  /** Where it is facing, in radians. */
  heading: number;
  /** Random from 0 to 1, so that each one moves at its own time. */
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the pounce started. */
  pounce: number;
  /** From 0 (alive) to 1 (crumbled). */
  death: number;
}

/** Draws all the common enemies. Returns the function that updates them every frame. */
export function createPenitents(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { body, shadow } = createMaterials(clock, environment);
  const geometry = sculptPenitent();
  const state = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const flash = new InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aState", state);
  geometry.setAttribute("aFlash", flash);
  const ice = new InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  geometry.setAttribute("aIce", ice);

  const mesh = new InstancedMesh(geometry, body, MAX);
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const alive = new Map<object, Penitent>();
  let dying: Penitent[] = [];

  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const size = new Vector3().setScalar(SIZE);

  function draw(i: number, p: Penitent, open: number): void {
    matrix.compose(spot.set(p.x, 0, p.z), rotation.setFromAxisAngle(axis, p.heading), size);
    mesh.setMatrixAt(i, matrix);
    state.setXYZW(i, p.seed, open, Math.min(1, p.pounce / POUNCE_TIME), p.death);
    flash.setX(i, p.flash > 0 ? 1 : 0);
    ice.setXY(i, p.ice ?? 0, p.frozenAt ?? 0);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const gone = new Set(alive.keys());
    let i = 0;

    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "velocity", "health", "appearance")) {
      if (entity.appearance !== "common" || i >= MAX) continue;
      gone.delete(entity);
      const { position, velocity, health } = entity;
      let p = alive.get(entity);
      if (!p) {
        p = { x: 0, z: 0, heading: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, pounce: 0, death: 0 };
        alive.set(entity, p);
      }
      const distance = faceTarget(p, position, player?.position, dt);
      float(p, position, velocity, clock.value);
      updatePounce(p, distance < NEAR, dt);
      p.flash = health.remaining < p.lastHealth ? FLASH_TIME : Math.max(0, p.flash - dt);
      p.lastHealth = health.remaining;
      chill(p, freezes ? (entity.cold?.level ?? 0) : 0, clock.value, dt);
      draw(i, p, 1 - smoothstep(distance, 2, 4));
      i += 1;
    }

    // Only whoever really died falls: when the match restarts, all vanish at once.
    const someDied = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "common");
    for (const entity of gone) {
      const p = alive.get(entity);
      alive.delete(entity);
      if (p && someDied) dying.push({ ...p, pounce: 0, flash: 0 });
      else dying = [];
    }

    for (const p of dying) p.death += dt / DEATH_TIME;
    dying = dying.filter((p) => p.death < 1);
    for (const p of dying) {
      if (i >= MAX) break;
      draw(i, p, p.death < 0.3 ? 1 : 0);
      i += 1;
    }

    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    state.needsUpdate = true;
    flash.needsUpdate = true;
    ice.needsUpdate = true;
  };
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Turns the Penitent to the player little by little and returns the distance between them. */
function faceTarget(p: Penitent, from: Spot, player: Spot | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - from.x;
  const z = player.z - from.z;
  // The shortest way: from 170° to -170° it turns 20°, not 340°.
  const turn = Math.atan2(Math.sin(Math.atan2(x, z) - p.heading), Math.cos(Math.atan2(x, z) - p.heading));
  p.heading = damp(p.heading, p.heading + turn, 8, dt);
  return Math.hypot(x, z);
}

/** Glides where the game put it, swaying a little sideways, like cloth in the air. */
function float(p: Penitent, position: Spot, velocity: Spot, now: number): void {
  const speed = Math.hypot(velocity.x, velocity.z) || 1;
  const sway = Math.sin(now * 2.2 + p.seed * 9) * 0.12;
  p.x = position.x + (-velocity.z / speed) * sway;
  p.z = position.z + (velocity.x / speed) * sway;
}

/** Starts the pounce when the player is near; a started pounce always finishes. */
function updatePounce(p: Penitent, near: boolean, dt: number): void {
  if (p.pounce === 0 && !near) return;
  p.pounce += dt;
  if (p.pounce > POUNCE_TIME + REST_TIME) p.pounce = 0;
}
