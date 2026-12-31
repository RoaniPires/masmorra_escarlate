import { MathUtils, type Scene, type Texture } from "three";
import { ARRIVAL_SECONDS } from "../../formulas/boss";
import type { ReadonlyWorld } from "../../world/world";
import { hasDied } from "../creatures/herd";
import { arrive } from "./arrival";
import { createDeath, DEATH_TIME } from "./death";
import { createFight } from "./fight";
import { createStage, type Effects } from "./stage";

/** Height of the center of the eye, in tiles. */
const HEIGHT = 2.5;

type Phase = "absent" | "arriving" | "alive" | "dying";

/** Draws the Guardian, from the arrival to the death. Returns the function that updates it every frame. */
export function createGuardian(scene: Scene, environment: Texture, effects: Effects): (world: ReadonlyWorld, dt: number) => void {
  const stage = createStage(scene, environment, effects);
  const { body, crater } = stage;
  const { tentacles } = body;
  const fight = createFight(stage);
  const death = createDeath(stage);
  let phase: Phase = "absent";
  /** Seconds since the phase started. */
  let t = 0;
  let now = 0;

  function enter(next: Phase): void {
    phase = next;
    t = 0;
    body.group.visible = crater.group.visible = next !== "absent";
    crater.update();
    effects.darken(0);
    tentacles.wither.value = 0;
    tentacles.raised.value.fill(1);
    tentacles.lying.value.fill(1);
    death.reset();
    if (next !== "arriving") return;
    body.fury = 0;
    fight.reset();
  }

  return (world, dt) => {
    const [boss] = world.with("boss", "position", "health", "spit");
    const onStage = phase === "arriving" || phase === "alive";
    if (boss && !onStage) {
      enter(boss.arriving ? "arriving" : "alive");
      // The crater stays where it arrived. Without an arrival, it came back from the Storm Heart, already
      // fighting.
      crater.group.position.set(boss.position.x, 0, boss.position.z);
    } else if (!boss && onStage) {
      // It fell now? Then it dies on the screen; if it is gone without falling (new match), it vanishes at once.
      enter(hasDied(world, "boss") ? "dying" : "absent");
    } else if (boss && phase === "arriving" && t >= ARRIVAL_SECONDS) {
      enter("alive");
      fight.expectSpit(boss.spit.timeLeft);
    }

    t += dt;
    now += dt;
    stage.wave.draw(dt);
    stage.dust.draw(dt);
    crater.update();
    // In fury and in agony, the tentacles thrash.
    tentacles.clock.value += dt * (1 + body.fury * 1.3 + (phase === "dying" ? 2.5 * (1 - tentacles.wither.value) : 0));
    if (boss) body.group.position.set(boss.position.x, 0, boss.position.z);
    // While it comes out of the floor, it does not float.
    const float = phase === "arriving" ? MathUtils.smoothstep(t, 4.4, ARRIVAL_SECONDS) : 1;
    body.group.position.y = HEIGHT + Math.sin(now * (1.5 + body.fury * 2)) * 0.12 * float;

    const moment = { t, dt, now };
    if (phase === "arriving") arrive(stage, moment);
    else if (phase === "alive" && boss) {
      const [player] = world.with("player", "position");
      fight.update(boss, player?.position, moment);
    } else if (phase === "dying") {
      death.update(moment);
      if (t > DEATH_TIME) enter("absent");
    }
  };
}
