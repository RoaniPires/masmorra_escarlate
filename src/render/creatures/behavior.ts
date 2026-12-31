import type { Creature } from "./herd";

/* What several creatures share: the small moves and the state behind them. */

const FLASH_TIME = 0.09;

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** A creature that flashes when it is shot and freezes in the blizzard. */
export interface Foe extends Creature {
  ice: number;
  frozenAt: number;
  /** Random from 0 to 1, so that each one moves at its own time. */
  seed: number;
  lastHealth: number;
  flash: number;
}

export const createFoe = (health: number): Foe => ({ x: 0, z: 0, heading: 0, death: 0, ice: 0, frozenAt: 0, seed: Math.random(), lastHealth: health, flash: 0 });

/** Turns to an angle by the shortest way: from 170° to -170° it turns 20°, not 340°. "amount" goes from 0 to 1. */
export function turnTo(creature: { heading: number }, angle: number, amount: number): void {
  const turn = angle - creature.heading;
  creature.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, amount);
}

/** Turns to the player and returns the distance between them. */
export function faceTarget(creature: Spot & { heading: number }, target: Spot | undefined, amount: number): number {
  if (!target) return Infinity;
  const x = target.x - creature.x;
  const z = target.z - creature.z;
  turnTo(creature, Math.atan2(x, z), amount);
  return Math.hypot(x, z);
}

/** Lights up for an instant whoever has just lost health. */
export function updateFlash(creature: { flash: number; lastHealth: number }, health: number, dt: number): void {
  creature.flash = health < creature.lastHealth ? FLASH_TIME : Math.max(0, creature.flash - dt);
  creature.lastHealth = health;
}

/**
 * Seconds since an attack started, in the next frame; 0 is at rest. It starts when the player is near, and a
 * started attack always finishes. "duration" includes the rest before the next one.
 */
export function advanceAttack(time: number, near: boolean, duration: number, dt: number): number {
  if (time === 0 && !near) return 0;
  const next = time + dt;
  return next > duration ? 0 : next;
}
