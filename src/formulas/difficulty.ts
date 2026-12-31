/** How many shots the next enemy can take, given how many have been called. */
export function toughness(spawned: number): number {
  return 1 + Math.floor(spawned / 200);
}

/** Speed every enemy gains, in tiles per second, given how many have been called. */
export function rage(spawned: number): number {
  return Math.min(8, spawned * 0.003);
}
