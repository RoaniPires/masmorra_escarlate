import * as T from "three";
import { dimming, type Shot, type Particles } from "./particles";
import { LEVELS, outlineMaterial, starGeometry, type Level } from "./star-model";
import { createTracker } from "../tracker";
import { randomBetween } from "../math";

/*
 * The Arcane Star: the shot of the arcanist. A small crystal star that spins, with a comet tail and
 * sparks. Dark outline and clean colors.
 */

const SHOT_HEIGHT = 0.85;
const PLAIN_STAR = LEVELS[0] as Level;

interface SeenStar { spin: number; spark: number; x: number; z: number; level: Level }

const MAX = 128;

export function createStars(scene: T.Scene, glow: Particles) {
  const batches = LEVELS.map((level) => {
    const geometry = starGeometry(level);
    const core = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }), MAX);
    const outline = new T.InstancedMesh(geometry, outlineMaterial(level.outline, level.outlineWidth), MAX);
    for (const m of [outline, core]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    return { level, core, outline, used: 0 };
  });

  const stars = createTracker<SeenStar>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), pos = new T.Vector3(), spin = new T.Euler();
  let t = 0;

  function burst({ x, z, level }: SeenStar, dim: number) {
    const growth = level.tip / PLAIN_STAR.tip, scale = 1 + (growth - 1) * 0.45;
    glow.release({ x, y: SHOT_HEIGHT, z, life: 0.12, size: [1.3 * scale, 0.6], color: ["#ffffff", level.tail[0]], alpha: [0.9 * dim, 0] });
    glow.release({ x, y: SHOT_HEIGHT, z, life: 0.3, size: [0.3, 1.5 * scale], color: level.burstColors, alpha: [dim, 0], shape: 2 });
    const splinters = Math.round(7 * dim);
    for (let i = 0; i < splinters; i++) {
      const a = (i / splinters) * Math.PI * 2 + randomBetween(0, 0.6), v = randomBetween(2.5, 4.5) * scale;
      glow.release({ x, y: SHOT_HEIGHT, z, vx: Math.cos(a) * v, vy: randomBetween(0.5, 2.5), vz: Math.sin(a) * v, gravity: -6, life: randomBetween(0.3, 0.5), size: [0.32 * scale, 0.05], color: ["#ffffff", level.tail[0]], alpha: [1, 0], shape: 1, spin: randomBetween(0, 3), spinSpeed: randomBetween(-8, 8) });
    }
  }

  /** The light around the star and what it leaves behind. */
  function leaveTrail(s: SeenStar, y: number, dim: number, dt: number): void {
    const { x, z, level } = s;
    const scale = level.tip / PLAIN_STAR.tip;
    // Halo and the cross-shaped glow that follow the star.
    glow.showOnce({ x, y, z, life: 1, size: [0.8 * scale, 0.8], color: [level.halo, level.halo], alpha: [0.4 * dim, 0.4] });
    if (level.blades === 0) glow.showOnce({ x, y: y + 0.01, z, life: 1, size: [0.6 * scale, 0.6], color: [level.cross, level.cross], alpha: [0.45 * dim, 0.45], shape: 1, spin: t * 3 });
    // The comet tail: one glow per frame, which shrinks and darkens.
    glow.release({ x, y, z, life: 0.24 * (0.5 + dim * 0.5), size: [0.42 * (0.6 + scale * 0.4), 0.05], color: level.tail, alpha: [0.95 * dim, 0] });
    s.spark -= dt;
    if (s.spark < 0) {
      s.spark = 0.035 / dim ** 2;
      glow.release({ x: x + randomBetween(-0.1, 0.1), y: y + randomBetween(-0.1, 0.1), z: z + randomBetween(-0.1, 0.1), vx: randomBetween(-0.8, 0.8), vy: randomBetween(-0.3, 0.9), vz: randomBetween(-0.8, 0.8), life: randomBetween(0.3, 0.5), size: [0.2, 0.02], color: ["#ffffff", level.tail[1]], alpha: [1, 0], shape: 1, spinSpeed: randomBetween(-5, 5) });
    }
  }

  return (list: Shot[], dt: number, silent = false) => {
    t += dt;
    const dim = dimming(list.length);
    for (const batch of batches) batch.used = 0;
    for (const d of list) {
      const batch = batches[d.strength];
      if (!batch || batch.used >= MAX) continue;
      const { level } = batch;
      const s = stars.follow(d.id, () => ({ spin: randomBetween(0, 6), spark: 0, x: d.x, z: d.z, level }));
      s.spin += dt * 14;
      s.x = d.x;
      s.z = d.z;
      const y = SHOT_HEIGHT + Math.sin(t * 20 + s.spin) * 0.03;
      // The plain star rolls in the air; with blades, it spins flat to the camera, like a saw.
      if (level.blades === 0) spin.set(s.spin * 0.7, s.spin, s.spin * 0.4);
      else spin.set(-0.95, 0, s.spin * 1.3);
      m4.compose(pos.set(d.x, y, d.z), q.setFromEuler(spin), one);
      batch.outline.setMatrixAt(batch.used, m4);
      batch.core.setMatrixAt(batch.used, m4);
      batch.used++;
      leaveTrail(s, y, dim, dt);
    }
    stars.endFrame((s) => { if (!silent) burst(s, dim); });
    for (const { core, outline, used } of batches) for (const m of [outline, core]) {
      m.count = used;
      m.instanceMatrix.needsUpdate = true;
    }
  };
}
