import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import { JELLYFISH, jellyfishShape } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { buildJellyfish } from "./sculpture";
import { createClouds } from "./cloud";
import { randomBetween } from "../math";

/** Alive, splitting and dying, on the screen at the same time. */
const MAX = 16;
/** Seconds the smallest one takes to wither and go out. */
const DEATH_TIME = 1.4;
const TURN_SPEED = 5;

interface Jelly { x: number; z: number; heading: number; seed: number; size: number; split: number; death: number; walking: number }

/** Draws the jellyfish and their clouds. Returns the function that updates them every frame. */
export function createJellyfish(scene: Scene, environment: Texture, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { meshes, state } = buildJellyfish(MAX, clock, environment);
  for (const mesh of meshes) {
    mesh.count = 0;
    scene.add(mesh);
  }
  const clouds = createClouds(scene, MAX, clock);

  const alive = new Map<object, Jelly>();
  let dying: Jelly[] = [];
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const size = new Vector3();

  /** A breath of mist when the cloud bursts. */
  function burst(x: number, z: number, e: number): void {
    for (let i = 0; i < 10; i++) {
      const a = randomBetween(0, 6.28), v = randomBetween(2, 3.5) * e;
      smoke.release({ x, y: randomBetween(0.1, 0.5), z, vx: Math.cos(a) * v, vy: randomBetween(0, 0.3), vz: Math.sin(a) * v, life: randomBetween(0.6, 0.9), size: [0.4 * e, 1.3 * e], color: ["#6a0a1c", "#1a0006"], alpha: [0.3, 0] });
    }
  }

  /** Acid drizzle dripping from the tentacles. */
  function drizzle(x: number, z: number, e: number): void {
    const a = randomBetween(0, 6.28), r = randomBetween(0, 0.7) * e;
    glow.release({ x: x + Math.cos(a) * r, y: 0.9 * e, z: z + Math.sin(a) * r, vy: -randomBetween(1.5, 2.5), gravity: -10, life: 0.35, size: [0.05, 0.03], color: ["#ff6a6a", "#c0102a"], alpha: [0.9, 0.5] });
  }

  /** Specks of light that rise when it splits or goes out. */
  function glimmer(x: number, z: number, e: number): void {
    glow.release({ x, y: 1.3 * e, z, life: 0.3, size: [0.5 * e, 2.8 * e], color: ["#ffc0c8", "#e0102a"], alpha: [0.8, 0], shape: 2 });
    for (let i = 0; i < 16; i++) {
      const a = randomBetween(0, 6.28), v = randomBetween(0.3, 1.6);
      glow.release({ x: x + Math.cos(a) * 0.3 * e, y: randomBetween(0.6, 1.5) * e, z: z + Math.sin(a) * 0.3 * e, vx: Math.cos(a) * v, vy: randomBetween(0.4, 1.4), vz: Math.sin(a) * v, life: randomBetween(0.8, 1.6), size: [0.09 * e + 0.04, 0.02], color: ["#ff8a6a", "#d0102a"], alpha: [1, 0] });
    }
  }

  function draw(i: number, v: Jelly, dt: number): void {
    const e = jellyfishShape(v.size).scale;
    matrix.compose(spot.set(v.x, 0, v.z), rotation.setFromAxisAngle(axis, v.heading), size.setScalar(e));
    for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
    state.setXYZW(i, v.seed, v.split, v.death, v.walking);
    const strength = v.death > 0 ? Math.max(0, 1 - v.death * 1.6) : Math.max(0, 1 - v.split * 1.2);
    if (clouds.draw(i, v.x, v.z, JELLYFISH.range * e, strength, dt)) burst(v.x, v.z, e);
    if (strength > 0.5 && Math.random() < dt * 14 * e) drizzle(v.x, v.z, e);
  }

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const gone = new Set(alive.keys());
    let i = 0;
    clouds.begin();

    for (const entity of world.with("jellyfish", "position")) {
      if (i >= MAX) break;
      gone.delete(entity);
      const { jellyfish, position, velocity, mitosis } = entity;
      let v = alive.get(entity);
      if (!v) {
        v = { x: position.x, z: position.z, heading: 0, seed: Math.random(), size: jellyfish.size, split: 0, death: 0, walking: 0 };
        alive.set(entity, v);
      }
      v.x = position.x;
      v.z = position.z;
      const split = mitosis ? 1 - Math.max(0, mitosis.remaining) / JELLYFISH.mitosis : 0;
      if (split > 0 && v.split === 0) glimmer(v.x, v.z, jellyfishShape(v.size).scale);
      v.split = split;
      // Facing the player, except while splitting.
      if (player && !mitosis) {
        const target = Math.atan2(player.position.x - position.x, player.position.z - position.z);
        v.heading += Math.atan2(Math.sin(target - v.heading), Math.cos(target - v.heading)) * Math.min(1, dt * TURN_SPEED);
      }
      const moving = !mitosis && velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      v.walking += (moving - v.walking) * Math.min(1, dt * 4);
      draw(i, v, dt);
      i += 1;
    }

    // Only whoever really died goes out; whoever finished mitosis has already become the daughters.
    const someDied = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "jellyfish");
    for (const entity of gone) {
      const v = alive.get(entity);
      alive.delete(entity);
      if (!v || v.split > 0) continue;
      if (someDied) {
        dying.push({ ...v, walking: 0, death: 0.001 });
        glimmer(v.x, v.z, jellyfishShape(v.size).scale);
      } else dying = [];
    }
    for (const v of dying) v.death += dt / DEATH_TIME;
    dying = dying.filter((v) => v.death < 1);
    for (const v of dying) {
      if (i >= MAX) break;
      draw(i, v, dt);
      i += 1;
    }

    for (let rest = i; rest < MAX; rest++) clouds.hide(rest);
    clouds.finish();
    for (const mesh of meshes) {
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
    }
    state.needsUpdate = true;
  };
}
