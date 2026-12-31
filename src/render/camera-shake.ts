import type { Camera } from "three";
import type { ReadonlyWorld } from "../mundo/world";

const DURATION = 0.35;
const STRENGTH = 0.5;

/** Whoever asks the device for less motion does not see the screen shake. */
const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface CameraShake {
  /** Call after positioning the camera. */
  apply: (world: ReadonlyWorld, dt: number) => void;
  shake: (seconds: number) => void;
}

/** Shakes the camera when the player is hurt or when asked to. */
export function createCameraShake(camera: Camera): CameraShake {
  let remaining = 0;
  const shake = (seconds: number) => {
    remaining = Math.max(remaining, seconds);
  };
  return {
    shake,
    apply: (world, dt) => {
      remaining = Math.max(0, remaining - dt);
      for (const { event } of world.with("event")) {
        if (event.kind === "hurt" || event.kind === "knockback") shake(DURATION);
      }
      if (REDUCED_MOTION) return;

      const strength = Math.min(1, remaining / DURATION) * STRENGTH;
      camera.position.x += (Math.random() - 0.5) * 2 * strength;
      camera.position.y += (Math.random() - 0.5) * 2 * strength;
    },
  };
}
