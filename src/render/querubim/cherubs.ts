import { chill, hasBlizzard } from "../ice-shader";
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { sculptCherub } from "./sculpture";
import { createMaterials } from "./motion";

/** Alive and dying, on the screen at the same time. */
const MAX = 120;
const SIZE = 0.9;
const FLASH_TIME = 0.09;
/** Seconds the wings take to fall. */
const DEATH_TIME = 1.6;
/** At this distance from the player, in tiles, it dives. */
const NEAR = 1.4;
const DIVE_TIME = 0.5;
const REST_TIME = 0.3;
/** How fast it turns to the player. */
const TURN_SPEED = 10;

interface Cherub {
  ice?: number;
  frozenAt?: number;
  x: number;
  z: number;
  heading: number;
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the dive started. */
  dive: number;
  /** From 0 (alive) to 1 (only the wings on the floor). */
  death: number;
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Draws all the runners. Returns the function that updates them every frame. */
export function createCherubs(scene: Scene): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const materials = createMaterials(clock);
  const { body, wings } = sculptCherub();
  const state = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const flash = new InstancedBufferAttribute(new Float32Array(MAX), 1);
  const ice = new InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  for (const geometry of [body, wings]) {
    geometry.setAttribute("aState", state);
    geometry.setAttribute("aFlash", flash);
    geometry.setAttribute("aIce", ice);
  }
  const bodyMesh = new InstancedMesh(body, materials.body, MAX);
  const wingMesh = new InstancedMesh(wings, materials.wings, MAX);
  bodyMesh.customDepthMaterial = materials.bodyShadow;
  wingMesh.customDepthMaterial = materials.wingShadow;
  bodyMesh.receiveShadow = true;
  for (const mesh of [bodyMesh, wingMesh]) {
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }

  const alive = new Map<object, Cherub>();
  let dying: Cherub[] = [];
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const size = new Vector3().setScalar(SIZE);

  function draw(i: number, q: Cherub): void {
    matrix.compose(spot.set(q.x, 0, q.z), rotation.setFromAxisAngle(axis, q.heading), size);
    bodyMesh.setMatrixAt(i, matrix);
    wingMesh.setMatrixAt(i, matrix);
    state.setXYZW(i, q.seed, Math.min(1, q.dive / DIVE_TIME), q.death, 0);
    flash.setX(i, q.flash > 0 ? 1 : 0);
    ice.setXY(i, q.ice ?? 0, q.frozenAt ?? 0);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const gone = new Set(alive.keys());
    let i = 0;

    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "health", "appearance")) {
      if (entity.appearance !== "runner" || i >= MAX) continue;
      gone.delete(entity);
      const { position, health } = entity;
      let q = alive.get(entity);
      if (!q) {
        q = { x: position.x, z: position.z, heading: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, dive: 0, death: 0 };
        alive.set(entity, q);
      }
      q.x = position.x;
      q.z = position.z;
      const distance = faceTarget(q, position, player?.position, dt);
      updateDive(q, distance < NEAR, dt);
      q.flash = health.remaining < q.lastHealth ? FLASH_TIME : Math.max(0, q.flash - dt);
      q.lastHealth = health.remaining;
      chill(q, freezes ? (entity.cold?.level ?? 0) : 0, clock.value, dt);
      draw(i, q);
      i += 1;
    }

    // Only whoever really died falls: when the match restarts, all vanish at once.
    const someDied = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "runner");
    for (const entity of gone) {
      const q = alive.get(entity);
      alive.delete(entity);
      if (q && someDied) dying.push({ ...q, dive: 0, flash: 0 });
      else dying = [];
    }
    for (const q of dying) q.death += dt / DEATH_TIME;
    dying = dying.filter((q) => q.death < 1);
    for (const q of dying) {
      if (i >= MAX) break;
      draw(i, q);
      i += 1;
    }

    bodyMesh.count = i;
    wingMesh.count = i;
    bodyMesh.instanceMatrix.needsUpdate = true;
    wingMesh.instanceMatrix.needsUpdate = true;
    state.needsUpdate = true;
    flash.needsUpdate = true;
    ice.needsUpdate = true;
  };
}

/** Turns the Cherub quickly to the player and returns the distance between them. */
function faceTarget(q: Cherub, from: Spot, player: Spot | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - from.x;
  const z = player.z - from.z;
  const target = Math.atan2(x, z);
  q.heading += Math.atan2(Math.sin(target - q.heading), Math.cos(target - q.heading)) * Math.min(1, dt * TURN_SPEED);
  return Math.hypot(x, z);
}

/** Starts the dive when the player is near; a started dive always finishes. */
function updateDive(q: Cherub, near: boolean, dt: number): void {
  if (q.dive === 0 && !near) return;
  q.dive += dt;
  if (q.dive > DIVE_TIME + REST_TIME) q.dive = 0;
}
