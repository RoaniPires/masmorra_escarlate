// The game's architecture as data. The lint (rules.mjs) and the structure check (structure.mjs) read it.

/** For each folder in src: the folders and packages it may import from. */
export const LAYERS = {
  components: { folders: [], packages: [] },
  world: { folders: ["components"], packages: ["miniplex"] },
  formulas: { folders: ["components"], packages: [] },
  entities: { folders: ["components", "world", "formulas"], packages: [] },
  systems: { folders: ["components", "world", "formulas", "entities"], packages: [] },
  input: { folders: ["world"], packages: [] },
  render: { folders: ["components", "world", "formulas"], packages: ["three"] },
  hud: { folders: ["components", "world"], packages: [] },
};

/** Layers that run without a browser. */
export const PURE = ["components", "world", "formulas", "entities", "systems"];

/** Layers that only read the world. */
export const READ_ONLY = ["render", "hud"];

/** The function a file in systems/ exports: chase-player.ts exports chasePlayerSystem. */
export const systemName = (base) => `${base.replace(/-(.)/g, (_, letter) => letter.toUpperCase())}System`;

/** Files allowed directly in src. */
export const ROOT_FILES = ["main.ts", "schedule.ts"];
