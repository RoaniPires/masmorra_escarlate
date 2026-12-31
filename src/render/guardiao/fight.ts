import { MathUtils } from "three";
import type { Components, Position } from "../../componentes/components";
import { TILT } from "./body";
import type { Moment, Stage } from "./stage";

const { damp, smoothstep } = MathUtils;

const FLASH_TIME = 0.08;
/** Seconds before spitting in which the eye opens wide and lights up, so that the player gets ready. */
const WARNING_TIME = 0.7;
const BLINK_TIME = 0.24;
/** With less than this fraction of its health, the Guardian becomes furious. */
const FURY_HEALTH = 1 / 3;

type Boss = Readonly<Pick<Components, "position" | "health" | "spit" | "boss">>;

/** The Guardian fighting: stares at the player, shrinks before spitting, blinks and flashes when hit. */
export function createFight({ body, wave, crater, effects }: Stage) {
  let lastHealth = 0;
  let untilSpit = 0;
  let flash = 0;
  /** Seconds until the next blink; negative while blinking. */
  let blink = 2;
  /** Recoil of the spit, from 1 to 0. */
  let recoil = 0;

  function stare(boss: Boss, player: Readonly<Position>, dt: number): void {
    const x = player.x - boss.position.x, z = player.z - boss.position.z;
    const distance = Math.hypot(x, z) || 1;
    body.turnEye((z / distance) * 0.4, (x / distance) * 0.55, 8, 8, dt);
  }

  /** Shrinks before spitting; then stretches and swings back. */
  function moveHead(warning: number, now: number): void {
    const spring = recoil * Math.cos((1 - recoil) * 9);
    const shiver = body.fury * 0.035;
    body.stretch(1 - warning * 0.2 + spring * 0.28);
    body.head.position.set(0, -warning * 0.32 + spring * 0.35, 0);
    body.tentacles.body.value = body.head.position.y;
    body.head.rotation.set(
      TILT + warning * 0.22 - spring * 0.3,
      Math.sin(now * 37) * shiver,
      Math.sin(now * 0.9) * 0.06 + Math.sin(now * 41) * shiver,
    );
  }

  return {
    reset(): void {
      lastHealth = 0;
      recoil = 0;
      flash = 0;
      blink = 2;
    },
    /** Says how long the first spit takes, so that it is not taken for one that has just come out. */
    expectSpit(seconds: number): void {
      untilSpit = seconds;
    },
    update(boss: Boss, player: Readonly<Position> | undefined, { dt, now }: Moment): void {
      const { position, health, spit } = boss;
      body.head.visible = true;
      crater.embers.value = 0.35 + Math.sin(now * 2) * 0.1;
      body.fury = damp(body.fury, health.remaining < boss.boss.total * FURY_HEALTH ? 1 : 0, 3, dt);
      if (player) stare(boss, player, dt);

      // The wait went up: it has just spat.
      if (spit.timeLeft > untilSpit + 0.5) {
        recoil = 1;
        wave.release(position.x, position.z);
        effects.shake(0.16);
      }
      untilSpit = spit.timeLeft;
      recoil = Math.max(0, recoil - dt * 2.6);
      const warning = smoothstep(1 - untilSpit / WARNING_TIME, 0, 1);
      moveHead(warning, now);

      blink -= dt;
      if (blink < -BLINK_TIME) blink = 2 + Math.random() * 3;
      const closed = blink < 0 && warning === 0 ? Math.sin((-blink / BLINK_TIME) * Math.PI) : 0;
      body.openEyelids((1 + warning * 0.35 + body.fury * 0.12) * (1 - closed));

      flash = health.remaining < lastHealth ? FLASH_TIME : Math.max(0, flash - dt);
      lastHealth = health.remaining;
      body.lightUp(0.9 + warning * 2.5 + body.fury * 0.7, flash > 0 ? 0.13 : 0, now);
    },
  };
}
