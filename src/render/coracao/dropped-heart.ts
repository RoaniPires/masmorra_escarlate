import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { bump } from "../creatures/sculpt";
import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";
import { createRubyHeart } from "./ruby-heart";

/** Height at which it floats, in tiles, and seconds of the hop when it falls from the monster. */
const HEIGHT = 0.55;
const HOP_TIME = 0.5;
/** Seconds between one pair of beats and the next. */
const BEAT_INTERVAL = 1.1;

/** Two beats together, then a pause. */
function beatAt(t: number): number {
  const phase = t % BEAT_INTERVAL;
  return bump(phase - 0.08, 0.06) + 0.7 * bump(phase - 0.3, 0.06);
}

/** Draws the heart dropped by a monster, which beats while it floats. Returns the function that updates it every frame. */
export function createDroppedHeart(scene: Scene, environment: Texture, glow: Particles): (world: ReadonlyWorld, dt: number) => void {
  const { heart, light, beat } = createRubyHeart(scene, environment);
  let shown: { id: object; x: number; z: number; age: number; turn: number } | undefined;
  let owner: object | undefined;
  let now = 0;

  function place(x: number, z: number, age: number, turn: number, pulled: boolean): void {
    const k = Math.min(1, age / HOP_TIME);
    const size = 1 - (1 - k) ** 3;
    heart.position.set(x, HEIGHT + Math.sin(now * 2.4) * 0.08 + Math.sin(k * Math.PI) * 1.1, z);
    heart.rotation.set(0.15, turn, Math.sin(now * 1.7) * 0.12);
    heart.scale.setScalar(size * (1 + beat.value * 0.16) * (pulled ? 0.85 : 1));
    light.position.set(x, 0.025, z);
    light.scale.setScalar(1.3 * size * (1 + beat.value * 0.3));
  }

  return (world, dt) => {
    now += dt;
    const [player] = world.with("player");
    // New match: the heart of the previous one vanishes without bursting.
    const restarted = player !== owner;
    owner = player;
    const [entity] = restarted ? [] : world.with("heart", "position", "velocity");
    if (shown && shown.id !== entity) {
      if (!restarted) burst(glow, shown.x, shown.z);
      shown = undefined;
    }
    heart.visible = light.visible = entity !== undefined;
    if (!entity) return;

    const { position: { x, z }, velocity } = entity;
    const pulled = Math.hypot(velocity.x, velocity.z) > 0.5;
    shown ??= { id: entity, x, z, age: 0, turn: 0 };
    shown.age += dt;
    shown.turn += dt * (pulled ? 12 : 1.4);
    shown.x = x;
    shown.z = z;
    beat.value = beatAt(now);
    place(x, z, shown.age, shown.turn, pulled);
    shine(glow, x, heart.position.y, z, beat.value, pulled, dt);
  };
}

/** The halo, the trail when the player pulls it and, when it is still, a few stars. */
function shine(glow: Particles, x: number, y: number, z: number, beat: number, pulled: boolean, dt: number): void {
  glow.showOnce({ x, y, z, life: 1, size: [1 + beat * 0.4, 0], color: ["#ff3a5e", "#ff3a5e"], alpha: [0.3 + beat * 0.2, 0] });
  if (pulled) glow.release({ x, y, z, life: 0.18, size: [0.35, 0.04], color: ["#ffd0dc", "#ff2448"], alpha: [0.9, 0] });
  else if (Math.random() < dt * 2.5) glow.release({ x: x + randomBetween(-0.25, 0.25), y: y + randomBetween(0, 0.25), z: z + randomBetween(-0.25, 0.25), vy: 0.6, life: 0.6, size: [0.22, 0], color: ["#ffffff", "#ff7a9a"], alpha: [1, 0], shape: 1, spinSpeed: 3 });
}

/** When picked up, it bursts into sparks that rise. */
function burst(glow: Particles, x: number, z: number): void {
  glow.release({ x, y: HEIGHT + 0.2, z, life: 0.15, size: [1.3, 0.5], color: ["#ffffff", "#ff5a7a"], alpha: [0.9, 0] });
  glow.release({ x, y: HEIGHT + 0.2, z, life: 0.35, size: [0.3, 1.4], color: ["#ffd0dc", "#ff2448"], alpha: [0.9, 0], shape: 2 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    glow.release({ x, y: HEIGHT, z, vx: Math.cos(a) * 1.2, vy: randomBetween(2, 4), vz: Math.sin(a) * 1.2, life: randomBetween(0.5, 0.8), size: [0.26, 0.04], color: ["#ffffff", "#ff7a9a"], alpha: [1, 0], shape: 1, spinSpeed: randomBetween(-5, 5) });
  }
}
