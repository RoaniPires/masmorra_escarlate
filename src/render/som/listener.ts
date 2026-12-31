import type { GameEvent } from "../../componentes/components";
import type { ReadonlyWorld } from "../../mundo/world";
import { ESTOURO } from "../guardiao/chegada";
import type { SoundCue } from "./mixer";
import type { SoundName } from "./recipes";

/** Tiles until a sound loses half its strength, and until it goes fully to one side. */
const HALF_VOLUME_DISTANCE = 14;
const PAN_WIDTH = 16;

const DEATH_SOUNDS: Partial<Record<NonNullable<GameEvent["who"]>, SoundName>> = {
  common: "penitentDeath",
  runner: "cherubDeath",
  brute: "bellDeath",
  sower: "sowerDeath",
  jellyfish: "jellyfishDeath",
  scarab: "scarabDeath",
  boss: "guardianDeath",
  lord: "lordDeath",
  stormHeart: "heartDeath",
};

/**
 * What the run is making sound now: this frame's new sounds, whether the blizzard blows and whether there
 * is great danger.
 */
export interface Heard {
  cues: SoundCue[];
  windy: boolean;
  /** A boss on stage, or the Storm Heart beating. */
  boss: boolean;
}

/** Translates what happened in the world into sounds. */
export function createListener(): (world: ReadonlyWorld) => Heard {
  const hero = { x: 0, z: 0 };
  let wasChoosing = false;
  let frozen = new Set<object>();

  return (world) => {
    const [player] = world.with("player", "position", "weapon");
    if (player) {
      hero.x = player.position.x;
      hero.z = player.position.z;
    }
    const weapon = player?.weapon;
    const [whirling] = world.with("burst", "spit");
    const [lordArriving] = world.with("lord", "arriving");

    function translate({ kind, who }: GameEvent): SoundCue | undefined {
      switch (kind) {
        // Each Heavy Strike card makes the shot a little deeper.
        case "shot": return { name: weapon?.dagger ? "dagger" : "star", pitch: 1 - Math.min(0.2, ((weapon?.damage ?? 1) - 1) * 0.07) };
        case "hit": return { name: weapon?.pulse ? "chill" : weapon?.dagger ? "stab" : "hit" };
        case "death": {
          const name = who && DEATH_SOUNDS[who];
          return name && { name };
        }
        case "gem": return { name: "gem" };
        case "boss": return { name: lordArriving ? "lordArrival" : "guardianArrival" };
        case "spit": return { name: (whirling?.burst.remaining ?? 0) > 0 ? "whirlwind" : "wheel" };
        // The victory music waits for the boss's body to finish falling.
        case "victory": return { name: "victory", delay: bossDied(world) ? ESTOURO + 0.7 : 1.1 };
        default: return { name: kind };
      }
    }

    // Ten equal deaths in the same frame play a single sound, that of the nearest one.
    const cues = new Map<SoundName, SoundCue>();
    for (const { event, position } of world.with("event", "position")) {
      if (event.kind === "gem" && cues.has("gem")) continue;
      const cue = translate(event);
      if (!cue) continue;
      const x = position.x - hero.x;
      const loudness = 1 / (1 + (Math.hypot(x, position.z - hero.z) / HALF_VOLUME_DISTANCE) ** 2);
      if (loudness <= (cues.get(cue.name)?.loudness ?? 0)) continue;
      cues.set(cue.name, { ...cue, loudness, pan: Math.max(-0.7, Math.min(0.7, x / PAN_WIDTH)) });
    }

    const stopped = [...world.with("paralyzed", "chase")];
    if (weapon?.pulse && stopped.some((who) => !frozen.has(who))) cues.set("freeze", { name: "freeze" });
    frozen = new Set(stopped);

    const choosing = any(world.with("choice"));
    if (wasChoosing && !choosing && player) cues.set("card", { name: "card" });
    wasChoosing = choosing;

    const playing = !choosing && !any(world.with("paused")) && !any(world.with("arriving"));
    return {
      cues: [...cues.values()],
      windy: playing && weapon?.pulse === true,
      boss: any(world.with("boss")),
    };
  };
}

/** Tells whether the Guardian died in this frame. */
function bossDied(world: ReadonlyWorld): boolean {
  for (const { event } of world.with("event")) if (event.who === "boss") return true;
  return false;
}

/** Tells whether the query found anyone. */
function any(query: Iterable<object>): boolean {
  const [first] = query;
  return first !== undefined;
}
