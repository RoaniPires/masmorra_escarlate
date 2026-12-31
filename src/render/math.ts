import { MathUtils } from "three";

/** From 0 at "a" to 1 at "b", without corners at the ends. */
export const smooth = (a: number, b: number, x: number): number => MathUtils.smoothstep(x, a, b);

export const randomBetween = (a: number, b: number): number => a + Math.random() * (b - a);
