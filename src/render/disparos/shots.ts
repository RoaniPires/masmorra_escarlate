import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { FLIGHT_SPEED } from "../arcanista/arcanist";
import { createDaggers } from "./daggers";
import { createRuneCircle } from "./rune-circle";
import { createCrown, needsCrown } from "./crown";
import { createStars } from "./stars";
import { createEyes } from "./eyes";
import { STRENGTH_LEVELS, type Shot, type Particles } from "./particles";

/** The damage of the shot in Heavy Strike cards: each one adds half of the initial damage. */
function strengthLevel(damage = 1): number {
  return Math.min(STRENGTH_LEVELS, Math.max(0, Math.round((damage - 1) * 2)));
}

/**
 * Draws the arcanist shots as the Arcane Star (or the Mind Dagger, with the card) and the Guardian bullets
 * as the Torn Eye. Returns the function that updates them every frame.
 */
export function createShots(scene: Scene, environment: Texture, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const drawStars = createStars(scene, glow);
  const drawDaggers = createDaggers(scene, glow);
  const drawEyes = createEyes(scene, environment, glow, smoke);
  const crown = createCrown(scene, glow);
  const circle = createRuneCircle(scene, glow);
  let who: object | undefined;
  let previousAttack = "";

  return (world, dt) => {
    const [player] = world.with("player", "position");
    const stars: Shot[] = [];
    const daggers: Shot[] = [];
    const eyes: Shot[] = [];
    // New run: the shots of the previous one vanish without bursting.
    const restarted = player !== who;
    who = player;
    if (!restarted) {
      for (const entity of world.with("appearance", "position", "velocity")) {
        const { appearance, position, velocity } = entity;
        const shot = { id: entity, x: position.x, z: position.z, vx: velocity.x, vz: velocity.z, strength: strengthLevel(entity.damage) };
        if (appearance === "shot") stars.push(shot);
        else if (appearance === "dagger") daggers.push(shot);
        else if (appearance === "bullet") eyes.push(shot);
      }
    }
    // The boss knockback: a red wave that comes out of the player.
    for (const { event, position } of world.with("event", "position")) {
      if (event.kind !== "knockback") continue;
      glow.release({ x: position.x, y: 0.6, z: position.z, life: 0.35, size: [0.4, 3.2], color: ["#ff6a3a", "#7a0010"], alpha: [0.9, 0], shape: 2 });
      glow.release({ x: position.x, y: 0.6, z: position.z, life: 0.15, size: [1.6, 0.6], color: ["#ffd0a0", "#ff2a2a"], alpha: [0.8, 0] });
    }
    // With too many shots in the air, they become streaks, and a rune circle spins around the arcanist.
    const weapon = player?.weapon;
    const withCrown = weapon !== undefined && !weapon.pulse && needsCrown(weapon);
    // When the attack changes, what leaves the drawing vanishes without bursting.
    const attack = withCrown ? (weapon.dagger ? "crown of daggers" : "crown of stars") : "";
    const switched = restarted || attack !== previousAttack;
    previousAttack = attack;
    if (player && withCrown) {
      const { position, velocity } = player;
      const flying = player.player.speed >= FLIGHT_SPEED && velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.1;
      crown.moveTo(position, circle.spinAround(position, strengthLevel(weapon.damage), weapon.dagger === true, flying, dt));
      crown.drawStreaks([...stars, ...daggers], weapon.dagger === true, dt, switched);
      drawStars([], dt, switched);
      drawDaggers([], dt, switched);
    } else {
      circle.turnOff();
      crown.drawStreaks([], false, dt, switched);
      drawStars(stars, dt, switched);
      drawDaggers(daggers, dt, switched);
    }
    drawEyes(eyes, player?.position ?? null, dt, restarted);
  };
}
