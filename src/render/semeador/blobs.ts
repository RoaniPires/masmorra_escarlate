import type { Scene } from "three";
import { SOWER } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import type { Particles } from "../disparos/particles";
import { burst, spit, splash } from "./blob-effects";
import { MOUTH } from "./chimney";
import { createBlob, createPuddle, createWarning } from "./ground";

/** How many of each thing can be on the screen at once. */
const BLOB_COUNT = 8;
const PUDDLE_COUNT = 20;
/** Height of the arc of the blob, in tiles. */
const ARC_HEIGHT = 1.6;

/** Draws the blobs and the puddles they leave. Returns the function that updates them every frame. */
export function createBlobs(scene: Scene, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const drawFlying = createFlyingBlobs(scene, glow, smoke);
  const drawPuddles = createPuddles(scene);
  let now = 0;

  return (world, dt) => {
    now += dt;
    drawFlying(world, now);
    drawPuddles(world, now);
    for (const { event, position } of world.with("event", "position")) {
      const { x, z } = position;
      if (event.kind === "seed") spit(glow, smoke, x, z);
      else if (event.kind === "splash") splash(glow, smoke, x, z);
      else if (event.kind === "death" && event.who === "sower") burst(glow, smoke, x, z);
    }
  };
}

/** The blobs in the air, each one with a warning on the floor where it will fall. */
function createFlyingBlobs(scene: Scene, glow: Particles, smoke: Particles): (world: ReadonlyWorld, now: number) => void {
  const model = createBlob();
  model.castShadow = true;
  const pairs = Array.from({ length: BLOB_COUNT }, () => {
    const mesh = model.clone();
    const warning = createWarning(SOWER.puddle.radius);
    mesh.visible = warning.mesh.visible = false;
    scene.add(mesh, warning.mesh);
    return { mesh, warning };
  });

  return (world, now) => {
    let drawn = 0;
    for (const { blob, position } of world.with("blob", "position")) {
      const pair = pairs[drawn];
      if (!pair) break;
      drawn += 1;
      const { mesh, warning } = pair;
      // It leaves the chimney, on the back, and falls in an arc on the marked spot.
      const k = 1 - Math.max(0, blob.timeLeft) / blob.total;
      const height = MOUTH.y * (1 - k) + Math.sin(k * Math.PI) * ARC_HEIGHT + 0.2 * k;
      mesh.position.set(blob.x + (position.x - blob.x) * k, height, blob.z + (position.z - blob.z) * k);
      mesh.rotation.set(now * 6, 0, now * 4);
      warning.mesh.position.set(position.x, 0.03, position.z);
      warning.progress.value = k;
      warning.clock.value = now;
      mesh.visible = warning.mesh.visible = true;
      const { x, y, z } = mesh.position;
      if (Math.random() < 0.8) smoke.release({ x, y, z, life: 0.5, size: [0.22, 0.5], color: ["#5a0a12", "#0d0406"], alpha: [0.6, 0] });
      glow.release({ x, y, z, life: 0.15, size: [0.5, 0.1], color: ["#ffb060", "#ff1a1a"], alpha: [0.8, 0] });
    }
    for (const { mesh, warning } of pairs.slice(drawn)) mesh.visible = warning.mesh.visible = false;
  };
}

/** The puddles follow the entities: they appear when these are born and dry up along with them. */
function createPuddles(scene: Scene): (world: ReadonlyWorld, now: number) => void {
  const drawings = Array.from({ length: PUDDLE_COUNT }, (_, i) => {
    const drawing = createPuddle(SOWER.puddle.radius * 1.05);
    drawing.mesh.visible = false;
    // One above the other, so that they do not flicker where they overlap.
    drawing.mesh.position.y = 0.02 + i * 0.0005;
    scene.add(drawing.mesh);
    return drawing;
  });

  return (world, now) => {
    let drawn = 0;
    for (const { puddle, position } of world.with("puddle", "position")) {
      const drawing = drawings[drawn];
      if (!drawing) break;
      drawn += 1;
      drawing.mesh.position.x = position.x;
      drawing.mesh.position.z = position.z;
      // From 0 (just fell) to 1 (dried up).
      drawing.life.value = Math.min(0.999, Math.max(0.0001, 1 - puddle.remaining / SOWER.puddle.duration));
      drawing.clock.value = now;
      drawing.mesh.visible = true;
    }
    for (const { mesh } of drawings.slice(drawn)) mesh.visible = false;
  };
}
