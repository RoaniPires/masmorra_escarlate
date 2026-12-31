import { AdditiveBlending, FrontSide, type Scene, type Texture } from "three";
import { ARRIVAL_SECONDS, LORD } from "../../formulas/boss";
import type { GameEvent } from "../../components/components";
import type { ReadonlyWorld } from "../../world/world";
import { faceTarget } from "../creatures/behavior";
import { hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import type { Particles } from "../shots/particles";
import { randomBetween } from "../math";
import { createTracker } from "../tracker";
import { createFigure } from "./figure";
import { ECHO_SHADER, LORD_SHADER } from "./motion";
import { sculptLord } from "./sculpture";
import { type Slash, strike, warn } from "./slash-effects";

/** Seconds from the slash coming down to the end of the move, and for the Lord to collapse. */
const RECOVERY_TIME = 0.45;
const DEATH_TIME = 2.2;
/** Puffs of smoke it gives off while it collapses. */
const SMOKE_PER_SECOND = 36;
/** Height from which it comes down when it arrives, and the height at which it floats. */
const SKY_HEIGHT = 9;
const FLOAT_HEIGHT = 0.6;
const TURN_SPEED = 3;
const SEED = 0.3;

/** A strike goes from 0 to 1 and comes down at the middle; -1 is at rest. */
const REST = -1;
const LANDED = 0.5;

/** Draws the Lord of the Instant and the echo of its strikes. Returns the function that updates them every frame. */
export function createLord(scene: Scene, environment: Texture, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const geometry = sculptLord();
  const echoGeometry = geometry.clone();
  const { material, shadow } = createBodyMaterials(LORD_SHADER, clock, { envMap: environment, envMapIntensity: 0.8 });
  const outline = createBodyMaterials(ECHO_SHADER, clock, { vertexColors: false, side: FrontSide, transparent: true, depthWrite: false, blending: AdditiveBlending });
  const lord = createBody(createFigure(scene, geometry, material, shadow), glow, smoke);
  const echoFigure = createEcho(createFigure(scene, echoGeometry, outline.material));
  const slashes = createTracker<Slash>();
  let who: object | undefined;

  return (world, dt) => {
    clock.value += dt;
    // New run: what was left of the previous one vanishes, and its slashes do not land.
    const [player] = world.with("player");
    const restarted = player !== undefined && player !== who;
    if (restarted) who = player;
    let own: Slash | undefined, echo: Slash | undefined;
    for (const entity of world.with("slash", "position")) {
      const { slash, position } = entity;
      const s = slashes.follow(entity, () => ({ x: position.x, z: position.z, angle: slash.angle, echo: slash.echo, timeLeft: 0 }));
      s.timeLeft = slash.timeLeft;
      if (s.timeLeft < LORD.slash.windup) warn(glow, s);
      if (!s.echo) own ??= s;
      // At a fast pace two echoes overlap: the figure stays with the one about to land.
      else if (!echo || s.timeLeft < echo.timeLeft) echo = s;
    }
    let ownLanded = false, echoLanded = false;
    slashes.endFrame((s) => {
      if (restarted) return;
      strike(glow, smoke, s);
      if (s.echo) echoLanded = true;
      else ownLanded = true;
    });
    if (restarted) {
      lord.reset();
      echoFigure.reset();
    }
    lord.update(world, own, ownLanded, dt);
    echoFigure.update(echo, echoLanded, dt);
  };
}

type Figure = ReturnType<typeof createFigure>;

/** The next moment of a strike: it follows the slash until it lands, and then ends by itself. */
function advanceStrike(progress: number, slash: Slash | undefined, dt: number): number {
  if (slash) return LANDED * Math.max(0, 1 - slash.timeLeft / LORD.slash.windup);
  if (progress < LANDED) return progress;
  const next = progress + dt / (RECOVERY_TIME * 2);
  return next >= 1 ? REST : next;
}

function createBody(figure: Figure, glow: Particles, smoke: Particles) {
  const lord = { x: 0, z: 0, heading: 0, strike: REST, death: 0, haste: 0 };
  let onStage = false;

  const draw = (y: number) => {
    figure.draw(lord.x, y, lord.z, lord.heading, [SEED, Math.max(0, lord.strike), lord.death, Math.min(1, lord.haste)]);
  };

  /** It collapses, giving off smoke until it is gone. */
  function die(dt: number): void {
    lord.death = Math.min(1, lord.death + dt / DEATH_TIME);
    if (lord.death === 1) {
      figure.hide();
      return;
    }
    if (Math.random() < SMOKE_PER_SECOND * dt) smoke.release({ x: lord.x + randomBetween(-0.8, 0.8), y: randomBetween(0.5, 3.5), z: lord.z + randomBetween(-0.5, 0.5), vy: randomBetween(0.5, 1.5), life: randomBetween(0.8, 1.4), size: [0.4, 1.4], color: ["#3a0a10", "#100004"], alpha: [0.6, 0] });
    draw(FLOAT_HEIGHT);
  }

  function update(world: ReadonlyWorld, slash: Slash | undefined, landed: boolean, dt: number): void {
    if (landed) lord.strike = Math.max(lord.strike, LANDED);
    const [player] = world.with("player", "position");
    const [alive] = world.with("lord", "position");
    if (!alive) {
      if (onStage) {
        // It is gone: if it really fell, it collapses; if the match restarted, it vanishes at once.
        onStage = false;
        lord.death = hasDied(world, "lord") ? 0.001 : 0;
      }
      if (lord.death > 0) die(dt);
      else figure.hide();
      return;
    }

    const { position, arriving } = alive;
    lord.x = position.x;
    lord.z = position.z;
    if (!onStage) {
      onStage = true;
      lord.death = 0;
      lord.strike = REST;
      if (happened(world, "revive")) lord.haste = 1.5;
    }
    faceTarget(lord, player?.position, dt * TURN_SPEED);
    lord.strike = advanceStrike(lord.strike, slash, dt);
    // When it arrives, it comes down from above with the rings racing.
    lord.haste = Math.max(lord.haste - dt * 0.8, arriving ? 1 : 0);
    const above = arriving ? (arriving.timeLeft / ARRIVAL_SECONDS) ** 3 : 0;
    if (arriving && Math.random() < 0.8) glow.release({ x: lord.x + randomBetween(-2, 2), y: randomBetween(0.5, 4), z: lord.z + randomBetween(-2, 2), vy: randomBetween(-1, 1), life: randomBetween(0.5, 1), size: [0.12, 0.03], color: ["#ff8a5a", "#c0101a"], alpha: [1, 0] });
    draw(FLOAT_HEIGHT + SKY_HEIGHT * above);
  }

  return { update, reset: () => { lord.death = 0; } };
}

function happened(world: ReadonlyWorld, kind: GameEvent["kind"]): boolean {
  for (const { event } of world.with("event")) if (event.kind === kind) return true;
  return false;
}

/** The echo appears where the Lord was, repeats the strike and fades. */
function createEcho(figure: Figure) {
  const echo = { x: 0, z: 0, heading: 0, strike: REST, fade: 1 };

  function update(slash: Slash | undefined, landed: boolean, dt: number): void {
    if (landed) echo.strike = Math.max(echo.strike, LANDED);
    if (slash) {
      echo.x = slash.x;
      echo.z = slash.z;
      // The angle on the floor becomes the turn of the model, which faces +z.
      echo.heading = Math.PI / 2 - slash.angle;
      echo.fade = 0;
    } else if (echo.strike < LANDED) echo.fade = Math.min(1, echo.fade + dt * 1.5);
    echo.strike = advanceStrike(echo.strike, slash, dt);
    if (echo.fade < 1) figure.draw(echo.x, FLOAT_HEIGHT, echo.z, echo.heading, [SEED, Math.max(0, echo.strike), echo.fade, 0]);
    else figure.hide();
  }

  return { update, reset: () => { echo.strike = REST; echo.fade = 1; } };
}
