import { chill, hasBlizzard } from "../ice-shader";
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { sculptBell } from "./sculpture";
import { createMaterials } from "./motion";

/** Alive and dying, on the screen at the same time. */
const MAX = 40;
const FLASH_TIME = 0.09;
/** Seconds the flesh takes to deflate and the bell to crumble. */
const DEATH_TIME = 2.2;
/** At this distance from the player, in tiles, it raises the bell. */
const NEAR = 2;
const ATTACK_TIME = 0.9;
const REST_TIME = 0.5;
/** The brute is heavy: it turns slowly. */
const TURN_SPEED = 2.5;

interface Bell {
  ice?: number;
  frozenAt?: number;
  x: number;
  z: number;
  heading: number;
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the attack started. */
  attack: number;
  death: number;
  walking: boolean;
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Draws all the brutes. Returns the function that updates them every frame. */
export function createBells(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { body, shadow } = createMaterials(clock, environment);
  const geometry = sculptBell();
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

  const alive = new Map<object, Bell>();
  let dying: Bell[] = [];
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const size = new Vector3(1, 1, 1);

  function draw(i: number, s: Bell): void {
    matrix.compose(spot.set(s.x, 0, s.z), rotation.setFromAxisAngle(axis, s.heading), size);
    mesh.setMatrixAt(i, matrix);
    state.setXYZW(i, s.seed, Math.min(1, s.attack / ATTACK_TIME), s.death, s.walking && s.attack === 0 && s.death === 0 ? 1 : 0);
    flash.setX(i, s.flash > 0 ? 1 : 0);
    ice.setXY(i, s.ice ?? 0, s.frozenAt ?? 0);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const gone = new Set(alive.keys());
    let i = 0;

    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "velocity", "health", "appearance")) {
      if (entity.appearance !== "brute" || i >= MAX) continue;
      gone.delete(entity);
      const { position, velocity, health } = entity;
      let s = alive.get(entity);
      if (!s) {
        s = { x: 0, z: 0, heading: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, attack: 0, death: 0, walking: false };
        alive.set(entity, s);
      }
      s.x = position.x;
      s.z = position.z;
      s.walking = Math.hypot(velocity.x, velocity.z) > 0.1;
      const distance = faceTarget(s, position, player?.position, dt);
      updateAttack(s, distance < NEAR, dt);
      s.flash = health.remaining < s.lastHealth ? FLASH_TIME : Math.max(0, s.flash - dt);
      s.lastHealth = health.remaining;
      chill(s, freezes ? (entity.cold?.level ?? 0) : 0, clock.value, dt);
      draw(i, s);
      i += 1;
    }

    // Only whoever really died falls: when the match restarts, all vanish at once.
    const someDied = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "brute");
    for (const entity of gone) {
      const s = alive.get(entity);
      alive.delete(entity);
      if (s && someDied) dying.push({ ...s, attack: 0, flash: 0 });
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
    ice.needsUpdate = true;
  };
}

/** Turns the Bell slowly to the player and returns the distance between them. */
function faceTarget(s: Bell, from: Spot, player: Spot | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - from.x;
  const z = player.z - from.z;
  const target = Math.atan2(x, z);
  s.heading += Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading)) * Math.min(1, dt * TURN_SPEED);
  return Math.hypot(x, z);
}

/** Starts the attack when the player is near; a started attack always finishes. */
function updateAttack(s: Bell, near: boolean, dt: number): void {
  if (s.attack === 0 && !near) return;
  s.attack += dt;
  if (s.attack > ATTACK_TIME + REST_TIME) s.attack = 0;
}
