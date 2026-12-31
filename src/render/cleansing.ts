import type { Color as Cor, DirectionalLight, HemisphereLight } from "three";
import { Color } from "three";
import type { ReadonlyWorld } from "../mundo/world";
import type { Cleansing } from "./cleansing-shader";

/** How many defeated bosses until the arena is clean. */
const STEPS = 4;
/** Speed of the cleansing wave, and how far it goes. */
const WAVE_SPEED = 22;
const WAVE_REACH = 150;

/** The colors of the Storm and of the clean ruin: background, sky, floor (light from below) and sun. */
const STORM = { background: "#12060a", sky: "#8f93b8", floor: "#3d1a20", sun: "#cfd6ff" };
const RUIN = { background: "#7aa6d8", sky: "#dfefff", floor: "#5a5040", sun: "#fff4dc" };

/**
 * The Storm recedes with each defeated boss: the floor, the walls and the light go from the Storm to the
 * clean ruin in four steps. Each step arrives as a wave that starts where the boss fell.
 */
export function createCleansing(cleansing: Cleansing, sky: HemisphereLight, sun: DirectionalLight, background: Cor): (world: ReadonlyWorld, dt: number) => void {
  let step = 0;
  let wave = -1;
  const fall = { x: 0, z: 0 };
  const from = new Color();
  const to = new Color();

  function paint(amount: number): void {
    background.set(from.set(STORM.background).lerp(to.set(RUIN.background), amount));
    sky.color.set(from.set(STORM.sky).lerp(to.set(RUIN.sky), amount));
    sky.groundColor.set(from.set(STORM.floor).lerp(to.set(RUIN.floor), amount));
    sun.color.set(from.set(STORM.sun).lerp(to.set(RUIN.sun), amount));
  }
  paint(0);

  return (world, dt) => {
    cleansing.uTime.value += dt;
    // Where the last boss fell: the wave starts there.
    for (const { event, position } of world.with("event", "position")) {
      if (event.kind === "death" && (event.who === "boss" || event.who === "stormHeart")) {
        fall.x = position.x;
        fall.z = position.z;
      }
    }
    const [counter] = world.with("clock");
    const defeated = counter?.clock.defeated ?? 0;
    const target = Math.min(STEPS, defeated);
    if (target < step) {
      // The run restarted: the Storm comes back at once.
      step = target;
      wave = -1;
      cleansing.uFrom.value = cleansing.uTo.value = step / STEPS;
      cleansing.uWave.value.z = 0;
      paint(step / STEPS);
    } else if (target > step && wave < 0) {
      cleansing.uFrom.value = step / STEPS;
      step += 1;
      cleansing.uTo.value = step / STEPS;
      wave = 0;
    }
    if (wave < 0) return;
    wave += dt * WAVE_SPEED;
    cleansing.uWave.value.set(fall.x, fall.z, wave);
    // The light follows the wave while it crosses what is on screen.
    paint(cleansing.uFrom.value + (cleansing.uTo.value - cleansing.uFrom.value) * Math.min(1, wave / 30));
    if (wave > WAVE_REACH) {
      wave = -1;
      cleansing.uFrom.value = cleansing.uTo.value;
      cleansing.uWave.value.z = 0;
    }
  };
}
