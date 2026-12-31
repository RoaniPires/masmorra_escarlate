import { MathUtils, type Scene, type Texture, type WebGLRenderer } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { buildFigure } from "./figure";

/** The figure was drawn about 1.4 tall; in the game it is a bit larger, to be found in the middle of the horde. */
const SCALE = 1.5;
/** How long after the last shot she still holds the staff up. */
const AIM_TIME = 0.6;
/** How fast she turns to where she goes or shoots. */
const TURN_SPEED = 14;
/** From here up (two Swift Feet cards) the steps get too short and rushed: instead of walking, she flies. */
export const FLIGHT_SPEED = 7.4;

/** Draws the player as the arcanist. Returns the function that updates her every frame. */
export function createArcanist(scene: Scene, renderer: WebGLRenderer, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const figure = buildFigure(environment);
  // The faces she has not shown yet (blinking, pain, dizzy) go to the GPU right now,
  // and not in the middle of the run, on the first blink.
  for (const face of figure.faces) renderer.initTexture(face);
  const { root, state, light } = figure;
  root.scale.setScalar(SCALE);
  root.visible = false;
  // The lantern always stays in the scene, even with the figure hidden; it only goes dark.
  // If it vanished along when she blinks, the number of lights would change and three.js would recompile
  // everything.
  light.intensity = 0;
  scene.add(root, light);

  let who: object | undefined;
  let life = 0;
  let turn = 0;
  let target = 0;
  let sinceShot = AIM_TIME;

  return (world, dt) => {
    const [player] = world.with("player", "position", "velocity", "health");
    if (!player) {
      root.visible = false;
      light.intensity = 0;
      return;
    }
    // New run: starts standing.
    if (player !== who) {
      who = player;
      life = player.health.remaining;
      state.cast = -1;
      state.hurt = -1;
      state.fall = -1;
    }
    const { position, velocity } = player;
    root.position.set(position.x, 0, position.z);

    state.pace = Math.hypot(velocity.x, velocity.z) / (SCALE / 1.6);
    const walking = state.pace > 0.1;
    state.walking = walking;
    state.flying = walking && player.player.speed >= FLIGHT_SPEED;
    if (walking) target = Math.atan2(velocity.x, velocity.z);

    sinceShot += dt;
    const fired = [...world.with("event")].some(({ event }) => event.kind === "shot");
    if (fired && state.fall < 0) {
      sinceShot = 0;
      state.cast = 0;
      // Standing still, she turns to where the shot went.
      if (!walking) {
        for (const shot of world.with("appearance", "position", "velocity")) {
          if ((shot.appearance !== "shot" && shot.appearance !== "dagger") || Math.hypot(shot.position.x - position.x, shot.position.z - position.z) > 1) continue;
          target = Math.atan2(shot.velocity.x, shot.velocity.z);
        }
      }
    }
    state.aiming = sinceShot < AIM_TIME;
    turn += Math.atan2(Math.sin(target - turn), Math.cos(target - turn)) * MathUtils.clamp(dt * TURN_SPEED, 0, 1);
    root.rotation.y = turn;

    if (player.health.remaining < life && player.health.remaining > 0) state.hurt = 0;
    if (player.health.remaining <= 0 && state.fall < 0) state.fall = 0;
    life = player.health.remaining;

    // Blinks ten times per second while protected.
    root.visible = life <= 0 || Math.floor(player.health.immunity * 20) % 2 === 0;
    figure.animate(dt);
    root.updateMatrixWorld(true);
    // The hero lantern, lit, held above her and slightly in front.
    light.position.set(position.x, 5.2, position.z + 1.6);
    light.intensity = 34;
  };
}
