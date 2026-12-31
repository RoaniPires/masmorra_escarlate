/** How many sounds of the family play together, and the seconds between the start of one and the next. */
export const GROUPS = {
  shot: { voices: 2, gap: 0.16 },
  strike: { voices: 2, gap: 0.18 },
  death: { voices: 3, gap: 0.2 },
  gem: { voices: 2, gap: 0.16 },
  attack: { voices: 3, gap: 0.12 },
};
export type GroupName = keyof typeof GROUPS;

/** How each recording in public/sounds goes into the mix. The recordings already have their volume set. */
export interface Recipe {
  /** How many recordings of the same sound there are; one plays each time. */
  versions: number;
  /** From 0 to 1: how much of the sound goes to the hall echo. */
  echo: number;
  /** Seconds until the same sound can play again. */
  gap: number;
  /** How much the pitch changes, at random, from one time to the next. */
  variation?: number;
  /** The family it shares turns with, so a crowd does not become noise. Important sounds have none. */
  group?: GroupName;
  /** Important sound: the minor ones drop so it stands out. */
  important?: boolean;
}

export const RECIPES = {
  star: { versions: 4, echo: 0.25, gap: 0.1, variation: 0.05, group: "shot" },
  dagger: { versions: 3, echo: 0.2, gap: 0.1, variation: 0.05, group: "shot" },
  hit: { versions: 4, echo: 0.2, gap: 0.07, variation: 0.08, group: "strike" },
  stab: { versions: 2, echo: 0.2, gap: 0.07, variation: 0.06, group: "strike" },
  chill: { versions: 2, echo: 0.3, gap: 0.3, variation: 0.08, group: "strike" },
  freeze: { versions: 1, echo: 0.35, gap: 0.35, variation: 0.05, group: "strike" },
  penitentDeath: { versions: 5, echo: 0.35, gap: 0.09, variation: 0.07, group: "death" },
  cherubDeath: { versions: 3, echo: 0.4, gap: 0.09, variation: 0.06, group: "death" },
  bellDeath: { versions: 2, echo: 0.5, gap: 0.15, variation: 0.04, group: "death" },
  sowerDeath: { versions: 2, echo: 0.35, gap: 0.12, variation: 0.06, group: "death" },
  jellyfishDeath: { versions: 2, echo: 0.35, gap: 0.12, variation: 0.06, group: "death" },
  scarabDeath: { versions: 2, echo: 0.35, gap: 0.12, variation: 0.06, group: "death" },
  guardianDeath: { versions: 1, echo: 0.6, gap: 1, important: true },
  lordDeath: { versions: 1, echo: 0.6, gap: 1, important: true },
  heartDeath: { versions: 1, echo: 0.5, gap: 0.5, important: true },
  hurt: { versions: 2, echo: 0.3, gap: 0.25, variation: 0.03, important: true },
  gameOver: { versions: 1, echo: 0.6, gap: 1, important: true },
  gem: { versions: 3, echo: 0.3, gap: 0.06, variation: 0.07, group: "gem" },
  levelUp: { versions: 1, echo: 0.35, gap: 0.4, important: true },
  card: { versions: 1, echo: 0.3, gap: 0.2, important: true },
  heal: { versions: 1, echo: 0.35, gap: 0.5, important: true },
  guardianArrival: { versions: 1, echo: 0.6, gap: 2, important: true },
  lordArrival: { versions: 1, echo: 0.6, gap: 2, important: true },
  wheel: { versions: 1, echo: 0.4, gap: 0.3, variation: 0.04, group: "attack" },
  whirlwind: { versions: 1, echo: 0.4, gap: 0.5, variation: 0.03, group: "attack" },
  victory: { versions: 1, echo: 0.5, gap: 2, important: true },
  knockback: { versions: 1, echo: 0.5, gap: 0.4, important: true },
  seed: { versions: 1, echo: 0.3, gap: 0.25, variation: 0.08, group: "attack" },
  splash: { versions: 1, echo: 0.3, gap: 0.2, variation: 0.08, group: "attack" },
  mitosis: { versions: 2, echo: 0.35, gap: 0.3, variation: 0.08, group: "death" },
  reflection: { versions: 1, echo: 0.4, gap: 0.15, variation: 0.05, group: "strike" },
  slash: { versions: 1, echo: 0.45, gap: 0.3, variation: 0.04, group: "attack" },
  revive: { versions: 1, echo: 0.6, gap: 1, important: true },
} satisfies Record<string, Recipe>;

/** Sounds that repeat endlessly: the ambience, the blizzard wind and the music. */
export const LOOPS = ["cave", "drips", "wind", "explore", "bossFight"] as const;

export type SoundName = keyof typeof RECIPES;
export type LoopName = (typeof LOOPS)[number];
