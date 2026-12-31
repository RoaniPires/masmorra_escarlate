import * as T from "three";
import { daggerGeometry, outlineMaterial, rippleMaterial, spectralMaterial } from "./dagger-model";
import { dimming, STRENGTH_LEVELS, type Shot, type Particles } from "./particles";
import { createTracker } from "../tracker";
import { randomBetween } from "../math";

/*
 * The Mind Dagger: the shot of the arcanist who took the card. An immaterial dagger, of violet glass, that
 * flies with echoes of itself and a brain wave in its trail, and stays stuck in the target for a moment
 * before it dissolves into ripples.
 */

const HEIGHT = 0.85;
/** From the tip to the middle of the dagger. */
const TIP = 0.24;
/** Spins per second in the air. */
const SPINS_PER_SECOND = 4.5;
/** How many echoes follow the dagger, and the distance between them. */
const ECHOES = 2;
const ECHO_STEP = 0.16;
/** How long the dagger stays stuck in the target. */
const STUCK_TIME = 0.55;
/** Size of the dagger: large, to be readable from the game camera. */
const SIZE = 1.6;

/** Each Heavy Strike card makes the dagger longer and opens the hooks; this is how much larger it gets at most. */
const GROWTH = 0.45;

interface Flight { spin: number; trail: number; x: number; z: number; vx: number; vz: number; t: number; wave: number; strength: number }
interface StuckDagger { x: number; z: number; heading: number; t: number; pulse: number; strength: number }

const MAX_RIPPLES = 24;

/** The ripples that run along the floor on a hit: flat rings that open and vanish. */
function createRipples(scene: T.Scene) {
  const alpha = new T.InstancedBufferAttribute(new Float32Array(MAX_RIPPLES), 1);
  const geometry = new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
  geometry.setAttribute("aAlpha", alpha);
  const ring = new T.InstancedMesh(geometry, rippleMaterial(), MAX_RIPPLES);
  ring.frustumCulled = false;
  ring.count = 0;
  scene.add(ring);
  let open: { x: number; z: number; t: number }[] = [];
  const m4 = new T.Matrix4(), still = new T.Quaternion(), pos = new T.Vector3(), scale = new T.Vector3();
  return {
    count: () => open.length,
    open(x: number, z: number) { open.push({ x, z, t: 0 }); },
    draw(dt: number) {
      open = open.filter((o) => (o.t += dt) < 0.5);
      open.forEach((o, j) => {
        const k = o.t / 0.5;
        ring.setMatrixAt(j, m4.compose(pos.set(o.x, 0.04, o.z), still, scale.set(0.4 + k * 2.6, 1, 0.4 + k * 2.6)));
        alpha.setX(j, (1 - k) ** 2 * 1.2);
      });
      ring.count = Math.min(open.length, MAX_RIPPLES);
      ring.instanceMatrix.needsUpdate = alpha.needsUpdate = true;
    },
  };
}

/** Most daggers at once, each with its echoes, and the ones stuck in the targets. */
const MAX = 96 * (ECHOES + 1) + 64;
const MAX_OUTLINES = 128;

export function createDaggers(scene: T.Scene, glow: Particles) {
  const geometry = daggerGeometry();
  const alpha = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aAlpha", alpha);
  const bodyStrength = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aStrength", bodyStrength);
  const outlineGeometry = geometry.clone();
  const outlineStrength = new T.InstancedBufferAttribute(new Float32Array(MAX_OUTLINES), 1);
  outlineGeometry.setAttribute("aStrength", outlineStrength);
  outlineGeometry.deleteAttribute("aAlpha");
  const clock = { value: 0 };
  const spectral = spectralMaterial(clock);
  const body = new T.InstancedMesh(geometry, spectral, MAX);
  const outline = new T.InstancedMesh(outlineGeometry, outlineMaterial(), MAX_OUTLINES);
  for (const m of [outline, body]) {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  body.renderOrder = 4;

  const ripples = createRipples(scene);
  const flying = createTracker<Flight>();
  let stuck: StuckDagger[] = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pos = new T.Vector3(), scale = new T.Vector3();
  let t = 0, drawn = 0, outlined = 0;

  /** Adds a dagger to this frame; "a" is how visible it is. */
  function draw(x: number, y: number, z: number, heading: number, tilt: number, size: number, a: number, withOutline: boolean, strength: number): void {
    m4.compose(pos.set(x, y, z), q.setFromEuler(e.set(0, -heading, tilt, "YZX")), scale.setScalar(size * (1 + GROWTH * strength)));
    if (drawn < MAX) {
      body.setMatrixAt(drawn, m4);
      alpha.setX(drawn, a);
      bodyStrength.setX(drawn, strength);
      drawn++;
    }
    if (withOutline && outlined < MAX_OUTLINES) {
      outline.setMatrixAt(outlined, m4);
      outlineStrength.setX(outlined, strength);
      outlined++;
    }
  }

  /** The launch: only a small flash in front of the arcanist, so the dagger shows cleanly. */
  function launch({ x, z, vx, vz }: Shot) {
    const n = Math.hypot(vx, vz) || 1;
    glow.release({ x: x + (vx / n) * 0.45, y: HEIGHT + 0.1, z: z + (vz / n) * 0.45, life: 0.1, size: [0.6, 0.2], color: ["#ffe6ff", "#a86bff"], alpha: [0.7, 0], shape: 1 });
  }

  /**
   * Hit: the dagger stays stuck and the mind of the target cracks: flash, ripples, an eye that opens and
   * closes above the head, a ripple on the floor and shards of light.
   */
  function hit(v: Flight, dim: number) {
    const heading = Math.atan2(v.vz, v.vx), n = Math.hypot(v.vx, v.vz) || 1;
    stuck.push({ x: v.x - (v.vx / n) * (TIP * SIZE - 0.22), z: v.z - (v.vz / n) * (TIP * SIZE - 0.22), heading, t: 0, pulse: 0, strength: v.strength });
    const { x, z } = v, y = HEIGHT + 0.1;
    glow.release({ x, y, z, life: 0.14, size: [2.4, 0.8], color: ["#ffffff", "#ff8ae6"], alpha: [dim, 0] });
    glow.release({ x, y, z, life: 0.2, size: [0.4, 2.2], color: ["#ffffff", "#c06bff"], alpha: [dim, 0], shape: 1, spin: heading });
    for (let k = 0; k < 4; k++) glow.release({ x, y: y + 0.05, z, life: 0.3 + k * 0.12, size: [0.2 + k * 0.15, 1.8 + k * 0.6], color: [k % 2 ? "#ff8ae6" : "#e0c4ff", "#5a2acc"], alpha: [(1 - k * 0.18) * dim, 0], shape: 2 });
    // The eye of the mind, above the head of the target.
    glow.release({ x, y: 2.1, z, life: 0.5, size: [0.4, 1.1], color: ["#ffd6ff", "#8a4cff"], alpha: [dim, 0], shape: 2 });
    glow.release({ x, y: 2.1, z, life: 0.45, size: [0.9, 0.2], color: ["#ffffff", "#ff8ae6"], alpha: [dim, 0], shape: 1, spinSpeed: 6 });
    // Shards that fly back and to the sides, and fragments that rise slowly.
    for (let i = 0; i < 16 * dim; i++) {
      const a = heading + Math.PI + randomBetween(-1.6, 1.6), s = randomBetween(2.5, 6);
      glow.release({ x, y, z, vx: Math.cos(a) * s, vy: randomBetween(0.5, 3), vz: Math.sin(a) * s, gravity: -6, life: randomBetween(0.3, 0.6), size: [randomBetween(0.18, 0.3), 0.03], color: ["#ffffff", i % 3 ? "#a86bff" : "#ff8ae6"], alpha: [dim, 0], shape: 1, spinSpeed: randomBetween(-10, 10) });
    }
    for (let i = 0; i < 8 * dim; i++) glow.release({ x: x + randomBetween(-0.3, 0.3), y: y + randomBetween(-0.2, 0.3), z: z + randomBetween(-0.3, 0.3), vx: randomBetween(-0.4, 0.4), vy: randomBetween(0.8, 1.8), vz: randomBetween(-0.4, 0.4), life: randomBetween(0.5, 0.8), size: [0.22, 0.04], color: ["#f0d8ff", "#6a2cff"], alpha: [0.9, 0] });
    if (dim === 1 || ripples.count() < 4) ripples.open(x, z);
  }

  /** The stuck ones: fixed to the target, slightly tilted, they tremble and dissolve. */
  function drawStuck(dt: number): void {
    stuck = stuck.filter((f) => (f.t += dt) < STUCK_TIME);
    for (const f of stuck) {
      const k = f.t / STUCK_TIME, tremble = Math.sin(f.t * 70) * 0.04 * (1 - k);
      draw(f.x, HEIGHT + 0.05, f.z, f.heading + tremble, -0.3, SIZE * (1 - k * 0.35), (1 - k) ** 1.5, k < 0.5, f.strength);
      f.pulse -= dt;
      if (f.pulse < 0) {
        f.pulse = 0.12;
        glow.release({ x: f.x, y: HEIGHT + 0.15, z: f.z, life: 0.25, size: [0.3, 1.1], color: ["#ff8ae6", "#5a2acc"], alpha: [0.7 * (1 - k), 0], shape: 2 });
      }
      if (Math.random() < 0.7) glow.release({ x: f.x + randomBetween(-0.15, 0.15), y: HEIGHT + randomBetween(0, 0.3), z: f.z + randomBetween(-0.15, 0.15), vy: randomBetween(0.6, 1.4), life: 0.35, size: [0.12, 0.02], color: ["#e8c8ff", "#7a3cff"], alpha: [0.9, 0], shape: 1 });
    }
  }

  /** A dagger in the air, with its echoes behind and a discreet glow. */
  function drawFlight(v: Flight, d: Shot, dim: number, dt: number): void {
    v.x = d.x;
    v.z = d.z;
    v.vx = d.vx;
    v.vz = d.vz;
    v.t += dt;
    v.spin += dt * SPINS_PER_SECOND * Math.PI * 2;
    const heading = Math.atan2(d.vz, d.vx), n = Math.hypot(d.vx, d.vz) || 1, ux = d.vx / n, uz = d.vz / n;
    // Born growing: in the first 0.08 s the blade takes shape.
    const formed = Math.min(1, v.t / 0.08);
    const y = HEIGHT + 0.1 + Math.sin(t * 9 + v.wave) * 0.03;
    // Spins upright, end over end, like a thrown knife; the echoes are the positions of a moment ago.
    draw(d.x, y, d.z, heading, -v.spin, SIZE * formed, 1, true, v.strength);
    for (let k = 1; k <= ECHOES; k++) {
      const behind = ECHO_STEP * k * Math.min(1, v.t / (0.03 * k + 0.02));
      draw(d.x - ux * behind, y, d.z - uz * behind, heading, -(v.spin - k * 0.6), SIZE * (1 - k * 0.1) * formed, (0.28 / k) * dim, false, v.strength);
    }
    // Only a faint halo and a discreet trail, so the dagger shows.
    glow.showOnce({ x: d.x, y, z: d.z, life: 1, size: [0.9, 0.9], color: [v.strength > 0.6 ? "#c01cff" : "#7a3cff", "#7a3cff"], alpha: [(0.22 - v.strength * 0.1) * dim, 0.22] });
    v.trail -= dt;
    if (v.trail < 0) {
      v.trail = 0.03 / dim;
      glow.release({ x: d.x - ux * 0.2, y, z: d.z - uz * 0.2, life: 0.18, size: [0.12, 0.03], color: ["#e8c8ff", "#6a2cff"], alpha: [0.6, 0] });
    }
  }

  return (list: Shot[], dt: number, silent = false) => {
    t += dt;
    clock.value = t;
    const dim = dimming(list.length);
    drawn = outlined = 0;
    for (const d of list) {
      const v = flying.follow(d.id, () => {
        if (!silent) launch(d);
        return { spin: randomBetween(0, 6), trail: 0, x: d.x, z: d.z, vx: d.vx, vz: d.vz, t: 0, wave: randomBetween(0, 6), strength: d.strength / STRENGTH_LEVELS };
      });
      drawFlight(v, d, dim, dt);
    }
    flying.endFrame((v) => { if (!silent) hit(v, dim); });

    drawStuck(dt);
    ripples.draw(dt);
    body.count = drawn;
    outline.count = outlined;
    body.instanceMatrix.needsUpdate = outline.instanceMatrix.needsUpdate = alpha.needsUpdate = bodyStrength.needsUpdate = outlineStrength.needsUpdate = true;
  };
}
