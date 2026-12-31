/** How the Arcanist is moving in this frame. Whoever draws a piece of her reads it from here. */
export interface Motion {
  time: number;
  /** Angle of the stride: a full turn is two steps. */
  stride: number;
  /** From 0 (standing) to 1 (walking), and the same without the part taken by the flight. */
  walk: number; tread: number;
  /** From 0 (on the floor) to 1 (sitting on the staff); it overshoots a little. */
  flight: number;
  /** How much she leans into a turn, from -1 to 1. */
  lean: number;
  /** The push of each shot on the cape. */
  gust: number;
  /** How much the staff is raised to aim. */
  raise: number;
  /** What arrives after the body: the cape and the hair lifted behind her, and everything dragged sideways. */
  capeLift: number; hairLift: number; sideLag: number;
}
export const createMotion = (): Motion => ({ time: 0, stride: 0, walk: 0, tread: 0, flight: 0, lean: 0, gust: 0, raise: 0, capeLift: 0, hairLift: 0, sideLag: 0 });

/**
 * A spring: chases the target, overshoots a little and comes back. It makes hair and cloth arrive after
 * the body.
 */
export function createSpring(strength: number, damping: number) {
  let x = 0, v = 0;
  return (target: number, dt: number) => {
    v += ((target - x) * strength - v * damping) * dt;
    x += v * dt;
    return x;
  };
}
