import type { Components } from "../componentes/components";

/** Size and color of the shards of each appearance. */
export const LOOKS: Record<Components["appearance"], { size: number; color: string; glows?: true }> = {
  hero: { size: 1, color: "#d81e3a" },
  common: { size: 0.8, color: "#8f1424" },
  runner: { size: 0.55, color: "#b9ae9f" },
  brute: { size: 1.5, color: "#8a1e26" },
  shot: { size: 0.3, color: "#ffcf6b", glows: true },
  dagger: { size: 0.3, color: "#c08bff", glows: true },
  boss: { size: 3, color: "#7a1a26" },
  bullet: { size: 0.45, color: "#ff3b5c", glows: true },
  gem: { size: 0.25, color: "#5ad1e6", glows: true },
  heart: { size: 0.4, color: "#ff3b5c", glows: true },
  sower: { size: 1.6, color: "#5a0c16" },
  jellyfish: { size: 1.6, color: "#c0143a" },
  scarab: { size: 2, color: "#2e1612" },
  lord: { size: 3, color: "#4a1016" },
  stormHeart: { size: 2, color: "#6a0a14" },
};
