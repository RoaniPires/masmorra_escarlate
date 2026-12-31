import type { Position } from "../componentes/components";

type Place = Readonly<Position>;

export function distanceBetween(a: Place, b: Place): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Cheaper than distanceBetween: compares squares, so it needs no square root. */
export function isWithin(a: Place, b: Place, distance: number): boolean {
  const x = a.x - b.x;
  const z = a.z - b.z;
  return distance >= 0 && x * x + z * z <= distance * distance;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The same angle, in radians, between -π and π. */
export function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Turns from one angle towards another by the shorter way, up to the limit, in radians. */
export function turnTowards(from: number, to: number, limit: number): number {
  return from + clamp(wrapAngle(to - from), -limit, limit);
}
