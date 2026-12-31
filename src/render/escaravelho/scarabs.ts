import type { Scene, Texture } from "three";
import type { Components, GameEvent, Position } from "../../componentes/components";
import type { ReadonlyWorld } from "../../mundo/world";
import { turnTo } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import type { Particles } from "../disparos/particles";
import { BODY_SHADER, SHOVEL_SHADER } from "./motion";
import { sculptLooseShovel, sculptScarab } from "./sculpture";
import { releaseSparks, shatter } from "./shovel-effects";

const MAX = 4;
/** Seconds of the shove and of the rest before the next one. */
const SHOVE_TIME = 0.55;
const REST_TIME = 0.4;
/** Seconds of the shovel falling. */
const FALL_TIME = 1.4;
const WOUND_TIME = 0.8;
/** Seconds to curl the legs, tip onto its back and turn to ash. */
const DEATH_TIME = 1.8;
const TURN_SPEED = 10;
/** Up to this distance, in tiles, a shove or a reflected shot is its own. */
const SHOVE_REACH = 2.4;
const SHOT_REACH = 2.5;
/** Height of the shots, in tiles. */
const HIT_HEIGHT = 0.75;

interface Scarab extends Creature {
  seed: number;
  walking: number;
  /** From 0 to 1; -1 is at rest. */
  shove: number;
  cooldown: number;
  /** How wounded it is and how far the shovel has fallen, from 0 to 1. */
  wounded: number;
  broken: number;
  /** The light where the last shot hit the shovel, and how far to the side that was. */
  flash: number;
  hitX: number;
  hadShovel: boolean;
}

type Happening = Pick<Components, "position"> & { event: GameEvent };

/** Draws the scarabs. Returns the function that updates them every frame. */
export function createScarabs(scene: Scene, environment: Texture, glow: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const look = { envMap: environment, envMapIntensity: 1.1 };
  const herd = createHerd({
    scene,
    models: [
      { geometry: sculptScarab(), ...createBodyMaterials(BODY_SHADER, clock, look) },
      { geometry: sculptLooseShovel(), ...createBodyMaterials(SHOVEL_SHADER, clock, look), receivesShadow: false },
    ],
    max: MAX,
    deathTime: DEATH_TIME,
    attributes: { aState: 4, aShield: 4, aDeath: 1 },
    write(i, b: Scarab, { aState, aShield, aDeath }) {
      aState.setXYZW(i, b.seed, b.walking, Math.max(0, b.shove), b.wounded);
      aShield.setXYZW(i, b.flash, b.broken, b.hitX, HIT_HEIGHT);
      aDeath.setX(i, b.death);
    },
    fall: (b) => ({ ...b, walking: 0, shove: -1, flash: 0, death: 0.001 }),
  });

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const events = [...world.with("event", "position")];
    const wasShoved = events.some(({ event }) => event.kind === "knockback");
    for (const entity of world.with("scarab", "position")) {
      if (herd.isFull()) break;
      const { scarab, position, velocity, shovel } = entity;
      const b = herd.follow(entity, () => createScarab(scarab.heading, shovel !== undefined));
      b.x = position.x;
      b.z = position.z;
      turnTo(b, scarab.heading, dt * TURN_SPEED);
      const moving = velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      b.walking += (moving - b.walking) * Math.min(1, dt * 6);
      updateShove(b, shovel !== undefined && wasShoved && isNear(b, player?.position, SHOVE_REACH), dt);
      flashHits(b, events, glow);
      b.flash = Math.max(0, b.flash - dt * 3);
      updateShovel(b, shovel !== undefined, glow, dt);
      herd.draw(b, dt);
    }
    herd.endFrame(hasDied(world, "scarab"), dt);
    if (!player) herd.clearDying();
  };
}

function createScarab(heading: number, hasShovel: boolean): Scarab {
  const lost = hasShovel ? 0 : 1;
  return { x: 0, z: 0, death: 0, heading, seed: Math.random(), walking: 0, shove: -1, cooldown: 0, wounded: lost, broken: lost, flash: 0, hitX: 0, hadShovel: hasShovel };
}

const isNear = (b: Scarab, spot: Readonly<Position> | undefined, reach: number): boolean => spot !== undefined && Math.hypot(spot.x - b.x, spot.z - b.z) < reach;

/** The shove plays when the player touches the shovel head-on and is thrown back. */
function updateShove(b: Scarab, starts: boolean, dt: number): void {
  b.cooldown -= dt;
  if (starts && b.shove < 0 && b.cooldown <= 0) b.shove = 0;
  if (b.shove < 0) return;
  b.shove += dt / SHOVE_TIME;
  if (b.shove < 1) return;
  b.shove = -1;
  b.cooldown = REST_TIME;
}

/** The shot that hit the shovel: the flash is born where it hit. */
function flashHits(b: Scarab, events: Iterable<Readonly<Happening>>, glow: Particles): void {
  const frontX = Math.sin(b.heading), frontZ = Math.cos(b.heading);
  for (const { event, position: hit } of events) {
    if (event.kind !== "reflection" || !isNear(b, hit, SHOT_REACH)) continue;
    b.flash = 1;
    b.hitX = (hit.x - b.x) * frontZ - (hit.z - b.z) * frontX;
    releaseSparks(glow, hit.x, hit.z, frontX, frontZ);
  }
}

/** When the shovel breaks, it falls and the scarab is wounded. */
function updateShovel(b: Scarab, hasShovel: boolean, glow: Particles, dt: number): void {
  if (b.hadShovel && !hasShovel) shatter(glow, b.x, b.z, Math.sin(b.heading), Math.cos(b.heading));
  b.hadShovel = hasShovel;
  if (hasShovel) return;
  b.broken = Math.min(1, b.broken + dt / FALL_TIME);
  b.wounded = Math.min(1, b.wounded + dt / WOUND_TIME);
}
