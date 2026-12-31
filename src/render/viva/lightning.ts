import * as T from "three";
import { randomBetween } from "../math";

const BOLTS = 2;
const STEPS = 5;

/** Short, thin lightning inside the smoke of a cloud. */
export function createLightning(scene: T.Scene) {
  const g = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(BOLTS * STEPS * 2 * 3), 3);
  g.setAttribute("position", positions);
  const material = new T.LineBasicMaterial({ color: "#ff4a5a", transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const lines = new T.LineSegments(g, material);
  lines.visible = false;
  lines.renderOrder = 3;
  scene.add(lines);
  let nextCrackle = 0;

  /** Draws the bolts again, each one wandering from a random place. */
  function strike(range: number): void {
    let k = 0;
    for (let bolt = 0; bolt < BOLTS; bolt++) {
      const visible = Math.random() < 0.6;
      let angle = randomBetween(0, 6.28), radius = randomBetween(0.2, 0.8) * range;
      const from = new T.Vector3(0, randomBetween(0.15, 0.45), 0), to = new T.Vector3();
      from.x = Math.cos(angle) * radius;
      from.z = Math.sin(angle) * radius;
      for (let step = 0; step < STEPS; step++) {
        angle += randomBetween(-0.35, 0.35) / Math.max(0.3, radius);
        radius = Math.min(range * 0.9, Math.max(0.1, radius + randomBetween(-0.1, 0.1)));
        to.set(Math.cos(angle) * radius, Math.max(0.05, from.y + randomBetween(-0.07, 0.07)), Math.sin(angle) * radius);
        for (const p of [from, to]) positions.setXYZ(k++, visible ? p.x : 0, visible ? p.y : -9, visible ? p.z : 0);
        from.copy(to);
      }
    }
    positions.needsUpdate = true;
    g.computeBoundingSphere();
  }

  return {
    update(x: number, z: number, range: number, strength: number, justBurst: boolean, dt: number): void {
      nextCrackle -= dt;
      if (nextCrackle <= 0) {
        nextCrackle = randomBetween(0.07, 0.18);
        strike(range);
        lines.visible = strength > 0.3 && Math.random() < (justBurst ? 0.8 : 0.2);
      }
      material.opacity = 0.45 * strength * randomBetween(0.5, 1);
      lines.position.set(x, 0, z);
    },
    hide(): void {
      lines.visible = false;
    },
  };
}
