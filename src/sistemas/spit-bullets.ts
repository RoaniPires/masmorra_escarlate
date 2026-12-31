import { WHIRLWIND } from "../calculo/boss";
import { createBullet, createSpiralBullet } from "../entidades/boss";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const WHEEL_BULLETS = 10;

/** Makes the boss attack every so often, taking turns among the attacks it has. */
export function spitBulletsSystem(world: GameWorld, { dt, random }: Frame): void {
  for (const shooter of world.with("spit", "position").without("paralyzed")) {
    const { spit, position } = shooter;

    spit.timeLeft -= dt;
    // When the whirlwind starts in this frame, the first volley leaves right away, without discounting its
    // time.
    let justStarted = false;
    if (spit.timeLeft <= 0) {
      spit.timeLeft = spit.interval;
      const attacks = spit.attacks ?? ["wheel"];
      const turn = spit.turn ?? 0;
      spit.turn = turn + 1;
      announce(world, { kind: "spit" }, position);
      // Each attack leaves rotated a little differently, so no place is always safe.
      const rotation = random() * Math.PI * 2;

      if ((attacks[turn % attacks.length] ?? "wheel") === "wheel") {
        for (let i = 0; i < WHEEL_BULLETS; i++) createBullet(world, position, rotation + (i / WHEEL_BULLETS) * Math.PI * 2);
      } else if (shooter.burst) {
        justStarted = true;
        shooter.burst.remaining = WHIRLWIND.volleys;
        shooter.burst.timeLeft = 0;
        shooter.burst.angle = rotation;
      } else {
        justStarted = true;
        world.addComponent(shooter, "burst", { remaining: WHIRLWIND.volleys, timeLeft: 0, angle: rotation });
      }
    }

    // A whirlwind in progress releases one more volley of arms, rotating its mouth.
    const { burst } = shooter;
    if (!burst || burst.remaining <= 0) continue;
    if (!justStarted) burst.timeLeft -= dt;
    while (burst.timeLeft <= 0 && burst.remaining > 0) {
      for (let b = 0; b < WHIRLWIND.arms; b++) {
        createSpiralBullet(world, position, burst.angle + (b / WHIRLWIND.arms) * Math.PI * 2);
      }
      burst.angle += WHIRLWIND.step;
      burst.remaining -= 1;
      burst.timeLeft += WHIRLWIND.interval;
    }
  }
}
