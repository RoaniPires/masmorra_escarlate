import type { PlayerInput } from "../world/frame";

/** A point on the screen, in pixels. */
export interface Point {
  x: number;
  y: number;
}

/** A drag shorter than this is just the finger trembling. */
const TREMBLE = 6;

/** The center never gets farther from the finger than this. */
const LEASH = 24;

/** The direction from the center to the finger, and the new center, pulled by the finger as if by a string. */
export function pull(center: Point, finger: Point): { center: Point; direction: PlayerInput } {
  const x = finger.x - center.x;
  const y = finger.y - center.y;
  const distance = Math.hypot(x, y);
  if (distance < TREMBLE) return { center, direction: { x: 0, z: 0 } };

  const direction = { x: x / distance, z: y / distance };
  if (distance <= LEASH) return { center, direction };
  return { center: { x: finger.x - direction.x * LEASH, y: finger.y - direction.z * LEASH }, direction };
}
