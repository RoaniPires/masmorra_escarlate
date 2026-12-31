import type { Scene } from "three";
import { Vector3 } from "three";
import { SOWER } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { createWarning, createBlob, createPuddle } from "./ground";
import { MOUTH } from "./sculpture";
import { randomBetween } from "../math";

/** How many of each thing can be on the screen at once. */
const BLOB_COUNT = 8;
const PUDDLE_COUNT = 20;
/** Height of the arc of the blob, in tiles. */
const ARC_HEIGHT = 1.6;

/**
 * Draws the blobs in the air, the warning on the floor where each one will fall, and the puddles. The
 * puddles follow the entities: they appear when these are born and dry up along with them.
 */
export function createBlobs(scene: Scene, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const blobs = Array.from({ length: BLOB_COUNT }, () => {
    const blobMesh = createBlob();
    blobMesh.castShadow = true;
    const warning = createWarning(SOWER.puddle.radius);
    blobMesh.visible = warning.mesh.visible = false;
    scene.add(blobMesh, warning.mesh);
    return { blobMesh, warning };
  });
  const puddles = Array.from({ length: PUDDLE_COUNT }, (_, i) => {
    const puddleMesh = createPuddle(SOWER.puddle.radius * 1.05);
    puddleMesh.mesh.visible = false;
    puddleMesh.mesh.position.y = 0.02 + i * 0.0005;
    scene.add(puddleMesh.mesh);
    return puddleMesh;
  });
  const mouth = new Vector3();
  let t = 0;

  return (world, dt) => {
    t += dt;

    // The blob leaves the chimney, on the back, and falls in an arc on the marked spot.
    let i = 0;
    for (const { blob, position } of world.with("blob", "position")) {
      const pair = blobs[i];
      if (!pair) break;
      i += 1;
      const k = 1 - Math.max(0, blob.timeLeft) / blob.total;
      const height = MOUTH.y * (1 - k) + Math.sin(k * Math.PI) * ARC_HEIGHT + 0.2 * k;
      pair.blobMesh.position.set(blob.x + (position.x - blob.x) * k, height, blob.z + (position.z - blob.z) * k);
      pair.blobMesh.rotation.set(t * 6, 0, t * 4);
      pair.blobMesh.visible = true;
      pair.warning.mesh.position.set(position.x, 0.03, position.z);
      pair.warning.progress.value = k;
      pair.warning.clock.value = t;
      pair.warning.mesh.visible = true;
      const { x, y, z } = pair.blobMesh.position;
      if (Math.random() < 0.8) smoke.release({ x, y, z, life: 0.5, size: [0.22, 0.5], color: ["#5a0a12", "#0d0406"], alpha: [0.6, 0] });
      glow.release({ x, y, z, life: 0.15, size: [0.5, 0.1], color: ["#ffb060", "#ff1a1a"], alpha: [0.8, 0] });
    }
    for (const pair of blobs.slice(i)) pair.blobMesh.visible = pair.warning.mesh.visible = false;

    // The puddles: the life of a puddle in the drawing goes from 0 (just fell) to 1 (dried up).
    let j = 0;
    for (const { puddle, position } of world.with("puddle", "position")) {
      const drawing = puddles[j];
      if (!drawing) break;
      j += 1;
      drawing.mesh.position.x = position.x;
      drawing.mesh.position.z = position.z;
      drawing.life.value = Math.min(0.999, Math.max(0.0001, 1 - puddle.remaining / SOWER.puddle.duration));
      drawing.time.value = t;
      drawing.mesh.visible = true;
    }
    for (const drawing of puddles.slice(j)) drawing.mesh.visible = false;

    for (const { event, position } of world.with("event", "position")) {
      if (event.kind === "seed") {
        // The spit leaves the chimney, on the back: a flash and a roll of smoke.
        mouth.set(position.x, MOUTH.y, position.z);
        glow.release({ x: mouth.x, y: mouth.y, z: mouth.z, life: 0.2, size: [1.2, 0.3], color: ["#ffb060", "#ff2a10"], alpha: [0.9, 0] });
        for (let k = 0; k < 6; k++) smoke.release({ x: mouth.x, y: mouth.y, z: mouth.z, vx: randomBetween(-0.5, 0.5), vy: randomBetween(1.5, 2.5), vz: randomBetween(-0.5, 0.5), life: 0.8, size: [0.3, 0.8], color: ["#4a0a12", "#0d0406"], alpha: [0.6, 0] });
      } else if (event.kind === "splash") {
        const { x, z } = position;
        glow.release({ x, y: 0.3, z, life: 0.18, size: [2.2, 0.8], color: ["#ffb060", "#ff1a1a"], alpha: [0.9, 0] });
        glow.release({ x, y: 0.15, z, life: 0.4, size: [0.4, 3], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
        for (let k = 0; k < 14; k++) {
          const a = randomBetween(0, Math.PI * 2);
          const v = randomBetween(1.5, 4.5);
          smoke.release({ x, y: 0.3, z, vx: Math.cos(a) * v, vy: randomBetween(2, 5), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.5, 0.9), size: [0.16, 0.08], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
        }
      } else if (event.kind === "death" && event.who === "sower") {
        const { x, z } = position;
        glow.release({ x, y: 0.8, z, life: 0.3, size: [0.5, 3.4], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
        for (let k = 0; k < 20; k++) {
          const a = randomBetween(0, Math.PI * 2);
          const v = randomBetween(1.5, 4);
          smoke.release({ x, y: 1, z, vx: Math.cos(a) * v, vy: randomBetween(1, 4), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.6, 1), size: [0.2, 0.1], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
        }
      }
    }
  };
}
